/**
 * Referral program and points ledger.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { api, db } from 'sdk';
import { eq, and, desc, sql } from 'sdk/db';
import { settings, wallets, referrals, pointTransactions } from '../../schema.js';
import { DEFAULT_REFERRAL_REWARD_POINTS, DEFAULT_REFERRAL_WELCOME_POINTS, DEFAULT_POINTS_PER_USD } from './money.js';
import { getSetting, setSetting, deleteSetting } from './settings.js';
import { checkAccess } from './access.js';
import { ensureWallet, getWallet } from './wallet.js';

// ==========================================
// Referral & Points Economy
// ==========================================

export async function getBotUsername() {
  const cached = await getSetting('bot_username');
  if (cached) return cached;
  try {
    const me = await api.getMe();
    if (me && me.username) {
      await setSetting('bot_username', String(me.username));
      return String(me.username);
    }
  } catch (err) {
    console.warn('getBotUsername fallback:', err.message);
  }
  return '';
}

export async function buildReferralLink(userId) {
  const username = await getBotUsername();
  if (!username) return '';
  return `https://t.me/${username}?start=ref_${Number(userId)}`;
}

export async function getReferralRewardPoints() {
  const raw = await getSetting('referral_reward_points');
  if (raw === null || raw === '') return DEFAULT_REFERRAL_REWARD_POINTS;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_REFERRAL_REWARD_POINTS;
}

export async function setReferralRewardPoints(points) {
  await setSetting('referral_reward_points', String(Math.max(0, Math.round(Number(points)))));
}

export async function getReferralWelcomePoints() {
  const raw = await getSetting('referral_welcome_points');
  if (raw === null || raw === '') return DEFAULT_REFERRAL_WELCOME_POINTS;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_REFERRAL_WELCOME_POINTS;
}

export async function setReferralWelcomePoints(points) {
  await setSetting('referral_welcome_points', String(Math.max(0, Math.round(Number(points)))));
}

export async function getPointsPerUsd() {
  const raw = await getSetting('points_per_usd');
  if (raw === null || raw === '') return DEFAULT_POINTS_PER_USD;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_POINTS_PER_USD;
}

export async function setPointsPerUsd(rate) {
  await setSetting('points_per_usd', String(Math.max(1, Math.round(Number(rate)))));
}

export async function getServicePointsOverride(serviceCode) {
  const code = String(serviceCode || '').trim().toLowerCase();
  if (!code) return null;
  const raw = await getSetting(`service_points:${code}`);
  if (raw === null || raw === '') return null;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function setServicePointsOverride(serviceCode, points) {
  const code = String(serviceCode || '').trim().toLowerCase();
  if (!code) throw new Error('Invalid service code.');
  const pts = Math.round(Number(points));
  if (!Number.isFinite(pts) || pts <= 0) throw new Error('Points must be a positive integer.');
  await setSetting(`service_points:${code}`, String(pts));
  return { code, points: pts };
}

export async function clearServicePointsOverride(serviceCode) {
  const code = String(serviceCode || '').trim().toLowerCase();
  if (!code) return;
  await deleteSetting(`service_points:${code}`);
}

export async function listServicePointsOverrides() {
  // Primary-key range scan over the `service_points:` prefix only (settings also holds per-user rows).
  const all = await db.all(
    sql`SELECT key, value FROM settings WHERE key >= 'service_points:' AND key < 'service_points;'`
  );
  const overrides = {};
  for (const row of all) {
    if (row.key && row.key.startsWith('service_points:')) {
      const code = row.key.slice('service_points:'.length);
      const pts = Math.round(Number(row.value));
      if (code && Number.isFinite(pts) && pts > 0) {
        overrides[code] = pts;
      }
    }
  }
  return overrides;
}

export async function calculateRequiredPoints(serviceCode, retailCents) {
  const override = await getServicePointsOverride(serviceCode);
  if (override !== null) return override;
  const rate = await getPointsPerUsd();
  const usd = Math.max(0, Number(retailCents || 0)) / 100;
  return Math.max(1, Math.ceil(usd * rate));
}

export function computeRequiredPointsSync(serviceCode, retailCents, pointsPerUsd, overridesMap = {}) {
  const code = String(serviceCode || '').trim().toLowerCase();
  if (code && overridesMap && overridesMap[code] > 0) {
    return overridesMap[code];
  }
  const usd = Math.max(0, Number(retailCents || 0)) / 100;
  return Math.max(1, Math.ceil(usd * (pointsPerUsd || DEFAULT_POINTS_PER_USD)));
}

export async function creditPoints({
  userId,
  amountPoints,
  type = 'referral_reward',
  referenceId = null,
  note = null,
}) {
  const uid = Number(userId);
  const pts = Math.round(Number(amountPoints));
  if (!Number.isFinite(pts) || pts <= 0) {
    throw new Error('Points credit must be positive.');
  }

  await ensureWallet(uid);
  const isEarned = type === 'referral_reward' || type === 'referral_welcome' || type === 'admin_credit';

  const upd = await db.run(
    sql`UPDATE wallets
        SET points_balance = points_balance + ${pts},
            total_points_earned = total_points_earned + ${isEarned ? pts : 0},
            updated_at = unixepoch()
        WHERE user_id = ${uid}
        RETURNING points_balance`
  );

  const updated = await db.select().from(wallets).where(eq(wallets.userId, uid)).get();
  const returned = upd && Array.isArray(upd.rows) && upd.rows[0] ? Number(upd.rows[0].points_balance) : NaN;
  const balanceAfterPoints = Number.isFinite(returned) ? returned : updated ? Number(updated.pointsBalance || 0) : pts;

  await db
    .insert(pointTransactions)
    .values({
      userId: uid,
      type,
      amountPoints: pts,
      balanceAfterPoints,
      referenceId: referenceId ? String(referenceId) : null,
      note: note ? String(note) : null,
    })
    .run();

  return updated;
}

export async function debitPointsAtomic({
  userId,
  amountPoints,
  type = 'purchase',
  referenceId = null,
  note = null,
}) {
  const uid = Number(userId);
  const pts = Math.round(Number(amountPoints));
  if (!Number.isFinite(pts) || pts <= 0) {
    throw new Error('Points debit must be positive.');
  }

  await ensureWallet(uid);
  const isSpend = type === 'purchase';

  const result = await db.run(
    sql`UPDATE wallets
        SET points_balance = points_balance - ${pts},
            total_points_spent = total_points_spent + ${isSpend ? pts : 0},
            updated_at = unixepoch()
        WHERE user_id = ${uid} AND points_balance >= ${pts}
        RETURNING points_balance`
  );

  const current = await db.select().from(wallets).where(eq(wallets.userId, uid)).get();
  const affected = result ? (Array.isArray(result.rows) && result.rows.length) || result.rowsAffected || 0 : 0;
  if (!affected) {
    return { ok: false, wallet: current };
  }
  const returned = Array.isArray(result.rows) && result.rows[0] ? Number(result.rows[0].points_balance) : NaN;

  await db
    .insert(pointTransactions)
    .values({
      userId: uid,
      type,
      amountPoints: -pts,
      balanceAfterPoints: Number.isFinite(returned) ? returned : current ? Number(current.pointsBalance || 0) : 0,
      referenceId: referenceId ? String(referenceId) : null,
      note: note ? String(note) : null,
    })
    .run();

  return { ok: true, wallet: current };
}

export async function getRecentPointTransactions(userId, limit = 10) {
  return await db
    .select()
    .from(pointTransactions)
    .where(eq(pointTransactions.userId, Number(userId)))
    .orderBy(desc(pointTransactions.id))
    .limit(limit)
    .all();
}

/**
 * Attributes a brand-new user to a referrer and credits points atomically.
 * Guards against self-referrals, blocked referrers, existing users, and duplicate claims.
 */
export async function processReferralJoin({ referredUserId, referrerUserId }) {
  const referred = Number(referredUserId);
  const referrer = Number(referrerUserId);

  if (!Number.isFinite(referred) || !Number.isFinite(referrer) || referred <= 0 || referrer <= 0) {
    return { awarded: false, reason: 'invalid_ids' };
  }
  if (referred === referrer) {
    return { awarded: false, reason: 'self_referral' };
  }

  // Referrer must not be blocked
  const refAccess = await checkAccess(referrer);
  if (!refAccess.authorized) {
    return { awarded: false, reason: 'referrer_restricted' };
  }

  // Ensure the referred user is genuinely new (no existing referral, wallet, or saved language)
  const [existingRef, existingWallet, existingLang] = await Promise.all([
    db.select().from(referrals).where(eq(referrals.referredUserId, referred)).get(),
    db.select().from(wallets).where(eq(wallets.userId, referred)).get(),
    getSetting(`user_lang:${referred}`),
  ]);

  if (existingRef || existingWallet || existingLang) {
    return { awarded: false, reason: 'already_registered' };
  }

  const [rewardPoints, welcomePoints] = await Promise.all([
    getReferralRewardPoints(),
    getReferralWelcomePoints(),
  ]);

  // Atomic insert guarded by primary key on referred_user_id
  const inserted = await db
    .insert(referrals)
    .values({
      referredUserId: referred,
      referrerUserId: referrer,
      pointsAwarded: rewardPoints,
      welcomeBonusPoints: welcomePoints,
    })
    .onConflictDoNothing({ target: referrals.referredUserId })
    .returning()
    .run();

  if (!inserted || inserted.length === 0) {
    return { awarded: false, reason: 'duplicate' };
  }

  let referrerWallet = null;
  if (rewardPoints > 0) {
    referrerWallet = await creditPoints({
      userId: referrer,
      amountPoints: rewardPoints,
      type: 'referral_reward',
      referenceId: `ref:${referred}`,
      note: `Referral reward (user ${referred})`,
    });
  }

  let referredWallet = null;
  if (welcomePoints > 0) {
    referredWallet = await creditPoints({
      userId: referred,
      amountPoints: welcomePoints,
      type: 'referral_welcome',
      referenceId: `ref_by:${referrer}`,
      note: 'Referral welcome bonus',
    });
  }

  return {
    awarded: true,
    pointsAwarded: rewardPoints,
    welcomeBonusPoints: welcomePoints,
    referrerBalance: referrerWallet ? Number(referrerWallet.pointsBalance || 0) : null,
    referredBalance: referredWallet ? Number(referredWallet.pointsBalance || 0) : null,
  };
}

export async function getReferralSummary(userId) {
  const uid = Number(userId);
  const [wallet, agg, rewardPoints, welcomePoints, pointsPerUsd, inviteLink, recentPointTx, overrides] =
    await Promise.all([
      getWallet(uid),
      db.get(
        sql`SELECT COUNT(*) AS ref_count,
                   COALESCE(SUM(points_awarded), 0) AS total_ref_points
            FROM referrals
            WHERE referrer_user_id = ${uid}`
      ),
      getReferralRewardPoints(),
      getReferralWelcomePoints(),
      getPointsPerUsd(),
      buildReferralLink(uid),
      getRecentPointTransactions(uid, 12),
      listServicePointsOverrides(),
    ]);

  return {
    inviteLink,
    referralCount: Number(agg?.ref_count || 0),
    totalEarnedFromReferrals: Number(agg?.total_ref_points || 0),
    pointsBalance: Number(wallet?.pointsBalance || 0),
    totalPointsEarned: Number(wallet?.totalPointsEarned || 0),
    totalPointsSpent: Number(wallet?.totalPointsSpent || 0),
    rewardPoints,
    welcomePoints,
    pointsPerUsd,
    servicePointsOverrides: overrides,
    pointTransactions: recentPointTx,
  };
}
