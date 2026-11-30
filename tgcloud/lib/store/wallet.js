/**
 * USD wallet ledger: atomic credit/debit with an immutable transaction log.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, desc, sql } from 'sdk/db';
import { wallets, transactions } from '../../schema.js';

// ==========================================
// Wallet & Ledger Operations
// ==========================================

export async function ensureWallet(userId) {
  const uid = Number(userId);
  await db
    .insert(wallets)
    .values({ userId: uid, balanceCents: 0, totalDepositedCents: 0, totalSpentCents: 0 })
    .onConflictDoNothing({ target: wallets.userId })
    .run();
  return await db.select().from(wallets).where(eq(wallets.userId, uid)).get();
}

export async function getWallet(userId) {
  return await ensureWallet(userId);
}

export async function creditWallet({ userId, amountCents, type = 'deposit', referenceId = null, note = null }) {
  const uid = Number(userId);
  const cents = Math.round(Number(amountCents));
  if (!Number.isFinite(cents) || cents <= 0) {
    throw new Error('Credit amount must be positive.');
  }

  await ensureWallet(uid);
  const isDeposit = type === 'deposit' || type === 'admin_credit';

  // RETURNING gives the exact post-update balance of THIS statement (no read-after-write race).
  const upd = await db.run(
    sql`UPDATE wallets
        SET balance_cents = balance_cents + ${cents},
            total_deposited_cents = total_deposited_cents + ${isDeposit ? cents : 0},
            updated_at = unixepoch()
        WHERE user_id = ${uid}
        RETURNING balance_cents`
  );

  const updated = await db.select().from(wallets).where(eq(wallets.userId, uid)).get();
  const returned = upd && Array.isArray(upd.rows) && upd.rows[0] ? Number(upd.rows[0].balance_cents) : NaN;
  const balanceAfterCents = Number.isFinite(returned) ? returned : updated ? updated.balanceCents : cents;

  await db
    .insert(transactions)
    .values({
      userId: uid,
      type,
      amountCents: cents,
      balanceAfterCents,
      referenceId: referenceId ? String(referenceId) : null,
      note: note ? String(note) : null,
    })
    .run();

  return updated;
}

/**
 * Atomically deducts `amountCents` from the user's wallet only if balance >= amountCents.
 * Returns { ok: true, wallet } or { ok: false, wallet } if insufficient funds.
 */
export async function debitWalletAtomic({
  userId,
  amountCents,
  type = 'purchase',
  referenceId = null,
  note = null,
}) {
  const uid = Number(userId);
  const cents = Math.round(Number(amountCents));
  if (!Number.isFinite(cents) || cents <= 0) {
    throw new Error('Debit amount must be positive.');
  }

  await ensureWallet(uid);
  const isSpend = type === 'purchase';

  const result = await db.run(
    sql`UPDATE wallets
        SET balance_cents = balance_cents - ${cents},
            total_spent_cents = total_spent_cents + ${isSpend ? cents : 0},
            updated_at = unixepoch()
        WHERE user_id = ${uid} AND balance_cents >= ${cents}
        RETURNING balance_cents`
  );

  const current = await db.select().from(wallets).where(eq(wallets.userId, uid)).get();

  const affected = result ? (Array.isArray(result.rows) && result.rows.length) || result.rowsAffected || 0 : 0;
  if (!affected) {
    return { ok: false, wallet: current };
  }
  const returned = Array.isArray(result.rows) && result.rows[0] ? Number(result.rows[0].balance_cents) : NaN;

  await db
    .insert(transactions)
    .values({
      userId: uid,
      type,
      amountCents: -cents,
      balanceAfterCents: Number.isFinite(returned) ? returned : current ? current.balanceCents : 0,
      referenceId: referenceId ? String(referenceId) : null,
      note: note ? String(note) : null,
    })
    .run();

  return { ok: true, wallet: current };
}

export async function getRecentTransactions(userId, limit = 10) {
  return await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, Number(userId)))
    .orderBy(desc(transactions.id))
    .limit(limit)
    .all();
}
