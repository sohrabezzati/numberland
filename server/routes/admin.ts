import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthUser, requireAdmin } from '../lib/auth.js';
import {
  getAllConfig,
  setSetting,
  getPlatformStats,
  creditWallet,
  debitWalletAtomic,
  creditPoints,
  debitPointsAtomic,
  addNotification,
  usdToCents,
} from '../lib/store.js';
import { createSecondNumberClient } from '../lib/secondnumber.js';
import { createProSmmClient, syncSmmCatalog } from '../lib/prosmm.js';
import { createProdSellerClient } from '../lib/prodseller.js';

type Env = { Variables: { user: AuthUser } };
export const adminRoutes = new Hono<Env>();

adminRoutes.use('*', requireAdmin);

adminRoutes.get('/overview', async (c) => {
  const stats = getPlatformStats();
  const cfg = getAllConfig();

  const [vnBal, smmBal, psInfo] = await Promise.all([
    cfg.providerApiKey
      ? createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl)
          .getBalance()
          .then((r) => (r.ok ? r.balance : null))
          .catch(() => null)
      : Promise.resolve(null),
    cfg.prosmmApiKey
      ? createProSmmClient(cfg.prosmmApiKey)
          .getBalance()
          .then((r) => (r.ok && Number.isFinite(Number(r.balance)) ? Number(r.balance) : null))
          .catch(() => null)
      : Promise.resolve(null),
    cfg.prodsellerApiKey
      ? createProdSellerClient(cfg.prodsellerApiKey)
          .getBalance()
          .then((r) => (r.ok ? { balance: r.balance, membership: r.membership } : null))
          .catch(() => null)
      : Promise.resolve(null),
  ]);

  const smmCatalogCount = (db.prepare('SELECT COUNT(*) AS c FROM smm_services WHERE active = 1').get() as { c: number })?.c || 0;

  return c.json({
    stats,
    gatewayBalance: vnBal,
    proSmmBalance: smmBal,
    prodSellerBalance: psInfo ? psInfo.balance : null,
    prodSellerMembership: psInfo ? psInfo.membership : null,
    smmCatalogCount,
    markups: { vn: cfg.markupPercent, smm: cfg.smmMarkupPercent, digital: cfg.digitalMarkupPercent },
    afnPerUsd: cfg.afnPerUsd,
  });
});

adminRoutes.get('/deposits', (c) => {
  const status = String(c.req.query('status') || 'pending_all');
  const rows =
    status === 'all'
      ? (db
          .prepare(
            `SELECT d.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
             FROM deposit_requests d JOIN users u ON u.id = d.user_id
             ORDER BY d.id DESC LIMIT 60`
          )
          .all() as Record<string, unknown>[])
      : (db
          .prepare(
            `SELECT d.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
             FROM deposit_requests d JOIN users u ON u.id = d.user_id
             WHERE d.status IN ('pending', 'review')
             ORDER BY d.id DESC LIMIT 60`
          )
          .all() as Record<string, unknown>[]);

  return c.json({
    deposits: rows.map((r) => ({
      id: Number(r.id),
      userId: Number(r.user_id),
      userName: String(r.user_name || ''),
      userContact: String(r.user_email || r.user_phone || ''),
      amountCents: Number(r.amount_cents),
      method: String(r.method),
      txId: r.tx_id ? String(r.tx_id) : null,
      proofText: r.proof_text ? String(r.proof_text) : null,
      status: String(r.status),
      createdAt: Number(r.created_at || 0),
    })),
  });
});

adminRoutes.post('/deposits/:id/resolve', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  const action = body.action === 'approve' ? 'approved' : 'rejected';

  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!dep) return c.json({ error: 'Deposit not found.' }, 404);

  const upd = db.prepare("UPDATE deposit_requests SET status = ? WHERE id = ? AND status IN ('pending', 'review')").run(action, id);
  if (!upd.changes) return c.json({ error: `Deposit already ${dep.status}.` }, 400);

  if (action === 'approved') {
    creditWallet({
      userId: Number(dep.user_id),
      amountCents: Number(dep.amount_cents),
      type: 'deposit',
      referenceId: `dep:${id}`,
      note: `Approved Deposit #${id} (${dep.method})`,
    });
    addNotification({
      userId: Number(dep.user_id),
      titleEn: `Deposit #${id} Approved`,
      titleFa: `واریز #${id} تایید شد`,
      bodyEn: `+$${(Number(dep.amount_cents) / 100).toFixed(2)} credited to your wallet.`,
      bodyFa: `مبلغ $${(Number(dep.amount_cents) / 100).toFixed(2)} به کیف پول شما اضافه شد.`,
      kind: 'success',
    });
  } else {
    addNotification({
      userId: Number(dep.user_id),
      titleEn: `Deposit #${id} Rejected`,
      titleFa: `واریز #${id} رد شد`,
      bodyEn: 'Your deposit request could not be verified. Contact support if needed.',
      bodyFa: 'درخواست واریز شما تایید نشد. در صورت نیاز با پشتیبانی تماس بگیرید.',
      kind: 'warning',
    });
  }

  return c.json({ ok: true, status: action });
});

adminRoutes.get('/orders', (c) => {
  const vnRows = db
    .prepare(
      `SELECT o.*, u.name AS user_name, u.email AS user_email
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC LIMIT 40`
    )
    .all() as Record<string, unknown>[];

  const smmRows = db
    .prepare(
      `SELECT s.*, u.name AS user_name, u.email AS user_email
       FROM smm_orders s JOIN users u ON u.id = s.user_id
       ORDER BY s.id DESC LIMIT 40`
    )
    .all() as Record<string, unknown>[];

  const digitalRows = db
    .prepare(
      `SELECT d.*, u.name AS user_name, u.email AS user_email
       FROM digital_orders d JOIN users u ON u.id = d.user_id
       ORDER BY d.id DESC LIMIT 40`
    )
    .all() as Record<string, unknown>[];

  return c.json({
    numbers: vnRows.map((o) => ({
      id: Number(o.id),
      activationId: String(o.activation_id),
      phoneNumber: String(o.phone_number),
      serviceCode: String(o.service_code),
      countryId: String(o.country_id),
      userName: String(o.user_name),
      userEmail: String(o.user_email || ''),
      status: String(o.status),
      smsCode: o.sms_code ? String(o.sms_code) : null,
      retailCents: Number(o.retail_cents || 0),
      commissionCents: Number(o.commission_cents || 0),
      paymentMethod: String(o.payment_method),
      pointsSpent: Number(o.points_spent || 0),
      createdAt: Number(o.created_at || 0),
    })),
    smm: smmRows.map((s) => ({
      id: Number(s.id),
      providerOrderId: String(s.provider_order_id),
      serviceId: Number(s.service_id),
      serviceNameEn: String(s.service_name_en),
      serviceNameFa: s.service_name_fa ? String(s.service_name_fa) : String(s.service_name_en),
      link: String(s.link),
      quantity: Number(s.quantity),
      userName: String(s.user_name),
      userEmail: String(s.user_email || ''),
      status: String(s.status),
      retailCents: Number(s.retail_cents || 0),
      commissionCents: Number(s.commission_cents || 0),
      paymentMethod: String(s.payment_method),
      pointsSpent: Number(s.points_spent || 0),
      createdAt: Number(s.created_at || 0),
    })),
    digital: digitalRows.map((d) => ({
      id: Number(d.id),
      providerOrderId: String(d.provider_order_id),
      productName: String(d.product_name),
      quantity: Number(d.quantity || 1),
      userName: String(d.user_name),
      userEmail: String(d.user_email || ''),
      status: String(d.status),
      retailCents: Number(d.retail_cents || 0),
      commissionCents: Number(d.commission_cents || 0),
      paymentMethod: String(d.payment_method),
      pointsSpent: Number(d.points_spent || 0),
      createdAt: Number(d.created_at || 0),
    })),
  });
});

adminRoutes.get('/users', (c) => {
  const q = String(c.req.query('q') || '').trim();
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const pageSize = Math.max(1, Math.min(30, Number(c.req.query('pageSize')) || 15));

  const where = q ? 'WHERE u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR CAST(u.id AS TEXT) = ?' : '';
  const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`, q] : [];

  const total = Number((db.prepare(`SELECT COUNT(*) AS c FROM users u ${where}`).get(...params) as { c: number })?.c || 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.created_at,
              COALESCE(w.balance_cents, 0) AS balance_cents,
              COALESCE(w.total_deposited_cents, 0) AS total_deposited_cents,
              COALESCE(w.total_spent_cents, 0) AS total_spent_cents,
              COALESCE(w.points_balance, 0) AS points_balance,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) +
              (SELECT COUNT(*) FROM smm_orders s WHERE s.user_id = u.id) AS order_count,
              (SELECT COUNT(*) FROM referrals r WHERE r.referrer_user_id = u.id) AS referral_count
       FROM users u
       LEFT JOIN wallets w ON w.user_id = u.id
       ${where}
       ORDER BY u.id DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, safePage * pageSize) as Record<string, unknown>[];

  return c.json({
    users: rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      email: r.email ? String(r.email) : null,
      phone: r.phone ? String(r.phone) : null,
      role: String(r.role),
      status: String(r.status),
      balanceCents: Number(r.balance_cents || 0),
      totalDepositedCents: Number(r.total_deposited_cents || 0),
      totalSpentCents: Number(r.total_spent_cents || 0),
      pointsBalance: Number(r.points_balance || 0),
      orderCount: Number(r.order_count || 0),
      referralCount: Number(r.referral_count || 0),
      createdAt: Number(r.created_at || 0),
    })),
    total,
    page: safePage,
    totalPages,
  });
});

adminRoutes.post('/users/:id/adjust', async (c) => {
  const targetId = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  const kind = String(body.kind || ''); // 'credit_usd' | 'debit_usd' | 'credit_points' | 'debit_points'
  const amount = Number(body.amount);
  const note = String(body.note || 'Admin adjustment').trim();

  if (!Number.isFinite(amount) || amount <= 0) return c.json({ error: 'Amount must be positive.' }, 400);

  if (kind === 'credit_usd') {
    const cents = usdToCents(amount);
    const w = creditWallet({ userId: targetId, amountCents: cents, type: 'admin_credit', note });
    addNotification({
      userId: targetId,
      titleEn: 'Wallet Credited',
      titleFa: 'شارژ کیف پول',
      bodyEn: `+$${(cents / 100).toFixed(2)} added (${note}).`,
      bodyFa: `مبلغ $${(cents / 100).toFixed(2)} به حساب شما اضافه شد (${note}).`,
      kind: 'success',
    });
    return c.json({ ok: true, wallet: w });
  }
  if (kind === 'debit_usd') {
    const res = debitWalletAtomic({ userId: targetId, amountCents: usdToCents(amount), type: 'admin_debit', note });
    if (!res.ok) return c.json({ error: 'User has insufficient USD balance.' }, 400);
    return c.json({ ok: true, wallet: res.wallet });
  }
  if (kind === 'credit_points') {
    const w = creditPoints({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_credit', note });
    return c.json({ ok: true, wallet: w });
  }
  if (kind === 'debit_points') {
    const res = debitPointsAtomic({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_debit', note });
    if (!res.ok) return c.json({ error: 'User has insufficient points.' }, 400);
    return c.json({ ok: true, wallet: res.wallet });
  }
  return c.json({ error: 'Invalid adjustment kind.' }, 400);
});

adminRoutes.post('/users/:id/status', async (c) => {
  const actor = c.get('user');
  const targetId = Number(c.req.param('id'));
  if (targetId === actor.id) return c.json({ error: 'You cannot modify your own role/status.' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const target = db.prepare('SELECT role FROM users WHERE id = ?').get(targetId) as { role?: string } | undefined;
  if (!target) return c.json({ error: 'User not found.' }, 404);
  // Only the owner may change other admins; nobody may change the owner.
  if (target.role === 'owner' || (target.role === 'admin' && actor.role !== 'owner')) {
    return c.json({ error: 'You cannot modify this account.' }, 403);
  }
  if (body.status === 'active' || body.status === 'blocked') {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(body.status, targetId);
    if (body.status === 'blocked') db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
  }
  if ((body.role === 'user' || body.role === 'admin') && actor.role === 'owner') {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(body.role, targetId);
  }
  return c.json({ ok: true });
});

adminRoutes.get('/promos', (c) => {
  const rows = db.prepare('SELECT * FROM promo_codes ORDER BY id DESC LIMIT 50').all() as Record<string, unknown>[];
  return c.json({
    promos: rows.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      titleEn: String(r.title_en),
      titleFa: String(r.title_fa),
      rewardType: String(r.reward_type),
      rewardValue: Number(r.reward_value),
      maxUses: Number(r.max_uses),
      usedCount: Number(r.used_count),
      featured: Boolean(r.featured),
      active: Boolean(r.active),
      createdAt: Number(r.created_at || 0),
    })),
  });
});

adminRoutes.post('/promos', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const titleEn = String(body.titleEn || `Gift Code ${code}`).trim();
  const titleFa = String(body.titleFa || `کد هدیه ${code}`).trim();
  const rewardType = body.rewardType === 'wallet' ? 'wallet' : 'points';
  const rewardValue = Math.round(Number(body.rewardValue || 0));
  const maxUses = Math.max(1, Math.round(Number(body.maxUses || 100)));
  const featured = body.featured ? 1 : 0;

  if (code.length < 3 || rewardValue <= 0) return c.json({ error: 'Valid code (3+ chars) and positive reward are required.' }, 400);
  try {
    const res = db
      .prepare(
        `INSERT INTO promo_codes (code, title_en, title_fa, reward_type, reward_value, max_uses, featured, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(code, titleEn, titleFa, rewardType, rewardValue, maxUses, featured);
    return c.json({ ok: true, id: Number(res.lastInsertRowid), code });
  } catch {
    return c.json({ error: 'Promo code already exists.' }, 409);
  }
});

adminRoutes.patch('/promos/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  if (body.active !== undefined) db.prepare('UPDATE promo_codes SET active = ? WHERE id = ?').run(body.active ? 1 : 0, id);
  if (body.featured !== undefined) db.prepare('UPDATE promo_codes SET featured = ? WHERE id = ?').run(body.featured ? 1 : 0, id);
  return c.json({ ok: true });
});

adminRoutes.delete('/promos/:id', (c) => {
  db.prepare('DELETE FROM promo_codes WHERE id = ?').run(Number(c.req.param('id')));
  return c.json({ ok: true });
});

adminRoutes.get('/settings', (c) => {
  const cfg = getAllConfig();
  return c.json({
    markupPercent: cfg.markupPercent,
    smmMarkupPercent: cfg.smmMarkupPercent,
    digitalMarkupPercent: cfg.digitalMarkupPercent,
    afnPerUsd: cfg.afnPerUsd,
    pointsPerUsd: cfg.pointsPerUsd,
    referralRewardPoints: cfg.referralRewardPoints,
    referralWelcomePoints: cfg.referralWelcomePoints,
    binanceUid: cfg.binanceUid,
    usdtBep20: cfg.usdtBep20,
    usdcBep20: cfg.usdcBep20,
    hasProviderApiKey: Boolean(cfg.providerApiKey),
    hasProsmmApiKey: Boolean(cfg.prosmmApiKey),
    hasProdsellerApiKey: Boolean(cfg.prodsellerApiKey),
    hasHesabpayApiKey: Boolean(cfg.hesabpayApiKey),
    hasBinanceApi: Boolean(cfg.binanceApiKey && cfg.binanceApiSecret),
  });
});

adminRoutes.post('/settings', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const map: Array<[string, string, (v: unknown) => string | null]> = [
    ['markupPercent', 'markup_percent', (v) => (Number(v) >= 0 && Number(v) <= 500 ? String(Number(v)) : null)],
    ['smmMarkupPercent', 'smm_markup_percent', (v) => (Number(v) >= 0 && Number(v) <= 500 ? String(Number(v)) : null)],
    ['digitalMarkupPercent', 'digital_markup_percent', (v) => (Number(v) >= 0 && Number(v) <= 500 ? String(Number(v)) : null)],
    ['afnPerUsd', 'afn_per_usd', (v) => (Number(v) > 0 && Number(v) <= 10000 ? String(Number(v)) : null)],
    ['pointsPerUsd', 'points_per_usd', (v) => (Number(v) >= 1 ? String(Math.round(Number(v))) : null)],
    ['referralRewardPoints', 'referral_reward_points', (v) => (Number(v) >= 0 ? String(Math.round(Number(v))) : null)],
    ['referralWelcomePoints', 'referral_welcome_points', (v) => (Number(v) >= 0 ? String(Math.round(Number(v))) : null)],
    ['binanceUid', 'pay_binance_uid', (v) => String(v ?? '').trim()],
    ['usdtBep20', 'pay_usdt_bep20', (v) => String(v ?? '').trim()],
    ['usdcBep20', 'pay_usdc_bep20', (v) => String(v ?? '').trim()],
    ['providerApiKey', 'provider_api_key', (v) => (String(v || '').trim() ? String(v).trim() : null)],
    ['prosmmApiKey', 'prosmm_api_key', (v) => (String(v || '').trim() ? String(v).trim() : null)],
    ['prodsellerApiKey', 'prodseller_api_key', (v) => (String(v || '').trim() ? String(v).trim() : null)],
    ['hesabpayApiKey', 'hesabpay_api_key', (v) => (String(v || '').trim() ? String(v).trim() : null)],
    ['binanceApiKey', 'binance_api_key', (v) => (String(v || '').trim() ? String(v).trim() : null)],
    ['binanceApiSecret', 'binance_api_secret', (v) => (String(v || '').trim() ? String(v).trim() : null)],
  ];

  for (const [field, key, parse] of map) {
    if (body[field] !== undefined) {
      const val = parse(body[field]);
      if (val !== null) setSetting(key, val);
    }
  }
  return c.json({ ok: true });
});

adminRoutes.post('/sync-smm', async (c) => {
  const res = await syncSmmCatalog({ force: true });
  if (!res.ok) return c.json({ error: res.error || 'Sync failed' }, 500);
  return c.json(res);
});

adminRoutes.post('/broadcast', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const titleEn = String(body.titleEn || '').trim();
  const titleFa = String(body.titleFa || titleEn).trim();
  const bodyEn = String(body.bodyEn || '').trim();
  const bodyFa = String(body.bodyFa || bodyEn).trim();
  if (!titleEn || !bodyEn) return c.json({ error: 'Title and message are required.' }, 400);

  const users = db.prepare("SELECT id FROM users WHERE status = 'active'").all() as { id: number }[];
  const stmt = db.prepare(
    "INSERT INTO notifications (user_id, title_en, title_fa, body_en, body_fa, kind) VALUES (?, ?, ?, ?, ?, 'info')"
  );
  for (const u of users) stmt.run(u.id, titleEn, titleFa, bodyEn, bodyFa);
  return c.json({ ok: true, sent: users.length });
});
