import crypto from 'node:crypto';
import { db, runInTx } from '../db/index.js';
import { type AuthUser, generateReferralCode, getUserById, hashPassword } from './auth.js';
import { addNotification, ensureWallet, processReferralOnRegister } from './store.js';
import { audit } from './audit.js';
import { displayName, type TgUser } from './telegram.js';

/** Only Persian and English are supported; Dari/Pashto map to Persian, everything else to English. */
const langOf = (code?: string | null) => {
  const l = String(code || '').trim().toLowerCase();
  return l.startsWith('fa') || l.startsWith('ps') || l === 'prs' ? 'fa' : 'en';
};

export function findUserIdByTelegram(telegramId: number): number | null {
  const r = db.prepare('SELECT id, merged_into FROM users WHERE telegram_id = ?').get(telegramId) as { id: number; merged_into: number | null } | undefined;
  return r ? Number(r.merged_into || r.id) : null;
}

export function getTelegramChatId(userId: number): number | null {
  const r = db.prepare('SELECT telegram_id, tg_bot_blocked, tg_notify FROM users WHERE id = ?').get(userId) as
    | { telegram_id: number | null; tg_bot_blocked: number; tg_notify: number }
    | undefined;
  return r?.telegram_id && !r.tg_bot_blocked && r.tg_notify ? Number(r.telegram_id) : null;
}

/**
 * Resolves a referral start parameter: `ref_<CODE>` (main referral code) or the bot's legacy
 * `ref_<telegramId>` (numeric). Returns the referral code of the referrer, or undefined.
 */
function referralCodeFromStart(startParam?: string | null): string | undefined {
  const m = String(startParam || '').match(/^ref_([A-Za-z0-9]+)$/);
  if (!m) return undefined;
  if (/^\d+$/.test(m[1])) {
    const r = db.prepare('SELECT referral_code FROM users WHERE telegram_id = ?').get(Number(m[1])) as { referral_code: string } | undefined;
    return r?.referral_code;
  }
  return m[1].toUpperCase();
}

/**
 * Finds or creates the main-DB account for a Telegram user (Mini App sign-in, bot requests).
 * New accounts: random password hash, auth_kind 'telegram', wallet, referral from the start param.
 * Profile fields are refreshed on every call. Blocked users stay blocked (callers check status).
 */
export function upsertTelegramUser(tg: TgUser, opts: { startParam?: string | null } = {}): { user: AuthUser; isNew: boolean; referrerId: number | null } {
  const existingId = findUserIdByTelegram(tg.id);
  if (existingId) {
    db.prepare(
      `UPDATE users SET telegram_username = COALESCE(?, telegram_username), telegram_photo_url = COALESCE(?, telegram_photo_url),
         tg_bot_blocked = 0 WHERE id = ? AND telegram_id = ?`,
    ).run(tg.username ?? null, tg.photo_url ?? null, existingId, tg.id);
    // Keep a sensible display name for Telegram-only accounts (web users keep their own name).
    if (tg.first_name || tg.last_name || tg.username) {
      db.prepare("UPDATE users SET name = ? WHERE id = ? AND auth_kind = 'telegram'").run(displayName(tg).slice(0, 80), existingId);
    }
    return { user: getUserById(existingId)!, isNew: false, referrerId: null };
  }

  let userId = 0;
  for (let attempt = 0; attempt < 5 && !userId; attempt++) {
    try {
      const isFirst = Number((db.prepare('SELECT COUNT(*) n FROM users').get() as { n: number }).n) === 0;
      userId = Number(
        db
          .prepare(
            `INSERT INTO users (name, password_hash, role, referral_code, lang, currency, telegram_id, telegram_username, telegram_photo_url, auth_kind)
             VALUES (?, ?, ?, ?, ?, 'AFN', ?, ?, ?, 'telegram')`,
          )
          .run(
            displayName(tg).slice(0, 80),
            hashPassword(crypto.randomBytes(24).toString('hex')),
            isFirst ? 'owner' : 'user',
            generateReferralCode(),
            langOf(tg.language_code),
            tg.id,
            tg.username ?? null,
            tg.photo_url ?? null,
          ).lastInsertRowid,
      );
    } catch (err) {
      // Concurrent first sign-in from the bot and the Mini App: the other insert won.
      const id = findUserIdByTelegram(tg.id);
      if (id) return { user: getUserById(id)!, isNew: false, referrerId: null };
      if (!/referral_code/.test(String((err as Error).message))) throw err;
    }
  }
  ensureWallet(userId);
  const ref = processReferralOnRegister(userId, referralCodeFromStart(opts.startParam));
  addNotification({
    userId,
    titleEn: 'Welcome to Gelim',
    titleFa: 'به گلیم خوش آمدید',
    bodyEn: 'Your account is ready. Top up your wallet to start shopping.',
    bodyFa: 'حساب شما آماده است. برای شروع خرید، کیف پول خود را شارژ کنید.',
    kind: 'info',
    push: false,
  });
  return { user: getUserById(userId)!, isNew: true, referrerId: ref?.referrerId ?? null };
}

// ---------------- Payment receipts (idempotent external credits) ----------------

export const receiptKey = (provider: string, externalId: string) => `${provider}:${externalId}`;

/** Claims an external payment exactly once. Returns true only for the first caller. */
export function claimPaymentReceipt(opts: { provider: string; externalId: string; userId?: number | null; amountCents?: number | null; meta?: unknown }): boolean {
  const res = db
    .prepare('INSERT OR IGNORE INTO payment_receipts (key, provider, external_id, user_id, amount_cents, meta_json) VALUES (?, ?, ?, ?, ?, ?)')
    .run(
      receiptKey(opts.provider, opts.externalId),
      opts.provider,
      opts.externalId,
      opts.userId ?? null,
      opts.amountCents ?? null,
      opts.meta === undefined ? null : JSON.stringify(opts.meta),
    );
  return Number(res.changes) > 0;
}

export function setReceiptStatus(provider: string, externalId: string, status: 'credited' | 'refunded') {
  db.prepare('UPDATE payment_receipts SET status = ?, updated_at = unixepoch() WHERE key = ?').run(status, receiptKey(provider, externalId));
}

/** Releases a claim that never paid out (e.g. the credit itself failed), so a retry can succeed. */
export function releasePaymentReceipt(provider: string, externalId: string) {
  db.prepare("DELETE FROM payment_receipts WHERE key = ? AND status = 'claimed'").run(receiptKey(provider, externalId));
}

// ---------------- Linking a website account to Telegram ----------------

export type LinkResult = { ok: true; merged: boolean; movedCents: number; movedPoints: number } | { ok: false; error: string; code: string };

/**
 * Connects a Telegram account to a website account. If the Telegram id already has its own
 * account (from the Mini App / bot), that account is merged INTO the website account in one
 * transaction: rows are re-pointed, balances move with matching ledger entries, and the absorbed
 * account is blocked with merged_into set. Idempotent: linking the same pair twice is a no-op.
 */
export function linkTelegramToUser(targetUserId: number, tg: TgUser, ip?: string | null): LinkResult {
  const target = db.prepare('SELECT id, telegram_id, status FROM users WHERE id = ?').get(targetUserId) as
    | { id: number; telegram_id: number | null; status: string }
    | undefined;
  if (!target || target.status !== 'active') return { ok: false, error: 'Account not available.', code: 'NOT_FOUND' };
  if (target.telegram_id && Number(target.telegram_id) !== tg.id) {
    return { ok: false, error: 'This account is already connected to another Telegram account. Disconnect it first.', code: 'ALREADY_LINKED' };
  }
  if (Number(target.telegram_id) === tg.id) return { ok: true, merged: false, movedCents: 0, movedPoints: 0 };

  const source = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(tg.id) as Record<string, any> | undefined;
  if (source && source.merged_into) return { ok: false, error: 'This Telegram account is already connected to another account.', code: 'TG_TAKEN' };
  if (source && source.auth_kind !== 'telegram') {
    return { ok: false, error: 'This Telegram account is already connected to another account.', code: 'TG_TAKEN' };
  }

  let movedCents = 0;
  let movedPoints = 0;
  runInTx(() => {
    if (source) {
      const sid = Number(source.id);
      ensureWalletRaw(targetUserId);
      const w = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(sid) as Record<string, number> | undefined;
      movedCents = Number(w?.balance_cents || 0);
      movedPoints = Number(w?.points_balance || 0);
      // Re-point history and open business rows.
      for (const t of ['orders', 'smm_orders', 'digital_orders', 'deposit_requests', 'notifications', 'transactions', 'point_transactions']) {
        db.prepare(`UPDATE ${t} SET user_id = ? WHERE user_id = ?`).run(targetUserId, sid);
      }
      db.prepare('UPDATE OR IGNORE referrals SET referred_user_id = ? WHERE referred_user_id = ?').run(targetUserId, sid);
      db.prepare('DELETE FROM referrals WHERE referred_user_id = ?').run(sid);
      db.prepare('UPDATE referrals SET referrer_user_id = ? WHERE referrer_user_id = ?').run(targetUserId, sid);
      db.prepare('DELETE FROM referrals WHERE referred_user_id = referrer_user_id').run();
      db.prepare('UPDATE payment_receipts SET user_id = ? WHERE user_id = ?').run(targetUserId, sid);
      // Balances: out of the absorbed wallet, into the target, each with a ledger line.
      if (movedCents > 0 || movedPoints > 0) {
        db.prepare('UPDATE wallets SET balance_cents = 0, points_balance = 0, updated_at = unixepoch() WHERE user_id = ?').run(sid);
        db.prepare(
          `UPDATE wallets SET balance_cents = balance_cents + ?, points_balance = points_balance + ?,
             total_deposited_cents = total_deposited_cents + ?, total_spent_cents = total_spent_cents + ?,
             total_points_earned = total_points_earned + ?, total_points_spent = total_points_spent + ?, updated_at = unixepoch()
           WHERE user_id = ?`,
        ).run(movedCents, movedPoints, Number(w?.total_deposited_cents || 0), Number(w?.total_spent_cents || 0), Number(w?.total_points_earned || 0), Number(w?.total_points_spent || 0), targetUserId);
        const after = db.prepare('SELECT balance_cents, points_balance FROM wallets WHERE user_id = ?').get(targetUserId) as { balance_cents: number; points_balance: number };
        if (movedCents > 0) {
          db.prepare("INSERT INTO transactions (user_id, type, amount_cents, balance_after_cents, reference_id, note) VALUES (?, 'merge_in', ?, ?, ?, ?)").run(
            targetUserId, movedCents, after.balance_cents, `merge:${sid}`, 'Balance moved from your Telegram account',
          );
        }
        if (movedPoints > 0) {
          db.prepare("INSERT INTO point_transactions (user_id, type, amount_points, balance_after_points, reference_id, note) VALUES (?, 'merge_in', ?, ?, ?, ?)").run(
            targetUserId, movedPoints, after.points_balance, `merge:${sid}`, 'Points moved from your Telegram account',
          );
        }
      }
      db.prepare("UPDATE users SET telegram_id = NULL, status = 'blocked', merged_into = ? WHERE id = ?").run(targetUserId, sid);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(sid);
    }
    db.prepare('UPDATE users SET telegram_id = ?, telegram_username = ?, telegram_photo_url = COALESCE(?, telegram_photo_url) WHERE id = ?').run(
      tg.id, tg.username ?? null, tg.photo_url ?? null, targetUserId,
    );
  });
  audit({
    actorUserId: targetUserId,
    action: source ? 'user.telegram_merge' : 'user.telegram_link',
    targetType: 'user',
    targetId: targetUserId,
    after: { telegramId: tg.id, mergedFrom: source ? Number(source.id) : null, movedCents, movedPoints },
    ip: ip ?? null,
  });
  return { ok: true, merged: Boolean(source), movedCents, movedPoints };
}

export function unlinkTelegram(userId: number): { ok: boolean; error?: string } {
  const u = db.prepare('SELECT auth_kind, email, phone, google_sub FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!u) return { ok: false, error: 'Not found.' };
  if (u.auth_kind === 'telegram' && !u.email && !u.phone && !u.google_sub) {
    return { ok: false, error: 'Add an email or phone with a password first, or you would lose access to this account.' };
  }
  db.prepare('UPDATE users SET telegram_id = NULL, telegram_username = NULL WHERE id = ?').run(userId);
  audit({ actorUserId: userId, action: 'user.telegram_unlink', targetType: 'user', targetId: userId });
  return { ok: true };
}

function ensureWalletRaw(userId: number) {
  db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(userId);
}
