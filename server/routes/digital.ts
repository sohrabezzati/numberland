import crypto from 'node:crypto';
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
  addNotification,
} from '../lib/store.js';
import {
  DIGITAL_CATEGORIES,
  createProdSellerClient,
  applyDigitalMarkup,
  calculateDigitalOrderPricing,
} from '../lib/prodseller.js';

type Env = { Variables: { user: AuthUser } };
export const digitalRoutes = new Hono<Env>();

function parseJsonArr(val: unknown): string[] {
  if (!val) return [];
  try {
    const arr = JSON.parse(String(val));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

digitalRoutes.get('/catalog', requireAuth, async (c) => {
  const category = String(c.req.query('category') || 'all').toLowerCase();
  const query = String(c.req.query('query') || '').trim().toLowerCase();
  const inStockOnly = c.req.query('inStockOnly') === 'true';
  const force = c.req.query('refresh') === '1';

  const cfg = getAllConfig();
  if (!cfg.prodsellerApiKey) {
    return c.json({
      categories: DIGITAL_CATEGORIES,
      items: [],
      total: 0,
      markupPercent: cfg.digitalMarkupPercent,
      configured: false,
    });
  }

  const res = await createProdSellerClient(cfg.prodsellerApiKey).listProducts(force);
  if (!res.ok) {
    return c.json({ error: res.error || 'Could not fetch Digital Accounts catalog.' }, 502);
  }

  let items = res.products;
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (inStockOnly) {
    items = items.filter((p) => p.inStock);
  }
  if (query) {
    items = items.filter((p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query));
  }

  // Sort: in-stock first, then by popularity (sold desc)
  const sorted = [...items].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    return b.sold - a.sold;
  });

  return c.json({
    categories: DIGITAL_CATEGORIES,
    items: sorted.map((p) => {
      const retailPriceUsd = applyDigitalMarkup(p.price, cfg.digitalMarkupPercent);
      const retailCents = Math.max(1, Math.ceil(retailPriceUsd * 100));
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        category: p.category,
        deliveryType: p.deliveryType,
        sold: p.sold,
        inStock: p.inStock,
        requiresEmailActivation: p.requiresEmailActivation,
        activationPrompt: p.activationPrompt,
        retailPriceUsd,
        retailCents,
        requiredPoints: calculateRequiredPoints(retailCents),
      };
    }),
    total: sorted.length,
    markupPercent: cfg.digitalMarkupPercent,
    configured: true,
  });
});

digitalRoutes.post('/buy', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const productId = String(body.productId || '').trim();
  const quantity = Math.max(1, Math.min(20, Math.round(Number(body.quantity) || 1)));
  const paymentMethod = body.paymentMethod === 'points' ? 'points' : 'wallet';

  const rawEmails: string[] = Array.isArray(body.emails)
    ? body.emails.map((e: unknown) => String(e || '').trim()).filter(Boolean)
    : body.email
      ? [String(body.email).trim()]
      : [];

  if (!productId) return c.json({ error: 'productId is required.' }, 400);

  const cfg = getAllConfig();
  if (!cfg.prodsellerApiKey) {
    return c.json({ error: 'Digital Accounts gateway is not configured yet. Configure it in Admin -> Settings.' }, 400);
  }

  const client = createProdSellerClient(cfg.prodsellerApiKey);
  const catalog = await client.listProducts(false);
  if (!catalog.ok) return c.json({ error: catalog.error || 'Could not load product catalog.' }, 502);

  const product = catalog.products.find((p) => p.id === productId);
  if (!product) return c.json({ error: 'Product not found.' }, 404);
  if (!product.inStock) return c.json({ error: 'This product is currently out of stock.' }, 409);

  if (product.requiresEmailActivation) {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (rawEmails.length !== quantity || rawEmails.some((e) => !emailRe.test(e))) {
      return c.json(
        {
          error:
            quantity > 1
              ? `This product requires ${quantity} valid email addresses for activation.`
              : 'A valid email address is required for activation.',
        },
        400
      );
    }
  }

  const pricing = calculateDigitalOrderPricing(product.price, quantity, cfg.digitalMarkupPercent);
  let requiredPoints = 0;
  let updatedWallet;

  if (paymentMethod === 'points') {
    requiredPoints = calculateRequiredPoints(pricing.retailCents);
    const debit = debitPointsAtomic({
      userId: user.id,
      amountPoints: requiredPoints,
      type: 'purchase',
      note: `Digital: ${product.name} x${quantity}`,
    });
    if (!debit.ok) return c.json({ error: 'Insufficient referral points.', code: 'INSUFFICIENT_POINTS' }, 400);
    updatedWallet = debit.wallet;
  } else {
    const debit = debitWalletAtomic({
      userId: user.id,
      amountCents: pricing.retailCents,
      type: 'purchase',
      note: `Digital: ${product.name} x${quantity}`,
    });
    if (!debit.ok) return c.json({ error: 'Insufficient wallet balance.', code: 'INSUFFICIENT_BALANCE' }, 400);
    updatedWallet = debit.wallet;
  }

  const refund = (reason: string) => {
    if (paymentMethod === 'points') {
      creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `Digital Auto-refund (${reason})` });
    } else {
      creditWallet({ userId: user.id, amountCents: pricing.retailCents, type: 'refund', note: `Digital Auto-refund (${reason})` });
    }
  };

  try {
    const idempotencyKey = `yt_${user.id}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const orderRes = await client.createOrder({
      productId: product.id,
      quantity,
      email: quantity === 1 ? rawEmails[0] : undefined,
      emails: quantity > 1 ? rawEmails : undefined,
      idempotencyKey,
    });

    if (!orderRes.ok) {
      refund('provider_error');
      return c.json({ error: orderRes.error || 'Provider rejected order. Refunded automatically.' }, 400);
    }

    db.prepare(
      `INSERT OR IGNORE INTO digital_orders
       (provider_order_id, product_id, product_name, product_image, quantity, user_id, status, delivery_type, requires_email_activation, activation_emails, delivered_keys, activation_instructions, wholesale_cents, retail_cents, commission_cents, payment_method, points_spent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderRes.orderId,
      product.id,
      product.name,
      product.imageUrl,
      quantity,
      user.id,
      orderRes.status,
      product.deliveryType,
      product.requiresEmailActivation ? 1 : 0,
      rawEmails.length ? JSON.stringify(rawEmails) : null,
      orderRes.deliveredKeys.length ? JSON.stringify(orderRes.deliveredKeys) : null,
      orderRes.activationInstructions.length ? JSON.stringify(orderRes.activationInstructions) : null,
      pricing.wholesaleCents,
      paymentMethod === 'points' ? 0 : pricing.retailCents,
      paymentMethod === 'points' ? 0 : pricing.commissionCents,
      paymentMethod,
      paymentMethod === 'points' ? requiredPoints : 0
    );

    addNotification({
      userId: user.id,
      titleEn: orderRes.status === 'delivered' ? `Delivered: ${product.name}` : `Order Placed: ${product.name}`,
      titleFa: orderRes.status === 'delivered' ? `تحویل شد: ${product.name}` : `سفارش ثبت شد: ${product.name}`,
      bodyEn:
        orderRes.status === 'delivered'
          ? 'Your digital account credentials are ready in Orders.'
          : 'Your email activation order is being processed. Check Orders for updates.',
      bodyFa:
        orderRes.status === 'delivered'
          ? 'اطلاعات حساب دیجیتال شما در بخش سفارش‌ها آماده است.'
          : 'سفارش فعال‌سازی روی ایمیل شما در حال انجام است. از بخش سفارش‌ها پیگیری کنید.',
      kind: 'success',
    });

    return c.json({
      providerOrderId: orderRes.orderId,
      productId: product.id,
      productName: product.name,
      productImage: product.imageUrl,
      quantity,
      status: orderRes.status,
      requiresEmailActivation: product.requiresEmailActivation,
      activationEmails: rawEmails,
      deliveredKeys: orderRes.deliveredKeys,
      activationInstructions: orderRes.activationInstructions,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    });
  } catch {
    refund('network_error');
    return c.json({ error: 'Network error placing order. Refunded automatically.' }, 502);
  }
});

digitalRoutes.post('/status', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const providerOrderId = String(body.providerOrderId || '').trim();
  const order = db.prepare('SELECT * FROM digital_orders WHERE provider_order_id = ?').get(providerOrderId) as Record<string, unknown> | undefined;
  if (!order || (Number(order.user_id) !== user.id && user.role === 'user')) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const cfg = getAllConfig();
  if (!cfg.prodsellerApiKey) return c.json({ error: 'Digital Accounts gateway not configured.' }, 400);

  const res = await createProdSellerClient(cfg.prodsellerApiKey).getOrder(providerOrderId);
  if (!res.ok) return c.json({ error: res.error }, 400);

  const keysJson = res.deliveredKeys.length ? JSON.stringify(res.deliveredKeys) : order.delivered_keys ? String(order.delivered_keys) : null;
  const instrJson = res.activationInstructions.length
    ? JSON.stringify(res.activationInstructions)
    : order.activation_instructions
      ? String(order.activation_instructions)
      : null;

  db.prepare('UPDATE digital_orders SET status = ?, delivered_keys = ?, activation_instructions = ? WHERE provider_order_id = ?').run(
    res.status,
    keysJson,
    instrJson,
    providerOrderId
  );

  if (res.status === 'delivered' && order.status !== 'delivered') {
    addNotification({
      userId: Number(order.user_id),
      titleEn: `Delivered: ${String(order.product_name)}`,
      titleFa: `تحویل شد: ${String(order.product_name)}`,
      bodyEn: 'Your digital account activation is complete! View details in Orders.',
      bodyFa: 'فعال‌سازی حساب دیجیتال شما تکمیل شد! جزئیات را در بخش سفارش‌ها ببینید.',
      kind: 'success',
    });
  }

  return c.json({
    providerOrderId,
    status: res.status,
    deliveredKeys: parseJsonArr(keysJson),
    activationInstructions: parseJsonArr(instrJson),
  });
});

