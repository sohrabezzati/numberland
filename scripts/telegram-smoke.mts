/**
 * Telegram identity + bot API smoke test — temp DB, fake bot token, no network.
 *   npx tsx scripts/telegram-smoke.mts
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gelim-tg-'));
process.env.DATABASE_PATH = path.join(tmp, 'test.db');
process.env.SECRETS_KEY = Buffer.alloc(32, 5).toString('base64');
const BOT = '123456:TEST-bot-token-for-smoke';
process.env.TELEGRAM_BOT_TOKEN = BOT;
process.env.BOT_API_TOKEN = 'bot-api-token-0123456789abcdef';

const { db } = await import('../server/db/index.ts');
const { Hono } = await import('hono');
const { authRoutes } = await import('../server/routes/auth.ts');
const { customerRoutes } = await import('../server/routes/customer.ts');
const { walletRoutes } = await import('../server/routes/wallet.ts');
const { botRoutes, encodeStarsPayload } = await import('../server/routes/bot.ts');
const { verifyInitData, verifyLoginWidget } = await import('../server/lib/telegram.ts');
const { hashPassword } = await import('../server/lib/auth.ts');
const { creditWallet, creditPoints } = await import('../server/lib/store.ts');
const { createAdminApp } = await import('../server/admin/app.ts');

const app = new Hono();
app.route('/api/auth', authRoutes);
app.route('/api', customerRoutes);
app.route('/api/wallet', walletRoutes);
app.route('/api/bot', botRoutes);

let failures = 0;
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

function initData(user: Record<string, unknown>, extra: Record<string, string> = {}, token = BOT, authDate = Math.floor(Date.now() / 1000)) {
  const fields: Record<string, string> = { auth_date: String(authDate), query_id: 'AAH', user: JSON.stringify(user), ...extra };
  const dcs = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}
function widget(user: Record<string, unknown>, token = BOT) {
  const data: Record<string, unknown> = { ...user, auth_date: Math.floor(Date.now() / 1000) };
  const dcs = Object.keys(data).sort().map((k) => `${k}=${data[k]}`).join('\n');
  const hash = crypto.createHmac('sha256', crypto.createHash('sha256').update(token).digest()).update(dcs).digest('hex');
  return { ...data, hash };
}
const req = (method: string, url: string, body?: unknown, headers: Record<string, string> = {}) =>
  app.request(url, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }).then(async (r) => ({ status: r.status, data: (await r.json().catch(() => null)) as any, headers: r.headers }));

// ---- initData verification
const alice = { id: 1001, first_name: 'Alice', username: 'alice', language_code: 'ru' };
check('valid initData verifies', verifyInitData(initData(alice))?.user.id === 1001);
const tampered = initData(alice).replace('Alice', 'Mallory');
check('tampered initData rejected', verifyInitData(tampered) === null);
check('initData signed by another bot rejected', verifyInitData(initData(alice, {}, '999:OTHER')) === null);
check('expired initData rejected', verifyInitData(initData(alice, {}, BOT, Math.floor(Date.now() / 1000) - 2 * 86400)) === null);
check('login widget verifies', verifyLoginWidget(widget({ id: 1002, first_name: 'Bob' }))?.id === 1002);
check('tampered widget rejected', verifyLoginWidget({ ...widget({ id: 1002, first_name: 'Bob' }), id: 1003 }) === null);

// ---- referrer (website user) + Mini App sign-in with referral
const refId = Number(db.prepare("INSERT INTO users (email, name, password_hash, role, referral_code) VALUES ('ref@x', 'Ref', ?, 'owner', 'REFCODE1')").run(hashPassword('pw-123456')).lastInsertRowid);
db.prepare('INSERT INTO wallets (user_id) VALUES (?)').run(refId);
const s1 = await req('POST', '/api/auth/telegram', { initData: initData(alice, { start_param: 'ref_REFCODE1' }) });
check('Mini App sign-in creates account', s1.status === 200 && s1.data.isNew === true && /^[0-9a-f]{64}$/.test(s1.data.token), s1.data);
check('new Telegram account with an unsupported language falls back to English', s1.data.user?.lang === 'en', s1.data.user);
check('referral from start_param recorded', !!db.prepare('SELECT 1 FROM referrals WHERE referrer_user_id = ?').get(refId));
const s2 = await req('POST', '/api/auth/telegram', { initData: initData(alice) });
check('second sign-in reuses the account', s2.data.isNew === false && s2.data.user.id === s1.data.user.id);
check('bad initData → 401', (await req('POST', '/api/auth/telegram', { initData: tampered })).status === 401);
const aliceId = s1.data.user.id;

const boot = await req('GET', '/api/bootstrap', undefined, { authorization: `Bearer ${s2.data.token}` });
check('bearer session works without a cookie', boot.status === 200 && boot.data.user.id === aliceId, boot.status);
check('Stars offered inside the Mini App', boot.data?.config?.methods?.stars === true && boot.data.config.starsPerUsd > 0, boot.data?.config);

// ---- bot API acting as a user
const botH = (u: Record<string, unknown>, token = process.env.BOT_API_TOKEN!) => ({ authorization: `Bot ${token}`, 'x-telegram-user': JSON.stringify(u) });
const b1 = await req('GET', '/api/bootstrap', undefined, botH(alice));
check('bot token + X-Telegram-User acts as that user', b1.status === 200 && b1.data.user.id === aliceId);
check('wrong bot token → 401', (await req('GET', '/api/bootstrap', undefined, botH(alice, 'nope'))).status === 401);
const carol = { id: 1003, first_name: 'Carol' };
const st = await req('POST', '/api/bot/start', { startParam: `ref_${1001}` }, botH(carol));
check('bot /start creates user with legacy ref_<tgId> referral', st.status === 200 && st.data.isNew && st.data.referrer?.telegramId === 1001, st.data);
check('bot cannot change password', (await req('POST', '/api/auth/password', { newPassword: 'x123456', email: 'c@x' }, botH(carol))).status === 403);

const me = await req('GET', '/api/bot/me', undefined, botH(carol));
check('bot /me returns profile, wallet and payment options', me.status === 200 && me.data.user?.telegramId === 1003 && typeof me.data.wallet?.balanceCents === 'number' && me.data.config?.methods?.stars === true, me.data);
const slim = await req('GET', '/api/bootstrap', undefined, botH(carol));
check('bootstrap for the bot skips the catalog lists', slim.status === 200 && slim.data.services === undefined && Array.isArray(slim.data.orders));
check('Mini App bootstrap still has the catalog', Array.isArray(boot.data.services));

// ---- bot token never works on the admin port
const admin = createAdminApp();
const adminRes = await admin.request('/api/dashboard', { headers: botH(alice) });
check('bot token rejected by the admin app', adminRes.status === 401);

// ---- Stars: precheckout + paid (idempotent)
const payload = encodeStarsPayload({ userId: aliceId, cents: 500, stars: 250 });
const pc = await req('POST', '/api/bot/stars/precheckout', { payload, currency: 'XTR', totalAmount: 250, payerTelegramId: 1001 }, botH(alice));
check('precheckout accepts a valid invoice', pc.data.ok === true, pc.data);
const pcWrong = await req('POST', '/api/bot/stars/precheckout', { payload, currency: 'XTR', totalAmount: 250, payerTelegramId: 1003 }, botH(carol));
check('precheckout rejects another payer', pcWrong.data.ok === false);
const forged = payload.replace(':500:', ':50000:');
check('forged payload rejected', (await req('POST', '/api/bot/stars/precheckout', { payload: forged, currency: 'XTR', totalAmount: 250, payerTelegramId: 1001 }, botH(alice))).data.ok === false);
const paid1 = await req('POST', '/api/bot/stars/paid', { chargeId: 'CH-1', payload, currency: 'XTR', totalAmount: 250, payerTelegramId: 1001 }, botH(alice));
const paid2 = await req('POST', '/api/bot/stars/paid', { chargeId: 'CH-1', payload, currency: 'XTR', totalAmount: 250, payerTelegramId: 1001 }, botH(alice));
const bal = () => Number((db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(aliceId) as any).balance_cents);
check('Stars payment credits once (replay is a no-op)', paid1.data.creditedCents === 500 && paid2.data.duplicate === true && bal() === 500, { paid1: paid1.data, paid2: paid2.data, bal: bal() });
check('wrong amount rejected', (await req('POST', '/api/bot/stars/paid', { chargeId: 'CH-2', payload, currency: 'XTR', totalAmount: 1, payerTelegramId: 1001 }, botH(alice))).status === 400);

// ---- website user connects Telegram → merge
const webId = Number(db.prepare("INSERT INTO users (email, name, password_hash, referral_code) VALUES ('web@x', 'Web', ?, 'WEBCODE1')").run(hashPassword('pw-123456')).lastInsertRowid);
db.prepare('INSERT INTO wallets (user_id) VALUES (?)').run(webId);
creditWallet({ userId: webId, amountCents: 1000, type: 'deposit', note: 't' });
creditPoints({ userId: aliceId, amountPoints: 40, type: 'admin_credit', note: 't' });
const webToken = crypto.randomBytes(32).toString('hex');
db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, unixepoch() + 3600)').run(webToken, webId);
const aliceBefore = db.prepare('SELECT balance_cents, points_balance FROM wallets WHERE user_id = ?').get(aliceId) as any;
const link = await req('POST', '/api/auth/telegram/link', widget({ id: 1001, first_name: 'Alice', username: 'alice' }), { cookie: `yektap_session=${webToken}` });
const webW = db.prepare('SELECT balance_cents, points_balance FROM wallets WHERE user_id = ?').get(webId) as any;
check('link merges the Telegram account', link.status === 200 && link.data.merged === true, link.data);
check('balances moved with ledger lines', webW.balance_cents === 1000 + aliceBefore.balance_cents && webW.points_balance >= aliceBefore.points_balance && !!db.prepare("SELECT 1 FROM transactions WHERE user_id = ? AND type = 'merge_in'").get(webId), { webW, aliceBefore });
check('absorbed account is closed and points to the target', (db.prepare('SELECT status, merged_into, telegram_id FROM users WHERE id = ?').get(aliceId) as any).merged_into === webId);
const again = await req('POST', '/api/auth/telegram', { initData: initData(alice) });
check('Telegram sign-in now opens the merged web account', again.data.user?.id === webId, again.data);
const link2 = await req('POST', '/api/auth/telegram/link', widget({ id: 1001, first_name: 'Alice' }), { cookie: `yektap_session=${webToken}` });
check('linking twice is a no-op', link2.status === 200 && link2.data.merged === false);
const ordersMoved = Number((db.prepare('SELECT COUNT(*) n FROM transactions WHERE user_id = ?').get(aliceId) as any).n);
check('no history left on the absorbed account', ordersMoved === 0, ordersMoved);

// ---- M3: Telegram push outbox + SMS poller (mocked Telegram & provider)
await import('../server/notify/outbox.ts'); // registers the notification hook
const { runOutboxPass } = await import('../server/notify/outbox.ts');
const { runPollerPass } = await import('../server/notify/poller.ts');
const { addNotification, setSetting } = await import('../server/lib/store.ts');
const sent: any[] = [];
let tgMode: 'ok' | '403' | '429' = 'ok';
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const u = String(url);
  if (u.startsWith('https://api.telegram.org/')) {
    const body = JSON.parse(String(init.body));
    if (tgMode === '403') return new Response(JSON.stringify({ ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' }), { status: 403 });
    if (tgMode === '429') return new Response(JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests', parameters: { retry_after: 7 } }), { status: 429 });
    sent.push(body);
    return new Response(JSON.stringify({ ok: true, result: { message_id: sent.length } }), { status: 200 });
  }
  if (u.includes('handler_api.php')) {
    const action = new URL(u).searchParams.get('action');
    if (action === 'getStatus') return new Response('STATUS_OK:445566', { status: 200 });
    return new Response('BAD_ACTION', { status: 200 });
  }
  return realFetch(url, init);
}) as typeof fetch;

const dave = (await req('POST', '/api/auth/telegram', { initData: initData({ id: 2001, first_name: 'Dave', language_code: 'fa' }) })).data.user;
const queued = () => Number((db.prepare("SELECT COUNT(*) n FROM telegram_outbox WHERE status = 'queued'").get() as any).n);
db.prepare('DELETE FROM telegram_outbox').run();
addNotification({ userId: dave.id, titleEn: 'Order done', titleFa: 'سفارش انجام شد', bodyEn: 'Body', bodyFa: 'متن', kind: 'success' });
check('notification for a Telegram user is queued for push', queued() === 1);
addNotification({ userId: webId, titleEn: 'x', titleFa: 'x', bodyEn: 'x', bodyFa: 'x', push: false });
check('push:false is not queued', queued() === 1);
await runOutboxPass();
check('outbox delivers in the user language', sent.length === 1 && sent[0].chat_id === 2001 && sent[0].text.includes('سفارش انجام شد'), sent[0]);

tgMode = '429';
addNotification({ userId: dave.id, titleEn: 'A', titleFa: 'ا', bodyEn: 'B', bodyFa: 'ب' });
await runOutboxPass();
const row429 = db.prepare("SELECT * FROM telegram_outbox ORDER BY id DESC LIMIT 1").get() as any;
check('429 keeps the message queued with retry_after', row429.status === 'queued' && row429.next_attempt_at >= Math.floor(Date.now() / 1000) + 6, row429);

tgMode = '403';
db.prepare('UPDATE telegram_outbox SET next_attempt_at = 0').run();
await runOutboxPass();
const daveRow = db.prepare('SELECT tg_bot_blocked FROM users WHERE id = ?').get(dave.id) as any;
check('user who blocked the bot is marked and skipped', daveRow.tg_bot_blocked === 1 && (db.prepare("SELECT status FROM telegram_outbox ORDER BY id DESC LIMIT 1").get() as any).status === 'skipped');
addNotification({ userId: dave.id, titleEn: 'A', titleFa: 'ا', bodyEn: 'B', bodyFa: 'ب' });
check('no more pushes queued for a user who blocked the bot', queued() === 0);
await req('POST', '/api/auth/telegram', { initData: initData({ id: 2001, first_name: 'Dave', language_code: 'fa' }) });
check('reopening the Mini App re-enables pushes', (db.prepare('SELECT tg_bot_blocked FROM users WHERE id = ?').get(dave.id) as any).tg_bot_blocked === 0);

tgMode = 'ok';
setSetting('provider_api_key', 'sn-test-key');
db.prepare("INSERT INTO orders (activation_id, phone_number, service_code, country_id, user_id, status, wholesale_cents, retail_cents, commission_cents, payment_method) VALUES ('ACT-9', '79990001122', 'tg', '0', ?, 'WAIT_CODE', 10, 20, 10, 'wallet')").run(dave.id);
sent.length = 0;
await runPollerPass();
const ord = db.prepare("SELECT status, sms_code FROM orders WHERE activation_id = 'ACT-9'").get() as any;
await runOutboxPass();
check('poller stores the SMS code', ord.status === 'OK' && ord.sms_code === '445566', ord);
check('SMS code is pushed to Telegram', sent.some((m) => m.chat_id === 2001 && m.text.includes('445566')), sent);
globalThis.fetch = realFetch;

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll Telegram checks passed');
process.exit(failures ? 1 : 0);
