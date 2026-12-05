import { db, runInTx } from '../db/index.js';
import {
  addNotification,
  calculateRequiredPoints,
  creditPoints,
  creditWallet,
  debitPointsAtomic,
  debitWalletAtomic,
  ensureWallet,
  getAllConfig,
  usdToCents,
} from '../lib/store.js';
import { applyMarkup, createHeroSmsClient, RENT_DURATIONS, type ExtendOption, type HeroActivation, type HeroOtp } from '../lib/herosms.js';
import { findCountry, findService } from '../lib/catalog.js';
import { withUserLock } from '../lib/userLock.js';

/**
 * Virtual numbers (Hero-SMS) — shared by the web/Mini App routes, the bot API, the Stars
 * "pay for one number" flow, admin and the SMS poller.
 *
 * Money rules (AGENTS.md): debit → provider call → refund ONLY if the provider call failed;
 * bookkeeping after a successful provider call never refunds; per-user serialization; refunds after
 * the fact flip orders.refunded / order_charges.refunded first so they pay out at most once.
 * Refund policy: the customer is refunded exactly when Hero-SMS refunds us (a successful cancel,
 * or a provider-side cancellation of an activation that never got a code) — never more.
 */
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string };
const fail = (status: number, error: string, code?: string): { ok: false; status: number; error: string; code?: string } => ({ ok: false, status, error, code });

type PayMethod = 'wallet' | 'points';
type Order = Record<string, unknown>;

const OFFER_FRESH_SEC = 900;
const WAITING = new Set(['WAIT_CODE', 'WAIT_RESEND', 'WAIT_RETRY', 'OK']);
const FINAL = new Set(['COMPLETE', 'CANCEL', 'REPLACED', 'EXPIRED']);

export function numbersClient() {
  const cfg = getAllConfig();
  return cfg.providerApiKey ? createHeroSmsClient(cfg.providerApiKey, cfg.providerBaseUrl) : null;
}

const isoToUnix = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.floor(t / 1000) : null;
};
const retailCentsFor = (wholesaleUsd: number) => {
  const retail = applyMarkup(wholesaleUsd, getAllConfig().markupPercent) ?? wholesaleUsd;
  return Math.max(1, usdToCents(retail));
};
const labelFor = (serviceCode: string, countryId: string) => {
  const svc = findService(serviceCode);
  const ctry = findCountry(countryId);
  return `${svc ? svc.name : serviceCode} (${ctry ? ctry.name : countryId})`;
};
const parseOtps = (o: Order): HeroOtp[] => {
  try {
    const v = JSON.parse(String(o.otps_json || '[]'));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

// ---------------------------------------------------------------- pricing

/** Live-or-snapshot wholesale price (USD) of a one-time activation. */
async function activationWholesale(serviceCode: string, countryId: string): Promise<{ price: number; stock: number } | null> {
  const row = db
    .prepare(
      `SELECT wholesale_micros, stock FROM number_offers
       WHERE vendor_id = 'herosms' AND service_code = ? AND country_id = ? AND updated_at >= unixepoch() - ?`,
    )
    .get(serviceCode.toLowerCase(), countryId, OFFER_FRESH_SEC) as { wholesale_micros: number; stock: number } | undefined;
  if (row && row.stock > 0) return { price: Number(row.wholesale_micros) / 1_000_000, stock: Number(row.stock) };
  const client = numbersClient();
  if (!client) return null;
  const live = await client.getOffers({ services: [serviceCode], countries: [countryId] });
  if (!live.ok) return null;
  const hit = live.offers.find((o) => o.service === serviceCode.toLowerCase() && o.country === countryId);
  return hit ? { price: hit.price, stock: hit.stock } : null;
}

async function rentWholesale(serviceCode: string, countryId: string, hours: number, operator?: string): Promise<{ price: number; stock: number } | null> {
  const client = numbersClient();
  if (!client) return null;
  const r = await client.getRentPrices(serviceCode, countryId, operator);
  if (!r.ok) return null;
  const hit = (r.byCountry[countryId] || []).find((o) => o.hours === hours);
  return hit && hit.count > 0 ? { price: hit.price, stock: hit.count } : null;
}

/** Customer-facing rent price list for one service (optionally one country). */
export async function rentQuotes(serviceCode: string, countryId?: string, operator?: string) {
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const r = await client.getRentPrices(serviceCode, countryId, operator);
  if (!r.ok) return fail(400, r.error, r.code);
  const out: Record<string, Array<{ hours: number; retailCents: number; requiredPoints: number; stock: number }>> = {};
  for (const [cid, list] of Object.entries(r.byCountry)) {
    out[cid] = list
      .filter((o) => o.count > 0 && (RENT_DURATIONS as readonly number[]).includes(o.hours))
      .map((o) => {
        const retailCents = retailCentsFor(o.price);
        return { hours: o.hours, retailCents, requiredPoints: calculateRequiredPoints(retailCents), stock: o.count };
      });
    if (!out[cid].length) delete out[cid];
  }
  return { ok: true as const, data: out };
}

export async function operatorsFor(countryId: string) {
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const r = await client.getOperators(countryId);
  if (!r.ok) return fail(400, r.error, r.code);
  return { ok: true as const, data: r.byCountry[countryId] || [] };
}

// ---------------------------------------------------------------- payments

function debit(userId: number, method: PayMethod, retailCents: number, note: string) {
  if (method === 'points') {
    const points = calculateRequiredPoints(retailCents);
    const d = debitPointsAtomic({ userId, amountPoints: points, type: 'purchase', note });
    return d.ok ? { ok: true as const, points, wallet: d.wallet } : { ok: false as const, error: fail(400, 'Insufficient referral points.', 'INSUFFICIENT_POINTS') };
  }
  const d = debitWalletAtomic({ userId, amountCents: retailCents, type: 'purchase', note });
  return d.ok ? { ok: true as const, points: 0, wallet: d.wallet } : { ok: false as const, error: fail(400, 'Insufficient wallet balance.', 'INSUFFICIENT_BALANCE') };
}

function undoDebit(userId: number, method: PayMethod, retailCents: number, points: number, note: string) {
  if (method === 'points') creditPoints({ userId, amountPoints: points, type: 'refund', note });
  else creditWallet({ userId, amountCents: retailCents, type: 'refund', note });
}

function insertOrder(a: HeroActivation, userId: number, p: {
  serviceCode: string; countryId: string; method: PayMethod; retailCents: number; points: number;
  orderType: 'activation' | 'rent'; durationHours?: number | null; parent?: string | null; source?: string | null;
}) {
  const wholesaleCents = usdToCents(a.price);
  db.prepare(
    `INSERT OR IGNORE INTO orders
     (activation_id, phone_number, service_code, country_id, user_id, status, wholesale_cents, retail_cents, commission_cents,
      payment_method, points_spent, source, provider, operator, order_type, duration_hours, expires_at, parent_activation_id, updated_at)
     VALUES (?, ?, ?, ?, ?, 'WAIT_CODE', ?, ?, ?, ?, ?, ?, 'herosms', ?, ?, ?, ?, ?, unixepoch())`,
  ).run(
    a.id, a.phone, p.serviceCode, p.countryId, userId, wholesaleCents,
    p.method === 'points' ? 0 : p.retailCents,
    p.method === 'points' ? 0 : Math.max(0, p.retailCents - wholesaleCents),
    p.method, p.method === 'points' ? p.points : 0, p.source ?? null,
    a.operator, p.orderType, p.durationHours ?? null, isoToUnix(a.expiresAt), p.parent ?? null,
  );
}

// ---------------------------------------------------------------- views

export function orderView(o: Order) {
  const svc = findService(String(o.service_code));
  const ctry = findCountry(String(o.country_id));
  const status = String(o.status);
  const otps = parseOtps(o);
  const createdAt = Number(o.created_at);
  const expiresAt = o.expires_at ? Number(o.expires_at) : null;
  const t = Math.floor(Date.now() / 1000);
  const hasCode = Boolean(o.sms_code) || otps.length > 0;
  const live = !FINAL.has(status) && (!expiresAt || expiresAt > t);
  const isRent = o.order_type === 'rent';
  return {
    activationId: String(o.activation_id),
    phoneNumber: String(o.phone_number),
    serviceCode: String(o.service_code),
    serviceName: svc ? svc.name : String(o.service_code),
    countryId: String(o.country_id),
    countryName: ctry ? ctry.name : `#${o.country_id}`,
    countryFlag: ctry ? ctry.flag : '',
    operator: o.operator ? String(o.operator) : null,
    orderType: isRent ? 'rent' : 'activation',
    durationHours: o.duration_hours ? Number(o.duration_hours) : null,
    status,
    smsCode: o.sms_code ? String(o.sms_code) : null,
    otps,
    createdAt,
    expiresAt,
    retailCents: Number(o.retail_cents || 0) + Number(o.extra_retail_cents || 0),
    paymentMethod: String(o.payment_method),
    pointsSpent: Number(o.points_spent || 0),
    refunded: Boolean(o.refunded),
    parentActivationId: o.parent_activation_id ? String(o.parent_activation_id) : null,
    can: {
      resend: live && hasCode && !isRent,
      finish: live && hasCode,
      cancel: live && (!hasCode || (isRent && t - createdAt < 40 * 60)),
      replace: live && !hasCode && !isRent,
      reactivate: status === 'COMPLETE' && !isRent,
      prolong: isRent && live,
    },
  };
}

// ---------------------------------------------------------------- buy

export async function buyNumber(
  userId: number,
  input: { serviceCode: string; countryId: string; paymentMethod?: PayMethod; source?: string; operator?: string; durationHours?: number },
): Promise<ServiceResult<Record<string, unknown>>> {
  const serviceCode = String(input.serviceCode || '').trim().toLowerCase();
  const countryId = String(input.countryId || '').trim();
  const method: PayMethod = input.paymentMethod === 'points' ? 'points' : 'wallet';
  const operator = /^[a-zA-Z0-9_!]{2,32}$/.test(String(input.operator || '')) && input.operator !== 'any' ? String(input.operator) : undefined;
  const hours = input.durationHours ? Number(input.durationHours) : 0;
  if (!/^[a-z0-9]{2,4}$/.test(serviceCode) || !/^\d{1,3}$/.test(countryId)) return fail(400, 'serviceCode and countryId are required.', 'BAD_INPUT');
  if (hours && !(RENT_DURATIONS as readonly number[]).includes(hours)) return fail(400, 'Unsupported rental duration.', 'BAD_INPUT');

  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');

  const quote = hours ? await rentWholesale(serviceCode, countryId, hours, operator) : await activationWholesale(serviceCode, countryId);
  if (!quote) return fail(400, 'No numbers currently available for this service & country.', 'UNAVAILABLE');
  const retailCents = retailCentsFor(quote.price);
  const label = `${labelFor(serviceCode, countryId)}${hours ? ` · ${hours}h` : ''}`;

  return withUserLock(userId, 'purchase', async () => {
    const d = debit(userId, method, retailCents, label);
    if (!d.ok) return d.error;

    // Only the provider call is inside the refund block.
    let activation: HeroActivation;
    try {
      const res = await client.buy({ service: serviceCode, country: countryId, operator, maxPrice: quote.price, durationHours: hours || undefined, resellerUserId: String(userId) });
      if (!res.ok) {
        undoDebit(userId, method, retailCents, d.points, `Auto-refund (unavailable): ${label}`);
        return fail(400, res.error || 'Could not get a number. Refunded.', res.code === 'PRICE_CHANGED' ? 'PRICE_CHANGED' : 'PROVIDER_REJECTED');
      }
      activation = res.activation;
    } catch {
      undoDebit(userId, method, retailCents, d.points, `Auto-refund (network): ${label}`);
      return fail(502, 'Provider network error. Balance/points refunded.', 'NETWORK');
    }

    try {
      insertOrder(activation, userId, {
        serviceCode, countryId, method, retailCents, points: d.points,
        orderType: hours ? 'rent' : 'activation', durationHours: hours || null, source: input.source,
      });
    } catch (err) {
      console.error('[numbers] activation bought but not recorded', activation.id, err);
    }

    const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activation.id) as Order | undefined;
    const view = row ? orderView(row) : null;
    return {
      ok: true as const,
      data: {
        ...(view || {
          activationId: activation.id,
          phoneNumber: activation.phone,
          serviceCode,
          countryId,
          status: 'WAIT_CODE',
          otps: [],
        }),
        serviceName: findService(serviceCode)?.name ?? serviceCode,
        countryName: findCountry(countryId)?.name ?? `Country #${countryId}`,
        countryFlag: findCountry(countryId)?.flag ?? '',
        smsCode: null,
        retailCents: method === 'points' ? 0 : retailCents,
        paymentMethod: method,
        pointsSpent: d.points,
        balanceCents: d.wallet.balanceCents,
        pointsBalance: d.wallet.pointsBalance,
      },
    };
  });
}

export function getOwnedOrder(userId: number, activationId: string) {
  const o = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Order | undefined;
  return o && Number(o.user_id) === userId ? o : null;
}

// ---------------------------------------------------------------- refunds

/**
 * Idempotent refund of an order (+ its unrefunded extension charges).
 * `providerRefunded` = Hero-SMS confirmed it refunded us (successful cancel); otherwise only an
 * activation that never received a code is refunded (provider-side expiry).
 */
export function refundOrder(order: Order, reason: string, providerRefunded = false) {
  const none = { refundedCents: 0, refundedPoints: 0 };
  if (!providerRefunded && (order.sms_code || parseOtps(order).length > 0 || order.order_type === 'rent')) return none;
  const ref = String(order.activation_id);
  const uid = Number(order.user_id);
  const marked = db.prepare('UPDATE orders SET refunded = 1 WHERE activation_id = ? AND refunded = 0').run(ref);
  if (!marked.changes) return none;
  let cents = 0;
  let points = 0;
  if (order.payment_method === 'points' && Number(order.points_spent) > 0) {
    points = Number(order.points_spent);
    creditPoints({ userId: uid, amountPoints: points, type: 'refund', referenceId: ref, note: `${reason} #${ref}` });
  } else if (Number(order.retail_cents) > 0) {
    cents = Number(order.retail_cents);
    creditWallet({ userId: uid, amountCents: cents, type: 'refund', referenceId: ref, note: `${reason} #${ref}` });
  }
  if (providerRefunded) {
    const charges = db.prepare('SELECT * FROM order_charges WHERE activation_id = ? AND refunded = 0').all(ref) as Order[];
    for (const ch of charges) {
      const m = db.prepare('UPDATE order_charges SET refunded = 1 WHERE id = ? AND refunded = 0').run(Number(ch.id));
      if (m.changes && Number(ch.retail_cents) > 0) {
        creditWallet({ userId: uid, amountCents: Number(ch.retail_cents), type: 'refund', referenceId: ref, note: `${reason} (extension) #${ref}` });
        cents += Number(ch.retail_cents);
      }
    }
  }
  return { refundedCents: cents, refundedPoints: points };
}

/** Back-compat name used by older callers. */
export const refundActivationIfEligible = (order: Order, reason: string) => refundOrder(order, reason, false);

// ---------------------------------------------------------------- status

function notifyCodes(order: Order, fresh: HeroOtp[]) {
  const phone = `+${String(order.phone_number).replace(/^\+/, '')}`;
  for (const otp of fresh) {
    const code = otp.code || otp.text || '';
    if (!code) continue;
    addNotification({
      userId: Number(order.user_id),
      titleEn: `SMS code: ${otp.code || '—'}`,
      titleFa: `کد پیامک: ${otp.code || '—'}`,
      bodyEn: otp.text ? `${phone}: ${otp.text}`.slice(0, 400) : `Your code for ${phone} has arrived.`,
      bodyFa: otp.text ? `${phone}: ${otp.text}`.slice(0, 400) : `کد تأیید شماره ${phone} رسید.`,
      kind: 'success',
      link: '/panel/orders',
    });
  }
}

/**
 * Pulls status + every OTP for one activation, stores them, notifies new codes and refunds a
 * provider-side cancellation of a code-less activation. Used by the status route, admin and poller.
 */
export async function refreshActivation(order: Order) {
  const client = numbersClient();
  if (!client) return { ok: false as const, error: 'Virtual numbers are not configured.' };
  const id = String(order.activation_id);
  const status = String(order.status);
  if (FINAL.has(status)) return { ok: true as const, state: status, code: order.sms_code ?? null, order: orderView(order), refundedCents: 0, refundedPoints: 0 };

  const st = await client.getStatus(id);
  const isRent = order.order_type === 'rent';
  const known = parseOtps(order);
  let otps = known;
  if (st.ok && (st.state === 'OK' || st.state === 'WAIT_RETRY' || isRent || known.length > 0)) {
    const list = await client.getOtps(id);
    if (list.ok) otps = list.otps;
  }
  if (!st.ok && !isRent) return st;

  const knownIds = new Set(known.map((o) => o.id || `${o.code}|${o.receivedAt}`));
  const fresh = otps.filter((o) => !knownIds.has(o.id || `${o.code}|${o.receivedAt}`));
  const latestCode = (st.ok ? st.code : null) || otps.find((o) => o.code)?.code || (order.sms_code ? String(order.sms_code) : null);

  const t = Math.floor(Date.now() / 1000);
  let next = st.ok ? (st.state === 'WAIT_RETRY' ? 'OK' : st.state) : status;
  if (isRent && next === 'CANCEL' && order.expires_at && Number(order.expires_at) <= t) next = 'EXPIRED';
  else if (isRent && order.expires_at && Number(order.expires_at) <= t && next !== 'CANCEL') next = 'EXPIRED';

  db.prepare('UPDATE orders SET status = ?, sms_code = COALESCE(?, sms_code), otps_json = ?, updated_at = unixepoch() WHERE activation_id = ?').run(
    next, latestCode, JSON.stringify(otps.slice(0, 100)), id,
  );
  if (fresh.length) notifyCodes(order, fresh.length > 5 ? fresh.slice(0, 5) : fresh);
  else if (st.ok && st.state === 'OK' && st.code && st.code !== order.sms_code) notifyCodes(order, [{ id: '', code: st.code, text: null, from: null, receivedAt: null, type: 'sms' }]);

  let refunded = { refundedCents: 0, refundedPoints: 0 };
  if (next === 'CANCEL' && !isRent) refunded = refundOrder({ ...order, sms_code: latestCode, otps_json: JSON.stringify(otps) }, 'Cancelled');
  const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(id) as Order;
  return { ok: true as const, state: next, code: latestCode, order: orderView(row), ...refunded };
}

// ---------------------------------------------------------------- customer actions

export type NumberAction = 'resend' | 'finish' | 'cancel';
const LEGACY_ACTION: Record<number, NumberAction> = { 3: 'resend', 6: 'finish', 8: 'cancel' };

export async function numberAction(userId: number, activationId: string, action: NumberAction | number): Promise<ServiceResult<Record<string, unknown>>> {
  const act = typeof action === 'number' ? LEGACY_ACTION[action] : action;
  if (!activationId || !act) return fail(400, 'Invalid input.', 'BAD_INPUT');
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  if (FINAL.has(String(order.status))) return fail(400, 'This number is already closed.', 'CLOSED');
  // Same rules the UI shows: e.g. no cancel (= refund) once a code arrived on an activation.
  const can = orderView(order).can;
  if ((act === 'cancel' && !can.cancel) || (act === 'finish' && !can.finish) || (act === 'resend' && !can.resend)) {
    return fail(400, act === 'cancel' ? 'A code was already received, so this number can no longer be cancelled.' : 'This action is not available for this number.', 'NOT_ALLOWED');
  }
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');

  return withUserLock(userId, 'purchase', async () => {
    let refunded = { refundedCents: 0, refundedPoints: 0 };
    let dbStatus = String(order.status);
    if (act === 'resend') {
      const r = await client.requestResend(activationId);
      if (!r.ok) return fail(400, r.error, 'PROVIDER_REJECTED');
      dbStatus = 'WAIT_RESEND';
    } else if (act === 'finish') {
      const r = await client.finish(activationId);
      if (!r.ok) return fail(400, r.error, 'PROVIDER_REJECTED');
      dbStatus = 'COMPLETE';
    } else {
      const r = await client.cancel(activationId);
      if (!r.ok) return fail(400, r.error, r.code === 'NOT_FOUND' ? 'NOT_FOUND' : 'PROVIDER_REJECTED');
      dbStatus = 'CANCEL';
    }
    db.prepare('UPDATE orders SET status = ?, updated_at = unixepoch() WHERE activation_id = ?').run(dbStatus, activationId);
    // Bookkeeping after the provider accepted: a cancel means Hero-SMS refunded us.
    if (act === 'cancel') refunded = refundOrder(order, 'Cancelled', true);
    const wallet = ensureWallet(userId);
    const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Order;
    return { ok: true, data: { ok: true, status: dbStatus, order: orderView(row), ...refunded, balanceCents: wallet.balanceCents, pointsBalance: wallet.pointsBalance } };
  });
}

/** Back-compat for the bot API (status 3 / 6 / 8). */
export const setActivationStatus = (userId: number, activationId: string, status: number) => numberAction(userId, activationId, status);

/** Free number swap before any code arrives. The payment moves to the new activation. */
export async function replaceNumber(userId: number, activationId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  const view = orderView(order);
  if (!view.can.replace) return fail(400, 'This number can no longer be swapped.', 'NOT_ALLOWED');
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');

  return withUserLock(userId, 'purchase', async () => {
    const r = await client.replace(activationId);
    if (!r.ok) return fail(400, r.error, 'PROVIDER_REJECTED');
    const a = r.activation;
    try {
      runInTx(() => {
        if (a.id === activationId) {
          db.prepare(
            `UPDATE orders SET phone_number = ?, operator = COALESCE(?, operator), expires_at = COALESCE(?, expires_at),
               status = 'WAIT_CODE', sms_code = NULL, otps_json = '[]', updated_at = unixepoch() WHERE activation_id = ?`,
          ).run(a.phone, a.operator, isoToUnix(a.expiresAt), activationId);
          return;
        }
        // New activation id: the paid amount carries over; the old row is closed and marked settled.
        db.prepare(
          `INSERT OR IGNORE INTO orders
           (activation_id, phone_number, service_code, country_id, user_id, status, wholesale_cents, retail_cents, commission_cents,
            payment_method, points_spent, source, provider, operator, order_type, duration_hours, expires_at, parent_activation_id, updated_at)
           SELECT ?, ?, service_code, country_id, user_id, 'WAIT_CODE', ?, retail_cents, MAX(0, retail_cents - ?),
            payment_method, points_spent, source, 'herosms', ?, order_type, duration_hours, ?, activation_id, unixepoch()
           FROM orders WHERE activation_id = ?`,
        ).run(a.id, a.phone, usdToCents(a.price || Number(order.wholesale_cents) / 100), usdToCents(a.price || Number(order.wholesale_cents) / 100), a.operator, isoToUnix(a.expiresAt), activationId);
        db.prepare(`UPDATE orders SET status = 'REPLACED', refunded = 1, updated_at = unixepoch() WHERE activation_id = ?`).run(activationId);
      });
    } catch (err) {
      console.error('[numbers] replace recorded failed', activationId, a.id, err);
    }
    const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(a.id) as Order | undefined;
    return { ok: true, data: { ok: true, order: row ? orderView(row) : null } };
  });
}

function retailOptions(options: ExtendOption[]) {
  return options.map((o) => {
    const retailCents = retailCentsFor(o.price);
    return { hours: o.hours, retailCents, requiredPoints: calculateRequiredPoints(retailCents) };
  });
}

export async function reactivateOptions(userId: number, activationId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  if (!orderView(order).can.reactivate) return fail(400, 'Only completed numbers can be used again.', 'NOT_ALLOWED');
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const r = await client.reactivateOptions(activationId);
  if (!r.ok) return fail(400, r.error, 'PROVIDER_REJECTED');
  return { ok: true, data: { options: retailOptions(r.options) } };
}

export async function prolongOptions(userId: number, activationId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  if (!orderView(order).can.prolong) return fail(400, 'Only active rentals can be extended.', 'NOT_ALLOWED');
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const r = await client.prolongOptions(activationId);
  if (!r.ok) return fail(400, r.error, 'PROVIDER_REJECTED');
  return { ok: true, data: { options: retailOptions(r.options) } };
}

/** Use a completed number again (new activation, paid). */
export async function reactivateNumber(userId: number, activationId: string, hours: number, paymentMethod: PayMethod = 'wallet'): Promise<ServiceResult<Record<string, unknown>>> {
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  if (!orderView(order).can.reactivate) return fail(400, 'Only completed numbers can be used again.', 'NOT_ALLOWED');
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const opts = await client.reactivateOptions(activationId);
  if (!opts.ok) return fail(400, opts.error, 'PROVIDER_REJECTED');
  const opt = opts.options.find((o) => o.hours === Number(hours)) ?? (hours ? null : opts.options[0]);
  if (!opt) return fail(400, 'This option is no longer available.', 'UNAVAILABLE');
  const retailCents = retailCentsFor(opt.price);
  const method: PayMethod = paymentMethod === 'points' ? 'points' : 'wallet';
  const serviceCode = String(order.service_code);
  const countryId = String(order.country_id);
  const label = `Reactivate ${labelFor(serviceCode, countryId)} · ${opt.hours}h`;

  return withUserLock(userId, 'purchase', async () => {
    const d = debit(userId, method, retailCents, label);
    if (!d.ok) return d.error;
    let a: HeroActivation;
    try {
      const r = await client.reactivate(activationId, opt.hours);
      if (!r.ok) {
        undoDebit(userId, method, retailCents, d.points, `Auto-refund (rejected): ${label}`);
        return fail(400, r.error || 'Could not reactivate. Refunded.', 'PROVIDER_REJECTED');
      }
      a = r.activation;
    } catch {
      undoDebit(userId, method, retailCents, d.points, `Auto-refund (network): ${label}`);
      return fail(502, 'Provider network error. Balance/points refunded.', 'NETWORK');
    }
    try {
      insertOrder(a, userId, { serviceCode, countryId, method, retailCents, points: d.points, orderType: 'activation', durationHours: opt.hours, parent: activationId, source: order.source ? String(order.source) : null });
    } catch (err) {
      console.error('[numbers] reactivation bought but not recorded', a.id, err);
    }
    const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(a.id) as Order | undefined;
    return { ok: true, data: { ok: true, order: row ? orderView(row) : null, balanceCents: d.wallet.balanceCents, pointsBalance: d.wallet.pointsBalance } };
  });
}

/** Extend an active rental (paid from the wallet). */
export async function prolongNumber(userId: number, activationId: string, hours: number): Promise<ServiceResult<Record<string, unknown>>> {
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  if (!orderView(order).can.prolong) return fail(400, 'Only active rentals can be extended.', 'NOT_ALLOWED');
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual numbers are not configured.', 'NOT_CONFIGURED');
  const opts = await client.prolongOptions(activationId);
  if (!opts.ok) return fail(400, opts.error, 'PROVIDER_REJECTED');
  const opt = opts.options.find((o) => o.hours === Number(hours));
  if (!opt) return fail(400, 'This option is no longer available.', 'UNAVAILABLE');
  const retailCents = retailCentsFor(opt.price);
  const label = `Extend ${labelFor(String(order.service_code), String(order.country_id))} · ${opt.hours}h`;

  return withUserLock(userId, 'purchase', async () => {
    const d = debit(userId, 'wallet', retailCents, label);
    if (!d.ok) return d.error;
    let a: HeroActivation | null;
    try {
      const r = await client.prolong(activationId, opt.hours);
      if (!r.ok) {
        undoDebit(userId, 'wallet', retailCents, 0, `Auto-refund (rejected): ${label}`);
        return fail(400, r.error || 'Could not extend. Refunded.', 'PROVIDER_REJECTED');
      }
      a = r.activation;
    } catch {
      undoDebit(userId, 'wallet', retailCents, 0, `Auto-refund (network): ${label}`);
      return fail(502, 'Provider network error. Balance refunded.', 'NETWORK');
    }
    try {
      const prevExpiry = Number(order.expires_at || Math.floor(Date.now() / 1000));
      const nextExpiry = isoToUnix(a?.expiresAt) ?? Math.round(prevExpiry + opt.hours * 3600);
      runInTx(() => {
        db.prepare('INSERT INTO order_charges (activation_id, user_id, kind, hours, wholesale_cents, retail_cents) VALUES (?, ?, ?, ?, ?, ?)').run(
          activationId, userId, 'prolong', opt.hours, usdToCents(opt.price), retailCents,
        );
        db.prepare('UPDATE orders SET extra_retail_cents = extra_retail_cents + ?, expires_at = ?, updated_at = unixepoch() WHERE activation_id = ?').run(retailCents, nextExpiry, activationId);
      });
    } catch (err) {
      console.error('[numbers] prolong paid but not recorded', activationId, err);
    }
    const row = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Order;
    return { ok: true, data: { ok: true, order: orderView(row), balanceCents: d.wallet.balanceCents, pointsBalance: d.wallet.pointsBalance } };
  });
}

export function listActiveNumbers(userId: number) {
  const rows = db
    .prepare(
      `SELECT * FROM orders WHERE user_id = ? AND status NOT IN ('REPLACED')
         AND (status NOT IN ('COMPLETE','CANCEL','EXPIRED') OR created_at >= unixepoch() - 86400)
       ORDER BY created_at DESC LIMIT 50`,
    )
    .all(userId) as Order[];
  return rows.map(orderView);
}

export { WAITING as WAITING_STATUSES };
