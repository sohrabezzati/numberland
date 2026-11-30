/**
 * Virtual-number orders and platform analytics.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, desc, sql } from 'sdk/db';
import { wallets, referrals, orders } from '../../schema.js';

// ==========================================
// Orders & Analytics
// ==========================================

export async function saveOrder({
  activationId,
  phoneNumber,
  serviceCode,
  countryId,
  userId,
  chatId,
  wholesaleCents = 0,
  retailCents = 0,
  commissionCents = 0,
  paymentMethod = 'wallet',
  pointsSpent = 0,
}) {
  await db
    .insert(orders)
    .values({
      activationId: String(activationId),
      phoneNumber: String(phoneNumber),
      serviceCode: String(serviceCode),
      countryId: String(countryId),
      userId: Number(userId),
      chatId: Number(chatId),
      status: 'WAIT_CODE',
      wholesaleCents: Math.round(Number(wholesaleCents || 0)),
      retailCents: Math.round(Number(retailCents || 0)),
      commissionCents: Math.round(Number(commissionCents || 0)),
      paymentMethod: paymentMethod === 'points' ? 'points' : 'wallet',
      pointsSpent: Math.max(0, Math.round(Number(pointsSpent || 0))),
      refunded: false,
    })
    .onConflictDoNothing({ target: orders.activationId })
    .run();
}

export async function updateOrderStatus(activationId, status, smsCode) {
  const updateFields = { status };
  if (smsCode !== undefined) {
    updateFields.smsCode = smsCode;
  }
  await db
    .update(orders)
    .set(updateFields)
    .where(eq(orders.activationId, String(activationId)))
    .run();
}

export async function markOrderRefunded(activationId) {
  const res = await db.run(
    sql`UPDATE orders
        SET refunded = 1
        WHERE activation_id = ${String(activationId)} AND (refunded = 0 OR refunded IS NULL)`
  );
  return Boolean(res && res.rowsAffected > 0);
}

export async function getOrderByActivationId(activationId) {
  return await db
    .select()
    .from(orders)
    .where(eq(orders.activationId, String(activationId)))
    .get();
}

export async function getRecentOrders(userId, limit = 10) {
  return await db
    .select()
    .from(orders)
    .where(eq(orders.userId, Number(userId)))
    .orderBy(desc(orders.id))
    .limit(limit)
    .all();
}

export async function getPlatformStats() {
  const [walletAgg, orderAgg, smmAgg, refAgg] = await Promise.all([
    db.get(
      sql`SELECT COUNT(*) AS user_count,
                 COALESCE(SUM(balance_cents), 0) AS total_user_balances,
                 COALESCE(SUM(total_deposited_cents), 0) AS total_deposited,
                 COALESCE(SUM(points_balance), 0) AS total_points_balance,
                 COALESCE(SUM(total_points_earned), 0) AS total_points_earned,
                 COALESCE(SUM(total_points_spent), 0) AS total_points_spent
          FROM wallets`
    ),
    db.get(
      sql`SELECT COUNT(*) AS total_orders,
                 SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN 1 ELSE 0 END) AS active_orders,
                 SUM(CASE WHEN payment_method = 'points' AND (refunded = 0 OR refunded IS NULL) THEN 1 ELSE 0 END) AS points_orders,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN retail_cents ELSE 0 END), 0) AS total_revenue,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN wholesale_cents ELSE 0 END), 0) AS total_wholesale,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN commission_cents ELSE 0 END), 0) AS total_commission
          FROM orders`
    ),
    db.get(
      sql`SELECT COUNT(*) AS total_smm_orders,
                 SUM(CASE WHEN payment_method = 'points' AND (refunded = 0 OR refunded IS NULL) THEN 1 ELSE 0 END) AS smm_points_orders,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN retail_cents ELSE 0 END), 0) AS smm_revenue,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN wholesale_cents ELSE 0 END), 0) AS smm_wholesale,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN commission_cents ELSE 0 END), 0) AS smm_commission
          FROM smm_orders`
    ),
    db.get(sql`SELECT COUNT(*) AS total_referrals FROM referrals`),
  ]);
  const [digitalAgg, depositAgg] = await Promise.all([
    db.get(
      sql`SELECT COUNT(*) AS total_digital_orders,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN retail_cents ELSE 0 END), 0) AS digital_revenue,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN wholesale_cents ELSE 0 END), 0) AS digital_wholesale,
                 COALESCE(SUM(CASE WHEN refunded = 0 OR refunded IS NULL THEN commission_cents ELSE 0 END), 0) AS digital_commission
          FROM digital_orders`
    ),
    db.get(sql`SELECT COUNT(*) AS pending FROM deposit_requests WHERE status IN ('pending', 'review')`),
  ]);

  return {
    userCount: Number(walletAgg?.user_count || 0),
    totalUserBalancesCents: Number(walletAgg?.total_user_balances || 0),
    totalDepositedCents: Number(walletAgg?.total_deposited || 0),
    totalPointsBalance: Number(walletAgg?.total_points_balance || 0),
    totalPointsEarned: Number(walletAgg?.total_points_earned || 0),
    totalPointsSpent: Number(walletAgg?.total_points_spent || 0),
    totalReferrals: Number(refAgg?.total_referrals || 0),
    totalOrders: Number(orderAgg?.total_orders || 0),
    activeOrders: Number(orderAgg?.active_orders || 0),
    pointsOrders: Number(orderAgg?.points_orders || 0),
    totalRevenueCents:
      Number(orderAgg?.total_revenue || 0) + Number(smmAgg?.smm_revenue || 0) + Number(digitalAgg?.digital_revenue || 0),
    totalWholesaleCents:
      Number(orderAgg?.total_wholesale || 0) + Number(smmAgg?.smm_wholesale || 0) + Number(digitalAgg?.digital_wholesale || 0),
    totalCommissionCents:
      Number(orderAgg?.total_commission || 0) + Number(smmAgg?.smm_commission || 0) + Number(digitalAgg?.digital_commission || 0),
    smmTotalOrders: Number(smmAgg?.total_smm_orders || 0),
    smmOrdersCount: Number(smmAgg?.total_smm_orders || 0),
    digitalOrdersCount: Number(digitalAgg?.total_digital_orders || 0),
    pendingDeposits: Number(depositAgg?.pending || 0),
    smmPointsOrders: Number(smmAgg?.smm_points_orders || 0),
    smmRevenueCents: Number(smmAgg?.smm_revenue || 0),
    smmCommissionCents: Number(smmAgg?.smm_commission || 0),
  };
}

export async function getAdminUsersPage({ page = 0, pageSize = 10 } = {}) {
  const safeSize = Math.max(1, Math.min(20, Number(pageSize) || 10));
  const countRow = await db.get(sql`SELECT COUNT(*) AS c FROM wallets`);
  const total = Number(countRow?.c || 0);
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1));
  const offset = safePage * safeSize;

  const rows = await db.all(
    sql`SELECT
          w.user_id,
          w.balance_cents,
          w.total_deposited_cents,
          w.total_spent_cents,
          w.points_balance,
          w.total_points_earned,
          w.total_points_spent,
          (SELECT COUNT(*) FROM orders o WHERE o.user_id = w.user_id) AS order_count,
          (SELECT COUNT(*) FROM referrals r WHERE r.referrer_user_id = w.user_id) AS referral_count,
          (SELECT role FROM allowed_users a WHERE a.tg_id = w.user_id LIMIT 1) AS access_role
        FROM wallets w
        ORDER BY (w.balance_cents + w.points_balance) DESC, w.updated_at DESC
        LIMIT ${safeSize} OFFSET ${offset}`
  );

  const users = (rows || []).map((r) => ({
    userId: Number(r.user_id),
    balanceCents: Number(r.balance_cents || 0),
    totalDepositedCents: Number(r.total_deposited_cents || 0),
    totalSpentCents: Number(r.total_spent_cents || 0),
    pointsBalance: Number(r.points_balance || 0),
    totalPointsEarned: Number(r.total_points_earned || 0),
    totalPointsSpent: Number(r.total_points_spent || 0),
    orderCount: Number(r.order_count || 0),
    referralCount: Number(r.referral_count || 0),
    role: r.access_role || 'user',
  }));

  return { users, total, page: safePage, totalPages };
}
