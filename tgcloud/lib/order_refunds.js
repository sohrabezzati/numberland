import {
  markOrderRefunded,
  markSmmOrderRefunded,
  markDigitalOrderRefunded,
  creditWallet,
  creditPoints,
} from './store.js';

/**
 * Shared, idempotent refund rules for every product type. Each function first flips the order's
 * `refunded` flag with a conditional UPDATE (exactly one caller can win), then credits.
 * They return { refundedCents, refundedPoints } (zeros when nothing was refunded).
 */

const NONE = { refundedCents: 0, refundedPoints: 0 };

async function creditBack({ userId, paymentMethod, retailCents, pointsSpent, referenceId, note }) {
  if (paymentMethod === 'points' && Number(pointsSpent || 0) > 0) {
    await creditPoints({ userId, amountPoints: Number(pointsSpent), type: 'refund', referenceId, note });
    return { refundedCents: 0, refundedPoints: Number(pointsSpent) };
  }
  if (Number(retailCents || 0) > 0) {
    await creditWallet({ userId, amountCents: Number(retailCents), type: 'refund', referenceId, note });
    return { refundedCents: Number(retailCents), refundedPoints: 0 };
  }
  return NONE;
}

/**
 * Virtual number: refund when the activation ended as CANCEL (user cancel accepted by the
 * provider, or provider expiry) and no SMS code was ever delivered.
 */
export async function refundActivationIfEligible(order, finalState) {
  if (!order || order.refunded) return NONE;
  if (finalState !== 'CANCEL') return NONE;
  if (order.smsCode) return NONE;
  const won = await markOrderRefunded(order.activationId);
  if (!won) return NONE;
  return await creditBack({
    userId: order.userId,
    paymentMethod: order.paymentMethod,
    retailCents: order.retailCents,
    pointsSpent: order.pointsSpent,
    referenceId: `num:${order.activationId}`,
    note: `Cancelled activation #${order.activationId}`,
  });
}

/**
 * SMM: full refund when the provider cancelled; proportional refund of the undelivered part
 * when the provider reports `Partial` with `remains`.
 */
export async function refundSmmIfEligible(orderRow, status, remains) {
  if (!orderRow || orderRow.refunded) return NONE;
  const st = String(status || '');
  const qty = Math.max(0, Number(orderRow.quantity || 0));

  let ratio = 0;
  if (/^cancel/i.test(st)) {
    ratio = 1;
  } else if (/^partial/i.test(st)) {
    const rem = Number(remains);
    if (!Number.isFinite(rem) || rem <= 0 || qty <= 0) return NONE;
    ratio = Math.min(1, rem / qty);
  } else {
    return NONE;
  }

  const won = await markSmmOrderRefunded(orderRow.providerOrderId);
  if (!won) return NONE;

  const isPoints = orderRow.paymentMethod === 'points';
  return await creditBack({
    userId: orderRow.userId,
    paymentMethod: orderRow.paymentMethod,
    retailCents: isPoints ? 0 : Math.floor(Number(orderRow.retailCents || 0) * ratio),
    pointsSpent: isPoints ? Math.floor(Number(orderRow.pointsSpent || 0) * ratio) : 0,
    referenceId: `smm:${orderRow.providerOrderId}`,
    note:
      ratio >= 1
        ? `Cancelled SMM #${orderRow.providerOrderId}`
        : `Partial SMM #${orderRow.providerOrderId} (${Number(remains)} undelivered)`,
  });
}

const DIGITAL_FAILED_RE = /^(fail|cancel|refund|reject|expire|declin)/i;

/**
 * Digital product: full refund when the provider reports the order failed/cancelled/refunded
 * and no keys were delivered.
 */
export async function refundDigitalIfEligible(order, status, deliveredKeys = []) {
  if (!order || order.refunded) return NONE;
  if (!DIGITAL_FAILED_RE.test(String(status || ''))) return NONE;
  if ((deliveredKeys && deliveredKeys.length) || (order.deliveredKeys && order.deliveredKeys.length)) return NONE;
  const won = await markDigitalOrderRefunded(order.providerOrderId);
  if (!won) return NONE;
  return await creditBack({
    userId: order.userId,
    paymentMethod: order.paymentMethod,
    retailCents: order.retailCents,
    pointsSpent: order.pointsSpent,
    referenceId: `dig:${order.providerOrderId}`,
    note: `Failed digital order #${order.providerOrderId}`,
  });
}

/**
 * Owner-initiated full refund of any order, regardless of provider status. Same idempotency as
 * the automatic rules: the order's `refunded` flag is flipped first, so it can only pay out once.
 * `kind` is 'numbers' | 'smm' | 'digital'; `row` is the store-mapped order.
 */
export async function forceRefundOrder(kind, row, adminId) {
  if (!row || row.refunded) return NONE;
  const key = kind === 'numbers' ? row.activationId : row.providerOrderId;
  const won =
    kind === 'numbers'
      ? await markOrderRefunded(key)
      : kind === 'smm'
        ? await markSmmOrderRefunded(key)
        : await markDigitalOrderRefunded(key);
  if (!won) return NONE;
  const prefix = kind === 'numbers' ? 'num' : kind === 'smm' ? 'smm' : 'dig';
  return await creditBack({
    userId: row.userId,
    paymentMethod: row.paymentMethod,
    retailCents: row.retailCents,
    pointsSpent: row.pointsSpent,
    referenceId: `${prefix}:${key}:admin`,
    note: `Manual refund by admin ${adminId} (${kind} #${key})`,
  });
}
