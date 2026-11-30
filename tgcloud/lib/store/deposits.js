/**
 * Deposit/payment orders, external-payment idempotency receipts and admin approval.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, and, sql, inArray } from 'sdk/db';
import { transactions, depositRequests, paymentReceipts, orders } from '../../schema.js';
import { creditWallet } from './wallet.js';

// ==========================================
// Deposit & Payment Orders (Binance Pay / BEP20 / TON)
// ==========================================

// Methods paid by a raw on-chain transfer to one shared address: each order gets a unique
// cents offset so a transfer can be matched to exactly one order (anti front-running).
export const UNIQUE_AMOUNT_METHODS = ['usdt_bep20', 'usdc_bep20'];

async function pickUniqueAmountCents(method, baseCents) {
  const sinceSec = Math.floor(Date.now() / 1000) - 2 * 60 * 60;
  const rows = await db
    .select({ amountCents: depositRequests.amountCents })
    .from(depositRequests)
    .where(
      and(
        eq(depositRequests.method, String(method)),
        inArray(depositRequests.status, ['pending', 'review']),
        sql`${depositRequests.createdAt} >= ${sinceSec}`
      )
    )
    .all();
  const taken = new Set(rows.map((r) => Number(r.amountCents)));
  const free = [];
  for (let off = 1; off <= 99; off++) {
    if (!taken.has(baseCents + off)) free.push(off);
  }
  const pool = free.length ? free : Array.from({ length: 99 }, (_, i) => i + 1);
  return baseCents + pool[Math.floor(Math.random() * pool.length)];
}

export async function createDepositRequest({
  userId,
  chatId,
  amountCents,
  method = 'usdt_bep20',
  proofText = null,
  targetService = null,
  targetCountry = null,
  sessionMinutes = 10,
  expiresAt = null,
  quoteAmount = null,
}) {
  const baseCents = Math.round(Number(amountCents));
  const finalCents = UNIQUE_AMOUNT_METHODS.includes(String(method))
    ? await pickUniqueAmountCents(method, baseCents)
    : baseCents;
  const expiry =
    expiresAt instanceof Date && Number.isFinite(expiresAt.getTime())
      ? expiresAt
      : new Date(Date.now() + sessionMinutes * 60 * 1000);
  const rows = await db
    .insert(depositRequests)
    .values({
      userId: Number(userId),
      chatId: Number(chatId),
      amountCents: finalCents,
      method: String(method),
      proofText: proofText ? String(proofText) : null,
      targetService: targetService ? String(targetService) : null,
      targetCountry: targetCountry ? String(targetCountry) : null,
      autoVerified: false,
      quoteAmount: Number.isFinite(Number(quoteAmount)) && quoteAmount !== null ? Number(quoteAmount) : null,
      expiresAt: expiry,
      status: 'pending',
    })
    .returning()
    .run();
  return rows[0] || null;
}

export const MAX_OPEN_DEPOSITS_PER_USER = 8;

/** Number of the user's deposits that are still open (pending/review) and created in the last 24h. */
export async function countOpenDeposits(userId) {
  const nowSec = Math.floor(Date.now() / 1000);
  const sinceSec = Math.floor(Date.now() / 1000) - 24 * 60 * 60;
  const row = await db.get(
    sql`SELECT COUNT(*) AS c FROM deposit_requests
        WHERE user_id = ${Number(userId)} AND created_at >= ${sinceSec}
          AND (status = 'review' OR (status = 'pending' AND (expires_at IS NULL OR expires_at > ${nowSec})))`
  );
  return Number(row?.c || 0);
}

export async function getDepositRequest(id) {
  return await db
    .select()
    .from(depositRequests)
    .where(eq(depositRequests.id, Number(id)))
    .get();
}

export async function findDepositByTxId(txId) {
  if (!txId) return null;
  return await db
    .select()
    .from(depositRequests)
    .where(eq(depositRequests.txId, String(txId).trim()))
    .get();
}

/**
 * Attaches the payment proof and moves the deposit to `newStatus`, but ONLY while the
 * deposit is still open ('pending' | 'review'). Returns true if this call won the transition.
 */
export async function attachDepositTxId(id, txId, proofText, newStatus = 'review', autoVerified = false) {
  const res = await db.run(
    sql`UPDATE deposit_requests
        SET tx_id = ${txId ? String(txId).trim() : null},
            proof_text = ${proofText ? String(proofText).slice(0, 1000) : null},
            status = ${String(newStatus)},
            auto_verified = ${autoVerified ? 1 : 0}
        WHERE id = ${Number(id)} AND status IN ('pending', 'review')`
  );
  return Boolean(res && res.rowsAffected > 0);
}

/**
 * Conditionally resolves an open deposit. Pass `userId` to also require ownership.
 */
export async function resolveDepositRequest(id, newStatus, { userId = null } = {}) {
  const res =
    userId === null || userId === undefined
      ? await db.run(
          sql`UPDATE deposit_requests
              SET status = ${newStatus}
              WHERE id = ${Number(id)} AND status IN ('pending', 'review')`
        )
      : await db.run(
          sql`UPDATE deposit_requests
              SET status = ${newStatus}
              WHERE id = ${Number(id)} AND user_id = ${Number(userId)} AND status IN ('pending', 'review')`
        );
  return Boolean(res && res.rowsAffected > 0);
}

// ==========================================
// External Payment Idempotency (payment_receipts)
// ==========================================

export function paymentReceiptKey(provider, externalId) {
  return `${String(provider).toLowerCase()}:${String(externalId).trim()}`;
}

/**
 * Atomically claims an external payment id. Returns true only for the first caller;
 * every replay / concurrent duplicate gets false and must NOT credit anything.
 */
export async function claimPaymentReceipt({ provider, externalId, userId, depositId = null, amountCents = 0 }) {
  const ext = String(externalId || '').trim();
  if (!ext) return false;
  const rows = await db
    .insert(paymentReceipts)
    .values({
      receiptKey: paymentReceiptKey(provider, ext),
      provider: String(provider).toLowerCase(),
      externalId: ext,
      userId: Number(userId),
      depositId: depositId === null || depositId === undefined ? null : Number(depositId),
      amountCents: Math.max(0, Math.round(Number(amountCents) || 0)),
      status: 'claimed',
    })
    .onConflictDoNothing({ target: paymentReceipts.receiptKey })
    .returning()
    .run();
  return Array.isArray(rows) && rows.length > 0;
}

export async function markPaymentReceiptCredited(provider, externalId) {
  await db
    .update(paymentReceipts)
    .set({ status: 'credited' })
    .where(eq(paymentReceipts.receiptKey, paymentReceiptKey(provider, externalId)))
    .run();
}

/**
 * Admin approval of a deposit: claims its TxID (if any) so the same external payment cannot be
 * credited on two orders, conditionally resolves the deposit, then credits the wallet.
 * Returns { ok: true, wallet } or { ok: false, reason: 'duplicate_tx' | 'already_resolved' }.
 */
export async function approveDepositAndCredit(dep, { note = null } = {}) {
  const txId = dep && dep.txId ? String(dep.txId).trim() : '';
  if (txId) {
    const claimed = await claimPaymentReceipt({
      provider: dep.method,
      externalId: txId,
      userId: dep.userId,
      depositId: dep.id,
      amountCents: dep.amountCents,
    });
    if (!claimed) return { ok: false, reason: 'duplicate_tx' };
  }
  const resolved = await resolveDepositRequest(dep.id, 'approved');
  if (!resolved) {
    if (txId) await releasePaymentReceipt(dep.method, txId);
    return { ok: false, reason: 'already_resolved' };
  }
  const wallet = await creditWallet({
    userId: dep.userId,
    amountCents: dep.amountCents,
    type: 'deposit',
    referenceId: `dep:${dep.id}`,
    note: note || `Deposit #${dep.id} (Admin approved)`,
  });
  if (txId) await markPaymentReceiptCredited(dep.method, txId);
  return { ok: true, wallet };
}

export async function releasePaymentReceipt(provider, externalId) {
  await db
    .delete(paymentReceipts)
    .where(eq(paymentReceipts.receiptKey, paymentReceiptKey(provider, externalId)))
    .run();
}

/**
 * Finds the wallet credit made for a Telegram Stars charge (new receipts first, then legacy
 * ledger rows that stored the raw charge id as reference). Returns { userId, amountCents } or null.
 */
export async function findStarsCredit(chargeId) {
  const id = String(chargeId || '').trim();
  if (!id) return null;
  const receipt = await getPaymentReceipt('stars', id);
  if (receipt) return { userId: Number(receipt.userId), amountCents: Number(receipt.amountCents || 0) };
  const legacy = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.referenceId, id), eq(transactions.type, 'deposit')))
    .get();
  return legacy ? { userId: Number(legacy.userId), amountCents: Number(legacy.amountCents || 0) } : null;
}

export async function getPaymentReceipt(provider, externalId) {
  return await db
    .select()
    .from(paymentReceipts)
    .where(eq(paymentReceipts.receiptKey, paymentReceiptKey(provider, externalId)))
    .get();
}
