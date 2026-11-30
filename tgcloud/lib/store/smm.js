/**
 * SMM (ProSMM) orders.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, desc, sql } from 'sdk/db';
import { smmOrders } from '../../schema.js';
import { getPointsPerUsd } from './points.js';

export async function calculateSmmRequiredPoints(retailCents) {
  const rate = await getPointsPerUsd();
  const usd = Math.max(0, Number(retailCents || 0)) / 100;
  return Math.max(1, Math.ceil(usd * rate));
}

export async function saveSmmOrder({
  providerOrderId,
  serviceId,
  serviceNameEn,
  serviceNameFa = null,
  categoryEn = null,
  categoryFa = null,
  link,
  quantity,
  userId,
  chatId,
  wholesaleCents = 0,
  retailCents = 0,
  commissionCents = 0,
  paymentMethod = 'wallet',
  pointsSpent = 0,
  refillAllowed = false,
  cancelAllowed = false,
}) {
  await db
    .insert(smmOrders)
    .values({
      providerOrderId: String(providerOrderId),
      serviceId: Number(serviceId),
      serviceNameEn: String(serviceNameEn),
      serviceNameFa: serviceNameFa ? String(serviceNameFa) : null,
      categoryEn: categoryEn ? String(categoryEn) : null,
      categoryFa: categoryFa ? String(categoryFa) : null,
      link: String(link),
      quantity: Math.round(Number(quantity)),
      userId: Number(userId),
      chatId: Number(chatId),
      status: 'Pending',
      wholesaleCents: Math.round(Number(wholesaleCents || 0)),
      retailCents: Math.round(Number(retailCents || 0)),
      commissionCents: Math.round(Number(commissionCents || 0)),
      paymentMethod: paymentMethod === 'points' ? 'points' : 'wallet',
      pointsSpent: Math.max(0, Math.round(Number(pointsSpent || 0))),
      refunded: false,
      refillAllowed: Boolean(refillAllowed),
      cancelAllowed: Boolean(cancelAllowed),
    })
    .onConflictDoNothing({ target: smmOrders.providerOrderId })
    .run();
}

export async function updateSmmOrderStatus(providerOrderId, { status, startCount, remains }) {
  const fields = {};
  if (status !== undefined && status !== null) fields.status = String(status);
  if (startCount !== undefined && startCount !== null) fields.startCount = String(startCount);
  if (remains !== undefined && remains !== null) fields.remains = String(remains);
  if (Object.keys(fields).length === 0) return;

  await db
    .update(smmOrders)
    .set(fields)
    .where(eq(smmOrders.providerOrderId, String(providerOrderId)))
    .run();
}

export async function markSmmOrderRefunded(providerOrderId) {
  const res = await db.run(
    sql`UPDATE smm_orders
        SET refunded = 1
        WHERE provider_order_id = ${String(providerOrderId)} AND (refunded = 0 OR refunded IS NULL)`
  );
  return Boolean(res && res.rowsAffected > 0);
}

export async function getSmmOrderByProviderId(providerOrderId) {
  return await db
    .select()
    .from(smmOrders)
    .where(eq(smmOrders.providerOrderId, String(providerOrderId)))
    .get();
}

export async function getRecentSmmOrders(userId, limit = 15) {
  return await db
    .select()
    .from(smmOrders)
    .where(eq(smmOrders.userId, Number(userId)))
    .orderBy(desc(smmOrders.id))
    .limit(limit)
    .all();
}
