import { db, runInTx } from '../db/index.js';
import { DEFAULT_BASE_URL, DEFAULT_MARKUP_PERCENT } from './secondnumber.js';
import { SECRET_SETTING_KEYS, decryptSecret, encryptSecret, isEncrypted } from './secrets.js';

export const DEFAULT_AFN_PER_USD = 70;
export const DEFAULT_SMM_MARKUP_PERCENT = 25;
export const DEFAULT_DIGITAL_MARKUP_PERCENT = 25;
export const DEFAULT_POINTS_PER_USD = 100;
export const DEFAULT_REFERRAL_REWARD_POINTS = 10;
export const DEFAULT_REFERRAL_WELCOME_POINTS = 5;

export function usdToCents(usd: number | string): number {
  const n = Number(usd);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** Reads a setting; secret keys are decrypted transparently (see SECRET_SETTING_KEYS). */
export function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  if (!row) return null;
  if (!isEncrypted(row.value)) return row.value;
  try {
    return decryptSecret(row.value);
  } catch {
    // Wrong/missing SECRETS_KEY: treat as "not configured" instead of breaking every request.
    if (!undecryptable.has(key)) {
      undecryptable.add(key);
      console.error(`[secrets] cannot decrypt setting "${key}" — SECRETS_KEY changed or key file lost. Re-enter it in the admin.`);
    }
    return null;
  }
}
const undecryptable = new Set<string>();

/** Writes a setting; secret keys are always encrypted at rest. */
export function setSetting(key: string, value: string) {
  const v = String(value);
  const stored = SECRET_SETTING_KEYS.has(key) && v ? encryptSecret(v) : v;
  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch())
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()`
  ).run(key, stored);
}

export function getNumSetting(key: string, fallback: number, min = 0): number {
  const raw = getSetting(key);
  if (raw === null || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min ? n : fallback;
}

export function getAllConfig() {
  return {
    markupPercent: getNumSetting('markup_percent', DEFAULT_MARKUP_PERCENT, 0),
    smmMarkupPercent: getNumSetting('smm_markup_percent', DEFAULT_SMM_MARKUP_PERCENT, 0),
    digitalMarkupPercent: getNumSetting('digital_markup_percent', DEFAULT_DIGITAL_MARKUP_PERCENT, 0),
    afnPerUsd: getNumSetting('afn_per_usd', DEFAULT_AFN_PER_USD, 1),
    pointsPerUsd: Math.round(getNumSetting('points_per_usd', DEFAULT_POINTS_PER_USD, 1)),
    referralRewardPoints: Math.round(getNumSetting('referral_reward_points', DEFAULT_REFERRAL_REWARD_POINTS, 0)),
    referralWelcomePoints: Math.round(getNumSetting('referral_welcome_points', DEFAULT_REFERRAL_WELCOME_POINTS, 0)),
    starsPerUsd: Math.round(getNumSetting('stars_per_usd', 50, 1)),
    providerApiKey: getSetting('provider_api_key') || '',
    providerBaseUrl: getSetting('provider_base_url') || DEFAULT_BASE_URL,
    prosmmApiKey: getSetting('prosmm_api_key') || '',
    prodsellerApiKey: getSetting('prodseller_api_key') || '',
    hesabpayApiKey: getSetting('hesabpay_api_key') || '',
    hesabpayBaseUrl: getSetting('hesabpay_base_url') || 'https://api.hesab.com',
    binanceUid: getSetting('pay_binance_uid') || '',
    usdtBep20: getSetting('pay_usdt_bep20') || '',
    usdcBep20: getSetting('pay_usdc_bep20') || getSetting('pay_usdt_bep20') || '',
    binanceApiKey: getSetting('binance_api_key') || '',
    binanceApiSecret: getSetting('binance_api_secret') || '',
  };
}

export interface WalletRecord {
  userId: number;
  balanceCents: number;
  totalDepositedCents: number;
  totalSpentCents: number;
  pointsBalance: number;
  totalPointsEarned: number;
  totalPointsSpent: number;
}

function mapWallet(r: Record<string, unknown>): WalletRecord {
  return {
    userId: Number(r.user_id),
    balanceCents: Number(r.balance_cents || 0),
    totalDepositedCents: Number(r.total_deposited_cents || 0),
    totalSpentCents: Number(r.total_spent_cents || 0),
    pointsBalance: Number(r.points_balance || 0),
    totalPointsEarned: Number(r.total_points_earned || 0),
    totalPointsSpent: Number(r.total_points_spent || 0),
  };
}

export function ensureWallet(userId: number): WalletRecord {
  db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(userId);
  const row = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as Record<string, unknown>;
  return mapWallet(row);
}

export function creditWallet(opts: {
  userId: number;
  amountCents: number;
  type?: string;
  referenceId?: string | null;
  note?: string | null;
}): WalletRecord {
  const cents = Math.round(Number(opts.amountCents));
  if (!Number.isFinite(cents) || cents <= 0) throw new Error('Credit amount must be positive.');
  const type = opts.type || 'deposit';
  const isDeposit = type === 'deposit' || type === 'admin_credit' || type === 'promo';

  return runInTx(() => {
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(opts.userId);
    db.prepare(
      `UPDATE wallets
       SET balance_cents = balance_cents + ?,
           total_deposited_cents = total_deposited_cents + ?,
           updated_at = unixepoch()
       WHERE user_id = ?`
    ).run(cents, isDeposit ? cents : 0, opts.userId);

    const updated = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(opts.userId) as Record<string, unknown>);
    db.prepare(
      `INSERT INTO transactions (user_id, type, amount_cents, balance_after_cents, reference_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(opts.userId, type, cents, updated.balanceCents, opts.referenceId ?? null, opts.note ?? null);
    return updated;
  });
}

export function debitWalletAtomic(opts: {
  userId: number;
  amountCents: number;
  type?: string;
  referenceId?: string | null;
  note?: string | null;
}): { ok: boolean; wallet: WalletRecord } {
  const cents = Math.round(Number(opts.amountCents));
  if (!Number.isFinite(cents) || cents <= 0) throw new Error('Debit amount must be positive.');
  const type = opts.type || 'purchase';
  const isSpend = type === 'purchase';

  return runInTx(() => {
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(opts.userId);
    const res = db
      .prepare(
        `UPDATE wallets
         SET balance_cents = balance_cents - ?,
             total_spent_cents = total_spent_cents + ?,
             updated_at = unixepoch()
         WHERE user_id = ? AND balance_cents >= ?`
      )
      .run(cents, isSpend ? cents : 0, opts.userId, cents);

    const current = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(opts.userId) as Record<string, unknown>);
    if (!res.changes) return { ok: false, wallet: current };

    db.prepare(
      `INSERT INTO transactions (user_id, type, amount_cents, balance_after_cents, reference_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(opts.userId, type, -cents, current.balanceCents, opts.referenceId ?? null, opts.note ?? null);
    return { ok: true, wallet: current };
  });
}

export function creditPoints(opts: {
  userId: number;
  amountPoints: number;
  type?: string;
  referenceId?: string | null;
  note?: string | null;
}): WalletRecord {
  const pts = Math.round(Number(opts.amountPoints));
  if (!Number.isFinite(pts) || pts <= 0) throw new Error('Points credit must be positive.');
  const type = opts.type || 'referral_reward';
  const isEarned = type !== 'refund';

  return runInTx(() => {
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(opts.userId);
    db.prepare(
      `UPDATE wallets
       SET points_balance = points_balance + ?,
           total_points_earned = total_points_earned + ?,
           updated_at = unixepoch()
       WHERE user_id = ?`
    ).run(pts, isEarned ? pts : 0, opts.userId);

    const updated = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(opts.userId) as Record<string, unknown>);
    db.prepare(
      `INSERT INTO point_transactions (user_id, type, amount_points, balance_after_points, reference_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(opts.userId, type, pts, updated.pointsBalance, opts.referenceId ?? null, opts.note ?? null);
    return updated;
  });
}

export function debitPointsAtomic(opts: {
  userId: number;
  amountPoints: number;
  type?: string;
  referenceId?: string | null;
  note?: string | null;
}): { ok: boolean; wallet: WalletRecord } {
  const pts = Math.round(Number(opts.amountPoints));
  if (!Number.isFinite(pts) || pts <= 0) throw new Error('Points debit must be positive.');
  const type = opts.type || 'purchase';
  const isSpend = type === 'purchase';

  return runInTx(() => {
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(opts.userId);
    const res = db
      .prepare(
        `UPDATE wallets
         SET points_balance = points_balance - ?,
             total_points_spent = total_points_spent + ?,
             updated_at = unixepoch()
         WHERE user_id = ? AND points_balance >= ?`
      )
      .run(pts, isSpend ? pts : 0, opts.userId, pts);

    const current = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(opts.userId) as Record<string, unknown>);
    if (!res.changes) return { ok: false, wallet: current };

    db.prepare(
      `INSERT INTO point_transactions (user_id, type, amount_points, balance_after_points, reference_id, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(opts.userId, type, -pts, current.pointsBalance, opts.referenceId ?? null, opts.note ?? null);
    return { ok: true, wallet: current };
  });
}

export function calculateRequiredPoints(retailCents: number): number {
  const rate = getNumSetting('points_per_usd', DEFAULT_POINTS_PER_USD, 1);
  return Math.max(1, Math.ceil((Math.max(0, retailCents) / 100) * rate));
}

export function addNotification(opts: {
  userId: number;
  titleEn: string;
  titleFa: string;
  bodyEn: string;
  bodyFa: string;
  kind?: string;
  /** Also push to the user's Telegram chat (default true; delivered by the outbox worker). */
  push?: boolean;
  /** Mini App path for the push's "Open" button, e.g. '/panel/orders'. */
  link?: string;
}) {
  db.prepare(
    `INSERT INTO notifications (user_id, title_en, title_fa, body_en, body_fa, kind)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(opts.userId, opts.titleEn, opts.titleFa, opts.bodyEn, opts.bodyFa, opts.kind || 'info');
  if (opts.push !== false) notificationHooks.forEach((h) => h(opts));
}

type NotificationHook = (n: { userId: number; titleEn: string; titleFa: string; bodyEn: string; bodyFa: string; kind?: string; link?: string }) => void;
const notificationHooks: NotificationHook[] = [];
/** Lets delivery channels (Telegram outbox) subscribe without store.ts importing them. */
export function onNotification(hook: NotificationHook) {
  notificationHooks.push(hook);
}

export function getUserNotifications(userId: number, limit = 20) {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?')
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    titleEn: String(r.title_en),
    titleFa: String(r.title_fa),
    bodyEn: String(r.body_en),
    bodyFa: String(r.body_fa),
    kind: String(r.kind || 'info'),
    isRead: Boolean(r.is_read),
    createdAt: Number(r.created_at || 0),
  }));
}

export function markNotificationsRead(userId: number) {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(userId);
}

export function processReferralOnRegister(referredUserId: number, referralCode?: string) {
  const code = String(referralCode || '').trim().toUpperCase();
  if (!code) return null;
  const referrer = db
    .prepare("SELECT id, status FROM users WHERE referral_code = ? AND status = 'active'")
    .get(code) as { id: number; status: string } | undefined;
  if (!referrer || referrer.id === referredUserId) return null;

  const cfg = getAllConfig();
  const inserted = db
    .prepare(
      `INSERT OR IGNORE INTO referrals (referred_user_id, referrer_user_id, points_awarded, welcome_bonus_points)
       VALUES (?, ?, ?, ?)`
    )
    .run(referredUserId, referrer.id, cfg.referralRewardPoints, cfg.referralWelcomePoints);
  if (!inserted.changes) return null;

  db.prepare('UPDATE users SET referred_by = ? WHERE id = ?').run(referrer.id, referredUserId);
  if (cfg.referralRewardPoints > 0) {
    creditPoints({
      userId: referrer.id,
      amountPoints: cfg.referralRewardPoints,
      type: 'referral_reward',
      referenceId: `ref:${referredUserId}`,
      note: `Referral reward (#${referredUserId})`,
    });
    addNotification({
      userId: referrer.id,
      titleEn: 'New Referral Reward',
      titleFa: 'پاداش دعوت جدید',
      bodyEn: `You earned +${cfg.referralRewardPoints} points from a new friend sign-up!`,
      bodyFa: `شما +${cfg.referralRewardPoints} امتیاز از عضویت دوست جدیدتان دریافت کردید!`,
      kind: 'success',
    });
  }
  if (cfg.referralWelcomePoints > 0) {
    creditPoints({
      userId: referredUserId,
      amountPoints: cfg.referralWelcomePoints,
      type: 'referral_welcome',
      referenceId: `ref_by:${referrer.id}`,
      note: 'Referral welcome bonus',
    });
  }
  return { referrerId: referrer.id, rewardPoints: cfg.referralRewardPoints, welcomePoints: cfg.referralWelcomePoints };
}

export function redeemPromoCode(userId: number, rawCode: string) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ok: false as const, error: 'Promo code is required.' };

  return runInTx(() => {
    const promo = db.prepare('SELECT * FROM promo_codes WHERE code = ?').get(code) as Record<string, unknown> | undefined;
    if (!promo || !promo.active) return { ok: false as const, error: 'Invalid or inactive promo code.' };
    const now = Math.floor(Date.now() / 1000);
    if (promo.expires_at && Number(promo.expires_at) < now) {
      return { ok: false as const, error: 'This promo code has expired.' };
    }
    if (Number(promo.used_count) >= Number(promo.max_uses)) {
      return { ok: false as const, error: 'This promo code has reached its redemption limit.' };
    }
    const already = db
      .prepare('SELECT id FROM promo_redemptions WHERE promo_id = ? AND user_id = ?')
      .get(Number(promo.id), userId);
    if (already) return { ok: false as const, error: 'You have already redeemed this promo code.' };

    db.prepare('INSERT INTO promo_redemptions (promo_id, user_id) VALUES (?, ?)').run(Number(promo.id), userId);
    db.prepare('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?').run(Number(promo.id));

    const rewardType = String(promo.reward_type);
    const rewardValue = Number(promo.reward_value);
    let wallet: WalletRecord;

    if (rewardType === 'wallet') {
      db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(userId);
      db.prepare(
        `UPDATE wallets SET balance_cents = balance_cents + ?, total_deposited_cents = total_deposited_cents + ?, updated_at = unixepoch() WHERE user_id = ?`
      ).run(rewardValue, rewardValue, userId);
      wallet = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as Record<string, unknown>);
      db.prepare(
        `INSERT INTO transactions (user_id, type, amount_cents, balance_after_cents, reference_id, note)
         VALUES (?, 'promo', ?, ?, ?, ?)`
      ).run(userId, rewardValue, wallet.balanceCents, `promo:${code}`, `Gift code ${code}`);
    } else {
      db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(userId);
      db.prepare(
        `UPDATE wallets SET points_balance = points_balance + ?, total_points_earned = total_points_earned + ?, updated_at = unixepoch() WHERE user_id = ?`
      ).run(rewardValue, rewardValue, userId);
      wallet = mapWallet(db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(userId) as Record<string, unknown>);
      db.prepare(
        `INSERT INTO point_transactions (user_id, type, amount_points, balance_after_points, reference_id, note)
         VALUES (?, 'promo', ?, ?, ?, ?)`
      ).run(userId, rewardValue, wallet.pointsBalance, `promo:${code}`, `Gift code ${code}`);
    }

    addNotification({
      userId,
      titleEn: `Gift Code ${code} Redeemed`,
      titleFa: `کد هدیه ${code} اعمال شد`,
      bodyEn:
        rewardType === 'wallet'
          ? `Added $${(rewardValue / 100).toFixed(2)} to your wallet.`
          : `Added +${rewardValue} referral points to your account.`,
      bodyFa:
        rewardType === 'wallet'
          ? `مبلغ $${(rewardValue / 100).toFixed(2)} به کیف پول شما اضافه شد.`
          : `+${rewardValue} امتیاز به حساب شما اضافه شد.`,
      kind: 'success',
    });

    return { ok: true as const, code, rewardType, rewardValue, wallet };
  });
}

export function getFeaturedPromoForUser(userId: number) {
  const now = Math.floor(Date.now() / 1000);
  const row = db
    .prepare(
      `SELECT p.* FROM promo_codes p
       WHERE p.active = 1 AND p.featured = 1
         AND p.used_count < p.max_uses
         AND (p.expires_at IS NULL OR p.expires_at > ?)
         AND NOT EXISTS (SELECT 1 FROM promo_redemptions r WHERE r.promo_id = p.id AND r.user_id = ?)
       ORDER BY p.id DESC LIMIT 1`
    )
    .get(now, userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    code: String(row.code),
    titleEn: String(row.title_en),
    titleFa: String(row.title_fa),
    rewardType: String(row.reward_type) as 'wallet' | 'points',
    rewardValue: Number(row.reward_value),
  };
}

export function getPlatformStats() {
  const walletAgg = db
    .prepare(
      `SELECT COUNT(*) AS user_count,
              COALESCE(SUM(balance_cents), 0) AS total_user_balances,
              COALESCE(SUM(total_deposited_cents), 0) AS total_deposited,
              COALESCE(SUM(points_balance), 0) AS total_points_balance
       FROM wallets`
    )
    .get() as Record<string, number>;

  const orderAgg = db
    .prepare(
      `SELECT COUNT(*) AS total_orders,
              SUM(CASE WHEN refunded = 0 THEN 1 ELSE 0 END) AS active_orders,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN retail_cents ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN wholesale_cents ELSE 0 END), 0) AS wholesale,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN commission_cents ELSE 0 END), 0) AS commission
       FROM orders`
    )
    .get() as Record<string, number>;

  const smmAgg = db
    .prepare(
      `SELECT COUNT(*) AS total_smm,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN retail_cents ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN wholesale_cents ELSE 0 END), 0) AS wholesale,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN commission_cents ELSE 0 END), 0) AS commission
       FROM smm_orders`
    )
    .get() as Record<string, number>;

  const digAgg = db
    .prepare(
      `SELECT COUNT(*) AS total_dig,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN retail_cents ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN wholesale_cents ELSE 0 END), 0) AS wholesale,
              COALESCE(SUM(CASE WHEN refunded = 0 THEN commission_cents ELSE 0 END), 0) AS commission
       FROM digital_orders`
    )
    .get() as Record<string, number>;

  const depAgg = db
    .prepare("SELECT COUNT(*) AS pending_deposits FROM deposit_requests WHERE status IN ('pending', 'review')")
    .get() as { pending_deposits: number };

  const refAgg = db.prepare('SELECT COUNT(*) AS total_referrals FROM referrals').get() as { total_referrals: number };

  return {
    userCount: Number(walletAgg?.user_count || 0),
    totalUserBalancesCents: Number(walletAgg?.total_user_balances || 0),
    totalDepositedCents: Number(walletAgg?.total_deposited || 0),
    totalPointsBalance: Number(walletAgg?.total_points_balance || 0),
    totalReferrals: Number(refAgg?.total_referrals || 0),
    pendingDeposits: Number(depAgg?.pending_deposits || 0),
    totalOrders: Number(orderAgg?.total_orders || 0) + Number(smmAgg?.total_smm || 0) + Number(digAgg?.total_dig || 0),
    vnOrders: Number(orderAgg?.total_orders || 0),
    smmOrders: Number(smmAgg?.total_smm || 0),
    digitalOrders: Number(digAgg?.total_dig || 0),
    totalRevenueCents: Number(orderAgg?.revenue || 0) + Number(smmAgg?.revenue || 0) + Number(digAgg?.revenue || 0),
    totalWholesaleCents: Number(orderAgg?.wholesale || 0) + Number(smmAgg?.wholesale || 0) + Number(digAgg?.wholesale || 0),
    totalCommissionCents: Number(orderAgg?.commission || 0) + Number(smmAgg?.commission || 0) + Number(digAgg?.commission || 0),
  };
}

