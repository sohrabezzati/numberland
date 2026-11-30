import { db, EndpointError } from 'sdk';
import { sql } from 'sdk/db';
import {
  getSetting,
  setSetting,
  claimPaymentReceipt,
  releasePaymentReceipt,
  creditWallet,
  creditPoints,
} from './store.js';

/**
 * Gift / promo codes. Definitions live in the `tg_promo_codes` settings JSON (managed by admins);
 * usage is tracked with atomic per-code counters (`promo_uses:<CODE>`) and a per-user
 * `payment_receipts` claim (`promo:<CODE>:<userId>`), so each user redeems a code once and the
 * global maxUses can never be exceeded under concurrency.
 */

export function normalizePromoCode(code) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

export async function loadPromos() {
  const raw = await getSetting('tg_promo_codes');
  if (!raw) return [];
  let list = [];
  try {
    const arr = JSON.parse(raw);
    list = Array.isArray(arr) ? arr : [];
  } catch {
    list = [];
  }
  if (list.length === 0) return list;
  const rows = await db.all(
    sql`SELECT key, value FROM settings WHERE key >= 'promo_uses:' AND key < 'promo_uses;'`
  );
  const uses = new Map((rows || []).map((r) => [String(r.key).slice('promo_uses:'.length), Number(r.value) || 0]));
  return list.map((p) => ({ ...p, usedCount: Math.max(Number(p.usedCount || 0), uses.get(p.code) || 0) }));
}

export async function savePromos(list) {
  // usedCount is derived from counters; don't persist a stale copy.
  const clean = list.map(({ usedCount, ...rest }) => rest);
  await setSetting('tg_promo_codes', JSON.stringify(clean));
}

async function incrementUseIfAvailable(code, maxUses, baseUsed) {
  const key = `promo_uses:${code}`;
  await db.run(
    sql`INSERT INTO settings (key, value, updated_at) VALUES (${key}, ${String(Math.max(0, baseUsed))}, unixepoch())
        ON CONFLICT(key) DO NOTHING`
  );
  const res = await db.run(
    sql`UPDATE settings
        SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT), updated_at = unixepoch()
        WHERE key = ${key} AND CAST(value AS INTEGER) < ${Number(maxUses)}`
  );
  return Boolean(res && res.rowsAffected > 0);
}

async function decrementUse(code) {
  await db.run(
    sql`UPDATE settings SET value = CAST(MAX(CAST(value AS INTEGER) - 1, 0) AS TEXT)
        WHERE key = ${`promo_uses:${code}`}`
  );
}

/**
 * Redeems `code` for `userId`. Throws EndpointError on any refusal.
 * Returns { code, rewardType, rewardValue, wallet }.
 */
export async function redeemPromo(userId, rawCode) {
  const code = normalizePromoCode(rawCode);
  if (code.length < 3) throw new EndpointError('Please enter a valid gift code.', { code: 'INVALID_PROMO' });

  const raw = await getSetting('tg_promo_codes');
  let list = [];
  try {
    list = raw ? JSON.parse(raw) : [];
  } catch {
    list = [];
  }
  const promo = (Array.isArray(list) ? list : []).find((p) => p && p.code === code);
  if (!promo || !promo.active) {
    throw new EndpointError('Invalid or inactive promo code.', { code: 'INVALID_PROMO' });
  }
  const rewardValue = Math.round(Number(promo.rewardValue || 0));
  if (!(rewardValue > 0)) throw new EndpointError('Invalid or inactive promo code.', { code: 'INVALID_PROMO' });

  const claimKey = `${code}:${Number(userId)}`;
  const claimed = await claimPaymentReceipt({
    provider: 'promo',
    externalId: claimKey,
    userId,
    amountCents: promo.rewardType === 'wallet' ? rewardValue : 0,
  });
  if (!claimed) throw new EndpointError('You have already redeemed this code.', { code: 'ALREADY_REDEEMED' });

  const ok = await incrementUseIfAvailable(code, Math.max(1, Number(promo.maxUses || 1)), Number(promo.usedCount || 0));
  if (!ok) {
    await releasePaymentReceipt('promo', claimKey);
    throw new EndpointError('This promo code has reached its usage limit.', { code: 'PROMO_EXHAUSTED' });
  }

  try {
    const wallet =
      promo.rewardType === 'wallet'
        ? await creditWallet({ userId, amountCents: rewardValue, type: 'deposit', referenceId: `promo:${code}`, note: `Gift code ${code}` })
        : await creditPoints({ userId, amountPoints: rewardValue, type: 'admin_credit', referenceId: `promo:${code}`, note: `Gift code ${code}` });
    return { code, rewardType: promo.rewardType === 'wallet' ? 'wallet' : 'points', rewardValue, wallet };
  } catch (err) {
    await decrementUse(code);
    await releasePaymentReceipt('promo', claimKey);
    throw err;
  }
}
