import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthUser, requireAuth } from '../lib/auth.js';
import {
  getAllConfig,
  calculateRequiredPoints,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  ensureWallet,
  addNotification,
} from '../lib/store.js';
import {
  SMM_PLATFORMS,
  applySmmMarkup,
  calculateSmmOrderPricing,
  createProSmmClient,
  syncSmmCatalog,
  getSmmServiceById,
  listSmmCategories,
  querySmmServices,
} from '../lib/prosmm.js';

type Env = { Variables: { user: AuthUser } };
export const smmRoutes = new Hono<Env>();

smmRoutes.get('/catalog', requireAuth, async (c) => {
  const platform = String(c.req.query('platform') || 'all').toLowerCase();
  const categoryEn = String(c.req.query('categoryEn') || '').trim() || undefined;
  const query = String(c.req.query('query') || '').trim();
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const pageSize = Math.max(1, Math.min(40, Number(c.req.query('pageSize')) || 18));
  const lang = String(c.req.query('lang') || 'fa').toLowerCase();

  await syncSmmCatalog({ force: false }).catch(() => null);
  const cfg = getAllConfig();
  const res = querySmmServices({ platform, categoryEn, query, page, pageSize });
  const categories = listSmmCategories(platform === 'all' ? undefined : platform, lang);

  return c.json({
    platforms: SMM_PLATFORMS,
    categories: categories.slice(0, 100),
    items: res.items.map((svc) => {
      const retailRatePer1000 = applySmmMarkup(svc.rateUsd, cfg.smmMarkupPercent);
      return {
        ...svc,
        retailRatePer1000,
        pointsPer1000: Math.max(1, Math.ceil(retailRatePer1000 * cfg.pointsPerUsd)),
      };
    }),
    total: res.total,
    page: res.page,
    totalPages: res.totalPages,
    markupPercent: cfg.smmMarkupPercent,
    configured: Boolean(cfg.prosmmApiKey),
  });
});

smmRoutes.post('/buy', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const serviceId = Number(body.serviceId);
  const link = String(body.link || '').trim();
  const quantity = Math.round(Number(body.quantity));
  const paymentMethod = body.paymentMethod === 'points' ? 'points' : 'wallet';

  if (!Number.isFinite(serviceId) || serviceId <= 0 || link.length < 3 || !Number.isFinite(quantity) || quantity <= 0) {
    return c.json({ error: 'Valid serviceId, link, and quantity are required.' }, 400);
  }

  const cfg = getAllConfig();
  if (!cfg.prosmmApiKey) {
    return c.json({ error: 'ProSMM gateway is not configured yet. Configure it in Admin -> Settings.' }, 400);
  }

  const svc = getSmmServiceById(serviceId);
  if (!svc) return c.json({ error: 'Service not found.' }, 404);
  if (quantity < svc.minQty || quantity > svc.maxQty) {
    return c.json({ error: `Quantity must be between ${svc.minQty} and ${svc.maxQty}.` }, 400);
  }

  const pricing = calculateSmmOrderPricing(svc.rateUsd, quantity, cfg.smmMarkupPercent);
  let requiredPoints = 0;
  let updatedWallet;

  if (paymentMethod === 'points') {
    requiredPoints = calculateRequiredPoints(pricing.retailCents);
    const debit = debitPointsAtomic({ userId: user.id, amountPoints: requiredPoints, type: 'purchase', note: `SMM #${svc.serviceId} x${quantity}` });
    if (!debit.ok) return c.json({ error: 'Insufficient referral points.', code: 'INSUFFICIENT_POINTS' }, 400);
    updatedWallet = debit.wallet;
  } else {
    const debit = debitWalletAtomic({ userId: user.id, amountCents: pricing.retailCents, type: 'purchase', note: `SMM #${svc.serviceId} x${quantity}` });
    if (!debit.ok) return c.json({ error: 'Insufficient wallet balance.', code: 'INSUFFICIENT_BALANCE' }, 400);
    updatedWallet = debit.wallet;
  }

  const refund = (reason: string) => {
    if (paymentMethod === 'points') {
      creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `SMM Auto-refund (${reason})` });
    } else {
      creditWallet({ userId: user.id, amountCents: pricing.retailCents, type: 'refund', note: `SMM Auto-refund (${reason})` });
    }
  };

  try {
    const res = await createProSmmClient(cfg.prosmmApiKey).addOrder({ service: svc.serviceId, link, quantity });
    if (!res.ok) {
      refund('provider_error');
      return c.json({ error: res.error || 'Provider rejected order. Refunded automatically.' }, 400);
    }

    db.prepare(
      `INSERT OR IGNORE INTO smm_orders
       (provider_order_id, service_id, service_name_en, service_name_fa, category_en, category_fa, link, quantity, user_id, status, wholesale_cents, retail_cents, commission_cents, payment_method, points_spent, refill_allowed, cancel_allowed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      res.orderId,
      svc.serviceId,
      svc.nameEn,
      svc.nameFa,
      svc.categoryEn,
      svc.categoryFa,
      link,
      quantity,
      user.id,
      pricing.wholesaleCents,
      paymentMethod === 'points' ? 0 : pricing.retailCents,
      paymentMethod === 'points' ? 0 : pricing.commissionCents,
      paymentMethod,
      paymentMethod === 'points' ? requiredPoints : 0,
      svc.refill ? 1 : 0,
      svc.cancel ? 1 : 0
    );

    return c.json({
      providerOrderId: res.orderId,
      serviceId: svc.serviceId,
      serviceNameEn: svc.nameEn,
      serviceNameFa: svc.nameFa,
      categoryEn: svc.categoryEn,
      categoryFa: svc.categoryFa,
      link,
      quantity,
      status: 'Pending',
      paymentMethod,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      refillAllowed: svc.refill,
      cancelAllowed: svc.cancel,
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    });
  } catch {
    refund('network_error');
    return c.json({ error: 'Network error placing order. Refunded automatically.' }, 502);
  }
});

smmRoutes.post('/status', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const providerOrderId = String(body.providerOrderId || '').trim();
  const order = db.prepare('SELECT * FROM smm_orders WHERE provider_order_id = ?').get(providerOrderId) as Record<string, unknown> | undefined;
  if (!order || (Number(order.user_id) !== user.id && user.role === 'user')) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const cfg = getAllConfig();
  if (!cfg.prosmmApiKey) return c.json({ error: 'ProSMM not configured.' }, 400);
  const res = await createProSmmClient(cfg.prosmmApiKey).getOrderStatus(providerOrderId);
  if (!res.ok) return c.json({ error: res.error }, 400);

  db.prepare('UPDATE smm_orders SET status = ?, start_count = ?, remains = ? WHERE provider_order_id = ?').run(
    res.status,
    res.startCount,
    res.remains,
    providerOrderId
  );

  let refundedCents = 0;
  let refundedPoints = 0;
  if (/^cancel/i.test(res.status)) {
    const marked = db.prepare('UPDATE smm_orders SET refunded = 1 WHERE provider_order_id = ? AND refunded = 0').run(providerOrderId);
    if (marked.changes) {
      if (order.payment_method === 'points' && Number(order.points_spent) > 0) {
        creditPoints({ userId: Number(order.user_id), amountPoints: Number(order.points_spent), type: 'refund', referenceId: `smm:${providerOrderId}`, note: `Cancelled SMM #${providerOrderId}` });
        refundedPoints = Number(order.points_spent);
      } else if (Number(order.retail_cents) > 0) {
        creditWallet({ userId: Number(order.user_id), amountCents: Number(order.retail_cents), type: 'refund', referenceId: `smm:${providerOrderId}`, note: `Cancelled SMM #${providerOrderId}` });
        refundedCents = Number(order.retail_cents);
      }
      addNotification({
        userId: Number(order.user_id),
        titleEn: `Order #${providerOrderId} Refunded`,
        titleFa: `سفارش #${providerOrderId} بازپرداخت شد`,
        bodyEn: 'Your cancelled Social Media order has been refunded automatically.',
        bodyFa: 'مبلغ یا امتیاز سفارش لغوشده شبکه‌های اجتماعی به حساب شما بازگشت.',
        kind: 'info',
      });
    }
  }
  const wallet = ensureWallet(user.id);
  return c.json({ providerOrderId, status: res.status, startCount: res.startCount, remains: res.remains, refundedCents, refundedPoints, balanceCents: wallet.balanceCents, pointsBalance: wallet.pointsBalance });
});

smmRoutes.post('/manage', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const providerOrderId = String(body.providerOrderId || '').trim();
  const action = String(body.action || '').toLowerCase();
  const order = db.prepare('SELECT * FROM smm_orders WHERE provider_order_id = ?').get(providerOrderId) as Record<string, unknown> | undefined;
  if (!order || (Number(order.user_id) !== user.id && user.role === 'user')) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const cfg = getAllConfig();
  if (!cfg.prosmmApiKey) return c.json({ error: 'ProSMM not configured.' }, 400);
  const client = createProSmmClient(cfg.prosmmApiKey);

  if (action === 'refill') {
    const res = await client.createRefill(providerOrderId);
    if (!res.ok) return c.json({ error: res.error }, 400);
    return c.json({ ok: true, refillId: res.refillId });
  }
  if (action === 'cancel') {
    const res = await client.cancelOrder(providerOrderId);
    if (!res.ok) return c.json({ error: res.error }, 400);
    return c.json({ ok: true });
  }
  return c.json({ error: 'Unsupported action.' }, 400);
});

