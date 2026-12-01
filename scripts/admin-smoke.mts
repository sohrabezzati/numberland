/**
 * Admin API security smoke test — temp DB, in-process requests, no network.
 *   npx tsx scripts/admin-smoke.mts
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gelim-admin-'));
process.env.DATABASE_PATH = path.join(tmp, 'test.db');
process.env.SECRETS_KEY = Buffer.alloc(32, 9).toString('base64');
delete process.env.ADMIN_ORIGIN;

const { db } = await import('../server/db/index.ts');
const { hashPassword } = await import('../server/lib/auth.ts');
const { setSetting, creditWallet } = await import('../server/lib/store.ts');
const { createAdminApp } = await import('../server/admin/app.ts');
const { hotp, currentStep } = await import('../server/admin/totp.ts');
const app = createAdminApp();

let failures = 0;
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

const mkUser = (email: string, role: string) =>
  Number(db.prepare("INSERT INTO users (email, name, password_hash, role, referral_code) VALUES (?, ?, ?, ?, ?)").run(email, role, hashPassword('pw-123456'), role, 'R' + Math.random().toString(36).slice(2, 10)).lastInsertRowid);
const ownerId = mkUser('owner@test', 'owner');
const staffId = mkUser('staff@test', 'admin');
const custId = mkUser('cust@test', 'user');
setSetting('prosmm_api_key', 'sk_live_supersecret_9876');
db.prepare('UPDATE vendors SET enabled = 0').run(); // no outbound balance probes from tests

class Client {
  cookie = '';
  async req(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { host: 'admin.test', ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (body !== undefined) h['content-type'] = 'application/json';
    const res = await app.request(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    let data: any = null;
    try {
      data = await res.json();
    } catch {}
    return { status: res.status, data, headers: res.headers };
  }
  get(url: string) {
    return this.req('GET', url);
  }
  post(url: string, body: unknown = {}, csrf = true, origin = 'http://admin.test') {
    return this.req('POST', url, body, csrf ? { 'x-gelim-admin': '1', origin } : { origin });
  }
}

// --- isolation from storefront sessions
const token = 'cust-session-token';
db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, unixepoch() + 3600)').run(token, ownerId);
const stray = new Client();
stray.cookie = `yektap_session=${token}`;
check('storefront session cookie is rejected', (await stray.get('/api/dashboard')).status === 401);

// --- login
const anon = new Client();
const bad = await anon.post('/api/auth/login', { email: 'owner@test', password: 'nope' });
const ghost = await anon.post('/api/auth/login', { email: 'nobody@test', password: 'nope' });
check('wrong password → generic 401', bad.status === 401 && bad.data.error === ghost.data.error, [bad.data, ghost.data]);
check('customer account cannot sign in', (await new Client().post('/api/auth/login', { email: 'cust@test', password: 'pw-123456' })).status === 401);
check('login without CSRF header → 403', (await new Client().post('/api/auth/login', { email: 'owner@test', password: 'pw-123456' }, false)).status === 403);
check('cross-origin login → 403', (await new Client().post('/api/auth/login', { email: 'owner@test', password: 'pw-123456' }, true, 'https://evil.example')).status === 403);

// --- owner must enrol 2FA
const owner = new Client();
const lo = await owner.post('/api/auth/login', { email: 'owner@test', password: 'pw-123456' });
check('owner login → mfa enroll', lo.status === 200 && lo.data.mfa === 'enroll', lo.data);
const blocked = await owner.get('/api/dashboard');
check('owner blocked until 2FA enrolled', blocked.status === 401 && blocked.data.code === 'MFA_ENROLL', blocked.data);
const setup = await owner.post('/api/auth/2fa/setup');
check('2FA setup returns secret + otpauth URI', /^[A-Z2-7]{32}$/.test(setup.data.secret) && setup.data.otpauthUri.startsWith('otpauth://totp/'), setup.data);
check('2FA enable rejects wrong code', (await owner.post('/api/auth/2fa/enable', { code: '000000' })).status === 401);
const en = await owner.post('/api/auth/2fa/enable', { code: hotp(setup.data.secret, currentStep()) });
check('2FA enabled with 10 recovery codes', en.status === 200 && en.data.recoveryCodes.length === 10, en.data);
check('owner reaches dashboard after enrolment', (await owner.get('/api/dashboard')).status === 200);

// --- next login requires code; replay blocked; recovery code works once
const owner2 = new Client();
const lo2 = await owner2.post('/api/auth/login', { email: 'owner@test', password: 'pw-123456' });
check('second login → mfa required', lo2.data.mfa === 'required', lo2.data);
check('replayed TOTP code rejected', (await owner2.post('/api/auth/2fa', { code: hotp(setup.data.secret, currentStep()) })).status === 401);
const rc = en.data.recoveryCodes[0];
check('recovery code accepted', (await owner2.post('/api/auth/2fa', { code: rc })).status === 200);
const owner3 = new Client();
await owner3.post('/api/auth/login', { email: 'owner@test', password: 'pw-123456' });
check('recovery code is single-use', (await owner3.post('/api/auth/2fa', { code: rc })).status === 401);
check('owner cannot disable 2FA', (await owner.post('/api/auth/2fa/disable', { code: '123456' })).status === 403);

// --- CSRF on authenticated mutations
check('mutation without CSRF header → 403', (await owner.post('/api/promos', { code: 'ABC', rewardValue: 5 }, false)).status === 403);
check('mutation with CSRF header → 200', (await owner.post('/api/promos', { code: 'ABCD', rewardValue: 5 })).status === 200);

// --- secrets masked; staff RBAC
const staff = new Client();
const ls = await staff.post('/api/auth/login', { email: 'staff@test', password: 'pw-123456' });
check('staff without 2FA → mfa ok', ls.data.mfa === 'ok', ls.data);
const st = await staff.get('/api/settings');
const raw = JSON.stringify(st.data);
check('settings never return plaintext secrets', st.status === 200 && !raw.includes('supersecret') && st.data.secrets.prosmmApiKey.endsWith('9876'), st.data.secrets);
check('staff cannot change settings', (await staff.post('/api/settings', { smmMarkupPercent: 1 })).data.code === 'OWNER_ONLY');
check('staff cannot set AI key', (await staff.req('PATCH', '/api/ai/settings', { apiKey: 'x' }, { 'x-gelim-admin': '1', origin: 'http://admin.test' })).status === 403);
check('staff cannot change vendor key', (await staff.req('PATCH', '/api/vendors/prosmm', { apiKey: 'x' }, { 'x-gelim-admin': '1', origin: 'http://admin.test' })).status === 403);
check('staff wallet adjust above limit → owner only', (await staff.post(`/api/users/${custId}/adjust`, { kind: 'credit_usd', amount: 500 })).data?.code === 'OWNER_ONLY');
check('staff small wallet adjust allowed', (await staff.post(`/api/users/${custId}/adjust`, { kind: 'credit_usd', amount: 5 })).status === 200);
check('owner settings change allowed', (await owner.post('/api/settings', { smmMarkupPercent: 30 })).status === 200);
const vendors = await owner.get('/api/vendors');
check('vendor list masks keys', !JSON.stringify(vendors.data).includes('supersecret') && vendors.data.vendors.find((v: any) => v.id === 'prosmm').apiKeyMasked.endsWith('9876'));

// --- idempotent refund
creditWallet({ userId: custId, amountCents: 1000, type: 'deposit', note: 't' });
const oid = Number(db.prepare("INSERT INTO smm_orders (provider_order_id, service_id, service_name_en, link, quantity, user_id, status, retail_cents, payment_method) VALUES ('P1', 1, 'x', 'l', 100, ?, 'Pending', 300, 'wallet')").run(custId).lastInsertRowid);
const r1 = await owner.post('/api/orders/refund', { kind: 'smm', key: oid });
const r2 = await owner.post('/api/orders/refund', { kind: 'smm', key: oid });
const bal = (db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(custId) as any).balance_cents;
check('refund pays once, second is 409', r1.data.refundedCents === 300 && r2.status === 409 && bal === 500 + 1000 + 300, { r1: r1.data, r2: r2.status, bal });

// --- audit + headers
const audits = db.prepare('SELECT action FROM audit_log').all().map((r: any) => r.action);
check('audit log records auth, settings, wallet, refund', ['auth.login', 'auth.2fa_enabled', 'settings.update', 'wallet.credit_usd', 'order.refund', 'auth.login_failed'].every((a) => audits.includes(a)), audits);
const auditJson = JSON.stringify(db.prepare('SELECT before_json, after_json FROM audit_log').all());
check('audit log stores no secrets', !auditJson.includes('supersecret'));
const h = (await owner.get('/api/dashboard')).headers;
check('security headers set', h.get('x-frame-options') === 'DENY' && /frame-ancestors 'none'/.test(h.get('content-security-policy') || '') && h.get('cache-control') === 'no-store');

// --- blocking a staff member kills their admin session
await owner.post(`/api/users/${staffId}/status`, { status: 'blocked' });
check('blocked staff session revoked', (await staff.get('/api/dashboard')).status === 401);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll admin checks passed');
process.exit(failures ? 1 : 0);
