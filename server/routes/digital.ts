import crypto from 'node:crypto';
import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, channelSource, requireAuth } from '../lib/auth.js';
import { getAllConfig, calculateRequiredPoints, debitWalletAtomic, creditWallet, debitPointsAtomic, creditPoints, addNotification } from '../lib/store.js';
import { createProdSellerClient } from '../lib/prodseller.js';
import { getNumSetting } from '../lib/store.js';
import { withUserLock } from '../lib/userLock.js';
import { getVendorSecrets } from '../catalog/vendorStore.js';
import { runVendorSync } from '../catalog/syncEngine.js';
import {
  attrsOf,
  getItemByVendorRef,
  getItemRow,
  itemRetail,
  listCategories,
  loadTranslations,
  normLang,
  pickText,
  queryItems,
  titleSnapshot,
} from '../catalog/read.js';

type Env = { Variables: { user: AuthUser; authChannel: AuthChannel } };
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

/** Customer-facing digital product. Wholesale cost is never exposed. */
function digitalView(row: Record<string, unknown>, i18n: Record<string, Record<string, string>> | undefined, lang: string) {
  const attrs = attrsOf(row);
  const retailPriceUsd = itemRetail(row);
  const retailCents = Math.max(1, Math.ceil(retailPriceUsd * 100));
  const inStock = row.status === 'published' && Number(row.stock ?? 1) !== 0;
  return {
    /** Legacy meaning (vendor product id); purchases must send itemId. */
    id: String(row.vendor_item_id),
    itemId: Number(row.id),
    title: pickText(i18n, lang, 'title', String(row.source_title)),
    name: pickText(i18n, lang, 'title', String(row.source_title)),
    description: pickText(i18n, lang, 'description', String(row.source_description || '')),
    instructions: pickText(i18n, lang, 'instructions', String(row.source_instructions || '')),
    imageUrl: attrs.imageUrl ? String(attrs.imageUrl) : null,
    category: String(row.category_slug || 'digital-other').replace(/^digital-/, ''),
    deliveryType: String(attrs.deliveryType || 'instant'),
    sold: Number(attrs.sold || 0),
    inStock,
    requiresEmailActivation: Boolean(attrs.requiresEmailActivation),
    activationPrompt: pickText(i18n, lang, 'instructions', String(row.source_instructions || '')) || null,
    retailPriceUsd,
    retailCents,
    requiredPoints: calculateRequiredPoints(retailCents),
  };
}

digitalRoutes.get('/catalog', requireAuth, async (c) => {
  const category = String(c.req.query('category') || 'all').toLowerCase();
  const query = String(c.req.query('query') || '').trim();
  const inStockOnly = c.req.query('inStockOnly') === 'true';
  const lang = normLang(c.req.query('lang'));
  const cfg = getAllConfig();

  const cats = listCategories('digital', lang);
  const categories = [
    { id: 'all', label: pickText({ fa: { n: 'همه' }, en: { n: 'All' }, ar: { n: 'الكل' }, ru: { n: 'Все' }, tr: { n: 'Tümü' } }, lang, 'n', 'All'), labelEn: 'All', labelFa: 'همه' },
    ...cats.map((ct) => ({
      id: ct.slug.replace(/^digital-/, ''),
      label: ct.label,
      labelEn: pickText(ct.i18n, 'en', 'name', ct.slug),
      labelFa: pickText(ct.i18n, 'fa', 'name', ct.slug),
      count: ct.count,
    })),
  ];
  const res = queryItems({
    type: 'digital',
    category: category !== 'all' ? `digital-${category}` : undefined,
    q: query,
    page: 0,
    pageSize: 60,
    inStockOnly: inStockOnly ? true : false,
  });
  const tr = loadTranslations('item', res.rows.map((r) => String(r.id)));
  const items = res.rows
    .map((r) => digitalView(r, tr.get(String(r.id)), lang))
    .sort((a, b) => (a.inStock !== b.inStock ? (a.inStock ? -1 : 1) : b.sold - a.sold));

  return c.json({
    categories,
    items,
    total: res.total,
    markupPercent: cfg.digitalMarkupPercent,
    configured: Boolean(cfg.prodsellerApiKey),
  });
});

digitalRoutes.post('/buy', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const hasItemId = body.itemId !== undefined && body.itemId !== null && body.itemId !== '';
  const rawId = String(hasItemId ? body.itemId : body.productId ?? '').trim();
  const quantity = Math.max(1, Math.min(20, Math.round(Number(body.quantity) || 1)));
  const paymentMethod = body.paymentMethod === 'points' ? 'points' : 'wallet';
  const rawEmails: string[] = Array.isArray(body.emails)
    ? body.emails.map((e: unknown) => String(e || '').trim()).filter(Boolean)
    : body.email
      ? [String(body.email).trim()]
      : [];
  if (!rawId) return c.json({ error: 'productId is required.' }, 400);

  const item = hasItemId ? getItemRow(Number(rawId)) : getItemByVendorRef('prodseller', rawId);
  if (!item || item.service_type !== 'digital' || !Number(item.visible ?? 1) || item.status === 'archived' || item.status === 'draft') {
    return c.json({ error: 'Product not found.' }, 404);
  }
  if (item.status === 'out_of_stock') return c.json({ error: 'This product is currently out of stock.' }, 409);

  const vendorId = String(item.vendor_id);
  const { apiKey } = getVendorSecrets(vendorId);
  if (!apiKey) return c.json({ error: 'This product is temporarily unavailable.' }, 400);
  const client = createProdSellerClient(apiKey);
  const attrs = attrsOf(item);
  const vendorProductId = String(item.vendor_item_id);

  // Live re-verification: the catalog price must still hold (within tolerance) and stock must exist.
  const live = await client.getProduct(vendorProductId).catch(() => null);
  if (!live || !live.ok) return c.json({ error: 'Could not verify this product right now. Please try again.' }, 502);
  if (!live.product.inStock || live.stock === 0) {
    void runVendorSync(vendorId, 'manual').catch(() => {});
    return c.json({ error: 'This product is currently out of stock.', code: 'OUT_OF_STOCK' }, 409);
  }
  const catalogWholesale = Number(item.wholesale_micros) / 1_000_000;
  const tolerance = getNumSetting('digital_price_tolerance_percent', 3, 0) / 100;
  if (live.product.price > catalogWholesale * (1 + tolerance)) {
    void runVendorSync(vendorId, 'manual').catch(() => {});
    return c.json({ error: 'The price of this product just changed. Please review the new price.', code: 'PRICE_CHANGED' }, 409);
  }

  const requiresEmail = Boolean(attrs.requiresEmailActivation ?? live.product.requiresEmailActivation);
  if (requiresEmail) {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (rawEmails.length !== quantity || rawEmails.some((e) => !emailRe.test(e))) {
      return c.json(
        { error: quantity > 1 ? `This product requires ${quantity} valid email addresses for activation.` : 'A valid email address is required for activation.' },
        400,
      );
    }
  }

  // Customer pays the catalog retail; margin is computed on the live wholesale.
  const retailUnit = itemRetail(item);
  const retailCents = Math.max(1, Math.ceil(retailUnit * quantity * 100));
  const wholesaleCents = Math.round(live.product.price * quantity * 100);
  const commissionCents = Math.max(0, retailCents - wholesaleCents);
  const titleI18n = titleSnapshot(item);
  const snap = JSON.parse(titleI18n) as Record<string, string>;
  const productName = snap.en || String(item.source_title);
  const productImage = attrs.imageUrl ? String(attrs.imageUrl) : null;
  const deliveryType = String(attrs.deliveryType || live.product.deliveryType || 'instant');

  return withUserLock(user.id, 'purchase', async () => {
    let requiredPoints = 0;
    let updatedWallet;
    if (paymentMethod === 'points') {
      requiredPoints = calculateRequiredPoints(retailCents);
      const debit = debitPointsAtomic({ userId: user.id, amountPoints: requiredPoints, type: 'purchase', note: `Digital: ${productName} x${quantity}` });
      if (!debit.ok) return c.json({ error: 'Insufficient referral points.', code: 'INSUFFICIENT_POINTS' }, 400);
      updatedWallet = debit.wallet;
    } else {
      const debit = debitWalletAtomic({ userId: user.id, amountCents: retailCents, type: 'purchase', note: `Digital: ${productName} x${quantity}` });
      if (!debit.ok) return c.json({ error: 'Insufficient wallet balance.', code: 'INSUFFICIENT_BALANCE' }, 400);
      updatedWallet = debit.wallet;
    }
    const refund = (reason: string) => {
      if (paymentMethod === 'points') {
        creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `Digital Auto-refund (${reason})` });
      } else {
        creditWallet({ userId: user.id, amountCents: retailCents, type: 'refund', note: `Digital Auto-refund (${reason})` });
      }
    };

    // Only the provider call lives inside the refund block.
    let orderRes: Extract<Awaited<ReturnType<typeof client.createOrder>>, { ok: true }>;
    try {
      const idempotencyKey = `gl_${user.id}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
      const r = await client.createOrder({
        productId: vendorProductId,
        quantity,
        email: quantity === 1 ? rawEmails[0] : undefined,
        emails: quantity > 1 ? rawEmails : undefined,
        idempotencyKey,
      });
      if (!r.ok) {
        refund('provider_error');
        return c.json({ error: 'The provider rejected this order. Your payment was refunded.' }, 400);
      }
      orderRes = r;
    } catch {
      refund('network_error');
      return c.json({ error: 'Network error placing order. Refunded automatically.' }, 502);
    }

    try {
      db.prepare(
        `INSERT OR IGNORE INTO digital_orders
         (provider_order_id, product_id, product_name, product_image, quantity, user_id, status, delivery_type, requires_email_activation,
          activation_emails, delivered_keys, activation_instructions, wholesale_cents, retail_cents, commission_cents, payment_method, points_spent,
          catalog_item_id, title_i18n_json, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        orderRes.orderId, vendorProductId, productName, productImage, quantity, user.id, orderRes.status, deliveryType,
        requiresEmail ? 1 : 0,
        rawEmails.length ? JSON.stringify(rawEmails) : null,
        orderRes.deliveredKeys.length ? JSON.stringify(orderRes.deliveredKeys) : null,
        orderRes.activationInstructions.length ? JSON.stringify(orderRes.activationInstructions) : null,
        wholesaleCents,
        paymentMethod === 'points' ? 0 : retailCents,
        paymentMethod === 'points' ? 0 : commissionCents,
        paymentMethod,
        paymentMethod === 'points' ? requiredPoints : 0,
        Number(item.id), titleI18n, channelSource(c.get('authChannel')),
      );
      const nameFa = snap.fa || productName;
      addNotification({
        userId: user.id,
        titleEn: orderRes.status === 'delivered' ? `Delivered: ${productName}` : `Order Placed: ${productName}`,
        titleFa: orderRes.status === 'delivered' ? `تحویل شد: ${nameFa}` : `سفارش ثبت شد: ${nameFa}`,
        bodyEn: orderRes.status === 'delivered' ? 'Your digital account credentials are ready in Orders.' : 'Your email activation order is being processed. Check Orders for updates.',
        bodyFa: orderRes.status === 'delivered' ? 'اطلاعات حساب دیجیتال شما در بخش سفارش‌ها آماده است.' : 'سفارش فعال‌سازی روی ایمیل شما در حال انجام است. از بخش سفارش‌ها پیگیری کنید.',
        kind: 'success',
      });
    } catch (err) {
      console.error('[digital] order placed but not recorded', orderRes.orderId, err);
    }

    return c.json({
      providerOrderId: orderRes.orderId,
      itemId: Number(item.id),
      productId: vendorProductId,
      productName,
      title: snap,
      productImage,
      quantity,
      status: orderRes.status,
      requiresEmailActivation: requiresEmail,
      activationEmails: rawEmails,
      deliveredKeys: orderRes.deliveredKeys,
      activationInstructions: orderRes.activationInstructions,
      retailCents: paymentMethod === 'points' ? 0 : retailCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    });
  });
});

digitalRoutes.post('/status', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const providerOrderId = String(body.providerOrderId || '').trim();
  const order = db.prepare('SELECT * FROM digital_orders WHERE provider_order_id = ?').get(providerOrderId) as Record<string, unknown> | undefined;
  if (!order || Number(order.user_id) !== user.id) {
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

  // Failed/cancelled before anything was delivered → refund once (the refunded flag is the guard).
  let refundedCents = 0;
  let refundedPoints = 0;
  if (/^(fail|cancel|refund|reject|expire|declin)/i.test(String(res.status)) && !parseJsonArr(keysJson).length) {
    const won = db.prepare('UPDATE digital_orders SET refunded = 1 WHERE provider_order_id = ? AND refunded = 0').run(providerOrderId);
    if (won.changes) {
      const uid = Number(order.user_id);
      const note = `Failed digital order #${providerOrderId}`;
      if (order.payment_method === 'points' && Number(order.points_spent) > 0) {
        refundedPoints = Number(order.points_spent);
        creditPoints({ userId: uid, amountPoints: refundedPoints, type: 'refund', referenceId: `dig:${providerOrderId}`, note });
      } else if (Number(order.retail_cents) > 0) {
        refundedCents = Number(order.retail_cents);
        creditWallet({ userId: uid, amountCents: refundedCents, type: 'refund', referenceId: `dig:${providerOrderId}`, note });
      }
      addNotification({
        userId: uid,
        titleEn: `Refunded: ${String(order.product_name)}`,
        titleFa: `بازپرداخت شد: ${String(order.product_name)}`,
        bodyEn: 'The provider could not deliver this order, so we refunded you in full.',
        bodyFa: 'تأمین‌کننده نتوانست این سفارش را تحویل دهد؛ مبلغ آن به‌طور کامل بازگردانده شد.',
        kind: 'warning',
        link: '/panel/orders',
      });
    }
  }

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
    refundedCents,
    refundedPoints,
  });
});

