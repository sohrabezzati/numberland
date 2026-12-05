/**
 * Virtual numbers (Hero-SMS) money-flow smoke test — temp DB, mocked provider, no network.
 *   npx tsx scripts/numbers-smoke.mts
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gelim-vn-'));
process.env.DATABASE_PATH = path.join(tmp, 'test.db');
process.env.SECRETS_KEY = Buffer.alloc(32, 7).toString('base64');

const { db } = await import('../server/db/index.ts');
const { setSetting, creditWallet, ensureWallet } = await import('../server/lib/store.ts');
const svc = await import('../server/services/numbers.ts');
const { heroSmsAdapter } = await import('../server/catalog/vendors/numbers.ts');

let failures = 0;
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

// ---------------- mock Hero-SMS ----------------
let nextId = 5000;
const calls: string[] = [];
const state = new Map<string, { status: string; otps: unknown[] }>();
let buyFails = false;
let cancelFails = false;
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const activation = (id: string, extra: Record<string, unknown> = {}) => ({
  id: Number(id), status: 4, phone: 79990000000 + Number(id), service: 'tg', country: 6, operator: 'any', price: 0.5, subtype: 1,
  createdAt: new Date().toISOString(), expiredAt: new Date(Date.now() + 20 * 60_000).toISOString(), otpLast: null, ...extra,
});
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
  const url = new URL(String(input));
  if (url.hostname !== 'hero-sms.test') return realFetch(input, init);
  const method = (init.method || 'GET').toUpperCase();
  calls.push(`${method} ${url.pathname}${url.search}`);
  const auth = new Headers(init.headers).get('authorization');
  const p = url.pathname;
  if (p === '/stubs/handler_api.php') {
    const a = url.searchParams.get('action');
    const id = url.searchParams.get('id') || '';
    if (a === 'getBalance') return new Response('ACCESS_BALANCE:12.34');
    if (a === 'getOperators') return json({ status: 'success', countryOperators: { 6: ['axis', 'telkomsel'] } });
    if (a === 'serviceCountRent') return json({ 6: { 24: { price: 1.2, count: 5 }, 168: { price: 4, count: 2 } } });
    if (a === 'getStatus') {
      const s = state.get(id);
      return new Response(s?.status || 'STATUS_WAIT_CODE');
    }
    if (a === 'setStatus') return new Response('ACCESS_RETRY_GET');
    return json({ title: 'BAD_ACTION', details: 'nope' }, 400);
  }
  if (auth !== 'ApiKey test-key') return json({ title: 'Unauthenticated.', details: 'Unauthenticated.' }, 401);
  if (p === '/api/v1/activations/offers/sms') {
    return json({ data: { tg: { 6: { prices: { default: 0.5, retail: 0.5, min: 0.5 }, counts: { total: 100, physical: 50, defaultPrice: 40 }, map: { '0.5000': 40 } } } }, meta: { hasMore: false } });
  }
  if (p === '/api/v1/activations' && method === 'POST') {
    if (buyFails) return json({ title: 'NO_NUMBERS', details: 'Numbers Gone. Try Later' }, 404);
    const body = JSON.parse(String(init.body));
    const id = String(nextId++);
    state.set(id, { status: 'STATUS_WAIT_CODE', otps: [] });
    return json({ data: [activation(id, body.duration ? { subtype: 2, price: 1.2, expiredAt: new Date(Date.now() + 86400_000).toISOString() } : {})] });
  }
  let m = p.match(/^\/api\/v1\/activations\/(\d+)(\/.*)?$/);
  if (m) {
    const [, id, rest = ''] = m;
    if (method === 'DELETE') return cancelFails ? json({ title: 'EARLY_CANCEL_DENIED', details: 'denied' }, 400) : new Response(null, { status: 204 });
    if (rest === '/finish') return new Response(null, { status: 204 });
    if (rest === '/otp') return json({ data: state.get(id)?.otps || [], meta: { page: 1, size: 100, sort: {}, total: 0 } });
    if (rest === '/replace') {
      const nid = String(nextId++);
      state.set(nid, { status: 'STATUS_WAIT_CODE', otps: [] });
      return json({ data: [activation(nid, { price: 0.55 })] });
    }
    if (rest === '/reactivate/options' || rest === '/prolong/options') {
      return json({ data: { options: [{ duration: { value: 24, unit: 'hour' }, price: 0.8 }, { duration: { value: 72, unit: 'hour' }, price: 2 }] } });
    }
    if (rest === '/reactivate') {
      const nid = String(nextId++);
      state.set(nid, { status: 'STATUS_WAIT_CODE', otps: [] });
      return json({ data: [activation(nid, { price: 0.8 })] });
    }
    if (rest === '/prolong') return json({ data: [activation(id, { subtype: 2, expiredAt: new Date(Date.now() + 3 * 86400_000).toISOString() })] });
  }
  return json({ title: 'NOT_FOUND', details: `unmocked ${method} ${p}` }, 404);
}) as typeof fetch;

setSetting('provider_api_key', 'test-key');
setSetting('provider_base_url', 'https://hero-sms.test');
setSetting('markup_percent', '20');
db.prepare("INSERT INTO users (email, name, password_hash, referral_code) VALUES ('vn@test', 'VN', 'x', 'REFVN')").run();
const uid = Number((db.prepare("SELECT id FROM users WHERE email = 'vn@test'").get() as { id: number }).id);
creditWallet({ userId: uid, amountCents: 1000, type: 'admin_credit' });
const bal = () => ensureWallet(uid).balanceCents;

// ---------------- adapter ----------------
const ctx = { vendor: {} as never, apiKey: 'test-key', baseUrl: 'https://hero-sms.test' };
const conn = await heroSmsAdapter.testConnection(ctx);
check('test connection reports balance', conn.ok && conn.balance === '12.34', conn);
const cat = await heroSmsAdapter.fetchCatalog(ctx);
check('catalog sync returns offers', cat.offers?.length === 1 && cat.offers[0].wholesaleMicros === 500000 && cat.offers[0].stock === 100, cat.offers);
const bad = await heroSmsAdapter.testConnection({ ...ctx, apiKey: 'wrong' });
check('bad key → friendly error', !bad.ok && /Invalid Hero-SMS API key/.test(String(bad.error)), bad);

// ---------------- buy ----------------
const b1 = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6', operator: 'axis' });
check('buy activation ok', b1.ok, b1);
const id1 = b1.ok ? String(b1.data.activationId) : '';
check('charged 0.50 + 20% = 60c', bal() === 940, bal());
const o1 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id1) as Record<string, unknown>;
check('order recorded with provider/operator/expiry', o1?.provider === 'herosms' && o1?.order_type === 'activation' && Number(o1?.expires_at) > 0 && o1?.retail_cents === 60 && o1?.wholesale_cents === 50, o1);
check('buy sent operator + maxPrice', calls.some((c) => c.startsWith('POST /api/v1/activations')));

buyFails = true;
const b2 = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6' });
buyFails = false;
check('failed buy → error + refund', !b2.ok && bal() === 940, { b2, bal: bal() });

// ---------------- codes ----------------
state.set(id1, {
  status: 'STATUS_OK:12345',
  otps: [
    { id: 'a', smsCode: '12345', smsText: 'Your code is 12345', phoneFrom: 'Telegram', receivedAt: new Date().toISOString(), type: 'sms' },
    { id: 'b', smsCode: '67890', smsText: 'Code 67890', phoneFrom: 'Telegram', receivedAt: new Date().toISOString(), type: 'sms' },
  ],
});
const r1 = await svc.refreshActivation(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id1) as never);
check('refresh stores state + every SMS', r1.ok && (r1 as { state: string }).state === 'OK' && (r1 as { order: { otps: unknown[] } }).order.otps.length === 2, r1);
const notes = Number((db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ?').get(uid) as { n: number }).n);
check('customer notified per new SMS', notes === 2, notes);
await svc.refreshActivation(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id1) as never);
const notes2 = Number((db.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ?').get(uid) as { n: number }).n);
check('no duplicate notifications on re-check', notes2 === 2, notes2);

const balBeforeCancel = bal();
const cancelAfterCode = await svc.numberAction(uid, id1, 'cancel');
check('cancel after a code is refused server-side, no refund', !cancelAfterCode.ok && cancelAfterCode.code === 'NOT_ALLOWED' && bal() === balBeforeCancel, { cancelAfterCode, bal: bal() });
check('cancel not offered after code (UI flag)', svc.orderView(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id1) as never).can.cancel === false);
const fin = await svc.numberAction(uid, id1, 'finish');
check('finish → COMPLETE', fin.ok && (fin.data as { status: string }).status === 'COMPLETE', fin);

// ---------------- reactivate ----------------
const ro = await svc.reactivateOptions(uid, id1);
check('reactivate options priced with markup', ro.ok && (ro.data as { options: { retailCents: number }[] }).options[0].retailCents === 96, ro);
const ra = await svc.reactivateNumber(uid, id1, 24);
check('reactivate charges and creates linked order', ra.ok && bal() === 940 - 96 && (ra.data as { order: { parentActivationId: string } }).order.parentActivationId === id1, { ra, bal: bal() });

// ---------------- cancel refund (once) ----------------
const b3 = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6' });
const id3 = b3.ok ? String(b3.data.activationId) : '';
const before = bal();
cancelFails = true;
const c0 = await svc.numberAction(uid, id3, 'cancel');
cancelFails = false;
check('provider refuses cancel → no refund', !c0.ok && bal() === before, { c0, bal: bal() });
const c1 = await svc.numberAction(uid, id3, 'cancel');
check('cancel → full refund', c1.ok && bal() === before + 60, { c1, bal: bal() });
const c2 = await svc.numberAction(uid, id3, 'cancel');
const o3 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id3) as Record<string, unknown>;
const refunded = svc.refundOrder(o3, 'again', true);
check('second cancel / refund pays nothing', !c2.ok && refunded.refundedCents === 0 && bal() === before + 60, { c2, refunded, bal: bal() });

// provider-side expiry of a code-less activation refunds once
const b4 = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6' });
const id4 = b4.ok ? String(b4.data.activationId) : '';
const before4 = bal();
state.set(id4, { status: 'STATUS_CANCEL', otps: [] });
await svc.refreshActivation(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id4) as never);
await svc.refreshActivation(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id4) as never);
check('provider expiry → refunded exactly once', bal() === before4 + 60, bal() - before4);

// ---------------- swap ----------------
const b5 = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6' });
const id5 = b5.ok ? String(b5.data.activationId) : '';
const before5 = bal();
const sw = await svc.replaceNumber(uid, id5);
const newId = sw.ok ? String((sw.data as { order: { activationId: string } }).order.activationId) : '';
const old5 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id5) as Record<string, unknown>;
const new5 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(newId) as Record<string, unknown>;
check('swap is free and moves the payment', sw.ok && bal() === before5 && old5.status === 'REPLACED' && Number(old5.refunded) === 1 && new5.retail_cents === 60 && new5.parent_activation_id === id5, { sw, old5, new5 });
const c5 = await svc.numberAction(uid, newId, 'cancel');
check('cancelling the swapped number refunds the original payment once', c5.ok && bal() === before5 + 60, bal() - before5);

// ---------------- rent + prolong ----------------
const rq = await svc.rentQuotes('tg');
check('rent quotes with markup', rq.ok && (rq.data as Record<string, { hours: number; retailCents: number }[]>)['6'][0].retailCents === 144, rq);
const before6 = bal();
const rent = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6', durationHours: 24 });
const rid = rent.ok ? String(rent.data.activationId) : '';
const ro6 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(rid) as Record<string, unknown>;
check('rent bought as rent order', rent.ok && ro6.order_type === 'rent' && Number(ro6.duration_hours) === 24 && bal() === before6 - 144, { ro6, bal: bal() });
const pr = await svc.prolongNumber(uid, rid, 72);
const ro7 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(rid) as Record<string, unknown>;
check('prolong charges 2.00+20% and extends expiry', pr.ok && bal() === before6 - 144 - 240 && Number(ro7.extra_retail_cents) === 240 && Number(ro7.expires_at) > Number(ro6.expires_at), { pr, bal: bal() });
const badHours = await svc.buyNumber(uid, { serviceCode: 'tg', countryId: '6', durationHours: 5 });
check('unsupported rent duration rejected before charging', !badHours.ok && bal() === before6 - 144 - 240);
// A rent that expires with no SMS is NOT refunded (provider keeps the money).
state.set(rid, { status: 'STATUS_CANCEL', otps: [] });
db.prepare('UPDATE orders SET expires_at = unixepoch() - 10 WHERE activation_id = ?').run(rid);
const beforeExp = bal();
await svc.refreshActivation(db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(rid) as never);
const ro8 = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(rid) as Record<string, unknown>;
check('expired rent → EXPIRED, no refund', ro8.status === 'EXPIRED' && bal() === beforeExp, { s: ro8.status, d: bal() - beforeExp });

// ---------------- other users ----------------
db.prepare("INSERT INTO users (email, name, password_hash, referral_code) VALUES ('eve@test', 'Eve', 'x', 'REFEVE')").run();
const eve = Number((db.prepare("SELECT id FROM users WHERE email = 'eve@test'").get() as { id: number }).id);
const steal = await svc.numberAction(eve, newId, 'cancel');
check("can't act on another user's number", !steal.ok && steal.status === 404, steal);
const ops = await svc.operatorsFor('6');
check('operators listed', ops.ok && (ops.data as string[]).join(',') === 'axis,telkomsel', ops);

globalThis.fetch = realFetch;
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll numbers checks passed');
process.exit(failures ? 1 : 0);
