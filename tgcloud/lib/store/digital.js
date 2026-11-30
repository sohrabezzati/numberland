/**
 * Digital-account (ProdSeller) orders.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, desc, sql } from 'sdk/db';
import { digitalOrders } from '../../schema.js';

function parseJsonList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map(String);
  try {
    const parsed = JSON.parse(String(val));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapDigitalOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    providerOrderId: row.providerOrderId,
    productId: row.productId,
    productName: row.productName,
    productImage: row.productImage || null,
    quantity: row.quantity,
    userId: row.userId,
    chatId: row.chatId,
    status: row.status,
    deliveryType: row.deliveryType || 'instant',
    requiresEmailActivation: Boolean(row.requiresEmailActivation),
    activationEmails: parseJsonList(row.activationEmails),
    deliveredKeys: parseJsonList(row.deliveredKeys),
    activationInstructions: parseJsonList(row.activationInstructions),
    retailCents: row.retailCents || 0,
    paymentMethod: row.paymentMethod || 'wallet',
    pointsSpent: row.pointsSpent || 0,
    refunded: Boolean(row.refunded),
    createdAt: row.createdAt ? Math.floor(new Date(row.createdAt).getTime() / 1000) : 0,
  };
}

export async function recordDigitalOrder({
  providerOrderId,
  productId,
  productName,
  productImage = null,
  quantity = 1,
  userId,
  chatId,
  status = 'pending',
  deliveryType = 'instant',
  requiresEmailActivation = false,
  activationEmails = [],
  deliveredKeys = [],
  activationInstructions = [],
  wholesaleCents = 0,
  retailCents = 0,
  commissionCents = 0,
  paymentMethod = 'wallet',
  pointsSpent = 0,
}) {
  await db
    .insert(digitalOrders)
    .values({
      providerOrderId: String(providerOrderId),
      productId: String(productId),
      productName: String(productName),
      productImage: productImage ? String(productImage) : null,
      quantity: Math.max(1, Math.round(Number(quantity) || 1)),
      userId: Number(userId),
      chatId: Number(chatId),
      status: String(status),
      deliveryType: String(deliveryType || 'instant'),
      requiresEmailActivation: Boolean(requiresEmailActivation),
      activationEmails: activationEmails?.length ? JSON.stringify(activationEmails) : null,
      deliveredKeys: deliveredKeys?.length ? JSON.stringify(deliveredKeys) : null,
      activationInstructions: activationInstructions?.length ? JSON.stringify(activationInstructions) : null,
      wholesaleCents: Math.round(Number(wholesaleCents || 0)),
      retailCents: Math.round(Number(retailCents || 0)),
      commissionCents: Math.round(Number(commissionCents || 0)),
      paymentMethod: paymentMethod === 'points' ? 'points' : 'wallet',
      pointsSpent: Math.max(0, Math.round(Number(pointsSpent || 0))),
      refunded: false,
    })
    .onConflictDoNothing({ target: digitalOrders.providerOrderId })
    .run();
}

export async function markDigitalOrderRefunded(providerOrderId) {
  const res = await db.run(
    sql`UPDATE digital_orders
        SET refunded = 1
        WHERE provider_order_id = ${String(providerOrderId)} AND (refunded = 0 OR refunded IS NULL)`
  );
  return Boolean(res && res.rowsAffected > 0);
}

export async function getDigitalOrderByProviderId(providerOrderId) {
  const row = await db
    .select()
    .from(digitalOrders)
    .where(eq(digitalOrders.providerOrderId, String(providerOrderId)))
    .get();
  return mapDigitalOrder(row);
}

export async function updateDigitalOrder(providerOrderId, { status, deliveredKeys, activationInstructions }) {
  const fields = {};
  if (status) fields.status = String(status);
  if (deliveredKeys?.length) fields.deliveredKeys = JSON.stringify(deliveredKeys);
  if (activationInstructions?.length) fields.activationInstructions = JSON.stringify(activationInstructions);
  if (Object.keys(fields).length === 0) return;
  await db
    .update(digitalOrders)
    .set(fields)
    .where(eq(digitalOrders.providerOrderId, String(providerOrderId)))
    .run();
}

export async function getRecentDigitalOrders(userId, limit = 15) {
  const rows = await db
    .select()
    .from(digitalOrders)
    .where(eq(digitalOrders.userId, Number(userId)))
    .orderBy(desc(digitalOrders.id))
    .limit(limit)
    .all();
  return rows.map(mapDigitalOrder);
}
