import { db } from '../db/index.js';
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
import { ActivationSetStatus, applyMarkup, createSecondNumberClient } from '../lib/secondnumber.js';
import { findCountry, findService } from '../lib/catalog.js';
import { withUserLock } from '../lib/userLock.js';

/**
 * Virtual-number purchases and activations — shared by the web/Mini App routes, the bot API,
 * the Stars "pay for one number" flow and the SMS poller. Money rules: debit → provider call →
 * refund only if the provider call failed; DB bookkeeping after a successful provider call never
 * refunds; per-user serialization; refunds are idempotent via orders.refunded.
 */
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; code?: string };
const fail = (status: number, error: string, code?: string): { ok: false; status: number; error: string; code?: string } => ({ ok: false, status, error, code });

export function numbersClient() {
  const cfg = getAllConfig();
  return cfg.providerApiKey ? createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl) : null;
}

export async function buyNumber(
  userId: number,
  input: { serviceCode: string; countryId: string; paymentMethod?: 'wallet' | 'points'; source?: string },
): Promise<ServiceResult<Record<string, unknown>>> {
  const serviceCode = String(input.serviceCode || '').trim();
  const countryId = String(input.countryId || '').trim();
  const paymentMethod = input.paymentMethod === 'points' ? 'points' : 'wallet';
  if (!serviceCode || !countryId) return fail(400, 'serviceCode and countryId are required.', 'BAD_INPUT');

  const cfg = getAllConfig();
  const client = numbersClient();
  if (!client) return fail(400, 'Virtual Numbers gateway is not configured.', 'NOT_CONFIGURED');

  const priceRes = await client.getPrices(serviceCode, countryId);
  const live = priceRes.ok ? priceRes.byCountry.get(countryId) : null;
  if (!live || !Number.isFinite(live.basePrice)) return fail(400, 'No numbers currently available for this service & country.', 'UNAVAILABLE');

  const wholesalePrice = live.basePrice;
  const retailPrice = applyMarkup(wholesalePrice, cfg.markupPercent) ?? wholesalePrice;
  const wholesaleCents = usdToCents(wholesalePrice);
  const retailCents = Math.max(1, usdToCents(retailPrice));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);
  const svc = findService(serviceCode);
  const ctry = findCountry(countryId);
  const label = `${svc ? svc.name : serviceCode} (${ctry ? ctry.name : countryId})`;

  return withUserLock(userId, 'purchase', async () => {
    let requiredPoints = 0;
    let wallet;
    if (paymentMethod === 'points') {
      requiredPoints = calculateRequiredPoints(retailCents);
      const debit = debitPointsAtomic({ userId, amountPoints: requiredPoints, type: 'purchase', note: label });
      if (!debit.ok) return fail(400, 'Insufficient referral points.', 'INSUFFICIENT_POINTS');
      wallet = debit.wallet;
    } else {
      const debit = debitWalletAtomic({ userId, amountCents: retailCents, type: 'purchase', note: label });
      if (!debit.ok) return fail(400, 'Insufficient wallet balance.', 'INSUFFICIENT_BALANCE');
      wallet = debit.wallet;
    }
    const refund = (reason: string) => {
      if (paymentMethod === 'points') creditPoints({ userId, amountPoints: requiredPoints, type: 'refund', note: `Auto-refund (${reason}): ${label}` });
      else creditWallet({ userId, amountCents: retailCents, type: 'refund', note: `Auto-refund (${reason}): ${label}` });
    };

    // Only the provider call is inside the refund block.
    let got: { activationId: string; phoneNumber: string };
    try {
      const res = await client.getNumber(serviceCode, countryId, wholesalePrice);
      if (!res.ok) {
        refund('unavailable');
        return fail(400, res.error || 'Could not activate number. Refunded.', 'PROVIDER_REJECTED');
      }
      got = res;
    } catch {
      refund('network');
      return fail(502, 'Gateway network error. Balance/points refunded.', 'NETWORK');
    }

    try {
      db.prepare(
        `INSERT OR IGNORE INTO orders
         (activation_id, phone_number, service_code, country_id, user_id, status, wholesale_cents, retail_cents, commission_cents, payment_method, points_spent, source)
         VALUES (?, ?, ?, ?, ?, 'WAIT_CODE', ?, ?, ?, ?, ?, ?)`,
      ).run(
        got.activationId, got.phoneNumber, serviceCode, countryId, userId, wholesaleCents,
        paymentMethod === 'points' ? 0 : retailCents,
        paymentMethod === 'points' ? 0 : commissionCents,
        paymentMethod,
        paymentMethod === 'points' ? requiredPoints : 0,
        input.source ?? null,
      );
    } catch (err) {
      console.error('[numbers] activation bought but not recorded', got.activationId, err);
    }

    return {
      ok: true as const,
      data: {
        activationId: got.activationId,
        phoneNumber: got.phoneNumber,
        serviceCode,
        serviceName: svc ? svc.name : serviceCode,
        countryId,
        countryName: ctry ? ctry.name : `Country #${countryId}`,
        countryFlag: ctry ? ctry.flag : '',
        status: 'WAIT_CODE',
        smsCode: null,
        retailCents: paymentMethod === 'points' ? 0 : retailCents,
        paymentMethod,
        pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
        balanceCents: wallet.balanceCents,
        pointsBalance: wallet.pointsBalance,
      },
    };
  });
}

export function getOwnedOrder(userId: number, activationId: string) {
  const o = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Record<string, unknown> | undefined;
  return o && Number(o.user_id) === userId ? o : null;
}

/** Idempotent refund of a cancelled/expired activation (only if no code was ever received). */
export function refundActivationIfEligible(order: Record<string, unknown>, reason: string) {
  if (order.sms_code) return { refundedCents: 0, refundedPoints: 0 };
  const marked = db.prepare('UPDATE orders SET refunded = 1 WHERE activation_id = ? AND refunded = 0').run(String(order.activation_id));
  if (!marked.changes) return { refundedCents: 0, refundedPoints: 0 };
  const uid = Number(order.user_id);
  const ref = String(order.activation_id);
  if (order.payment_method === 'points' && Number(order.points_spent) > 0) {
    creditPoints({ userId: uid, amountPoints: Number(order.points_spent), type: 'refund', referenceId: ref, note: `${reason} #${ref}` });
    return { refundedCents: 0, refundedPoints: Number(order.points_spent) };
  }
  if (Number(order.retail_cents) > 0) {
    creditWallet({ userId: uid, amountCents: Number(order.retail_cents), type: 'refund', referenceId: ref, note: `${reason} #${ref}` });
    return { refundedCents: Number(order.retail_cents), refundedPoints: 0 };
  }
  return { refundedCents: 0, refundedPoints: 0 };
}

/**
 * Checks one activation with the provider, stores the code/state, notifies on a new code and
 * refunds a provider-side cancellation. Used by the status route and the SMS poller.
 */
export async function refreshActivation(order: Record<string, unknown>) {
  const client = numbersClient();
  if (!client) return { ok: false as const, error: 'Gateway not configured.' };
  const activationId = String(order.activation_id);
  const res = await client.getStatus(activationId);
  if (!res.ok) return res;
  db.prepare('UPDATE orders SET status = ?, sms_code = COALESCE(?, sms_code) WHERE activation_id = ?').run(res.state, res.code, activationId);
  const phone = `+${String(order.phone_number).replace(/^\+/, '')}`;
  if (res.state === 'OK' && res.code && res.code !== order.sms_code) {
    addNotification({
      userId: Number(order.user_id),
      titleEn: `SMS code: ${res.code}`,
      titleFa: `کد پیامک: ${res.code}`,
      bodyEn: `Your code for ${phone} has arrived.`,
      bodyFa: `کد تأیید شماره ${phone} رسید.`,
      kind: 'success',
      link: '/panel/orders',
    });
  }
  let refunded = { refundedCents: 0, refundedPoints: 0 };
  if (res.state === 'CANCEL') refunded = refundActivationIfEligible({ ...order, sms_code: res.code ?? order.sms_code }, 'Cancelled');
  return { ...res, ...refunded };
}

export async function setActivationStatus(userId: number, activationId: string, status: number): Promise<ServiceResult<Record<string, unknown>>> {
  if (!activationId || ![3, 6, 8].includes(status)) return fail(400, 'Invalid input.', 'BAD_INPUT');
  const order = getOwnedOrder(userId, activationId);
  if (!order) return fail(404, 'Order not found.', 'NOT_FOUND');
  const client = numbersClient();
  if (!client) return fail(400, 'Gateway not configured.', 'NOT_CONFIGURED');
  const res = await client.setStatus(activationId, status);
  if (!res.ok) return fail(400, res.error, 'PROVIDER_REJECTED');
  const dbStatus = status === ActivationSetStatus.CANCEL ? 'CANCEL' : status === ActivationSetStatus.COMPLETE ? 'COMPLETE' : 'WAIT_RESEND';
  db.prepare('UPDATE orders SET status = ? WHERE activation_id = ?').run(dbStatus, activationId);
  const refunded = status === ActivationSetStatus.CANCEL ? refundActivationIfEligible(order, 'Cancelled') : { refundedCents: 0, refundedPoints: 0 };
  const wallet = ensureWallet(userId);
  return { ok: true, data: { ok: true, status: dbStatus, ...refunded, balanceCents: wallet.balanceCents, pointsBalance: wallet.pointsBalance } };
}
