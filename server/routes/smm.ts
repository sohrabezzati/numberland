import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, channelSource, requireAuth } from '../lib/auth.js';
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
import { PROSMM_API_URL, createProSmmClient } from '../lib/prosmm.js';
import { withUserLock } from '../lib/userLock.js';
import { getVendorSecrets } from '../catalog/vendorStore.js';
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
export const smmRoutes = new Hono<Env>();

/** SMM-panel client for the vendor that owns an item/order (ProSMM for legacy rows). */
function smmClient(vendorId: string | null | undefined) {
  const id = vendorId || 'prosmm';
  const { apiKey, baseUrl } = getVendorSecrets(id);
  return apiKey ? createProSmmClient(apiKey, baseUrl || PROSMM_API_URL) : null;
}

/** Customer-facing SMM item. Wholesale cost is never exposed. */
function smmView(row: Record<string, unknown>, i18n: Record<string, Record<string, string>> | undefined, lang: string, pointsPerUsd: number) {
  const attrs = attrsOf(row);
  const retail = itemRetail(row);
  const titleFa = pickText(i18n, 'fa', 'title', String(row.source_title));
  const titleEn = pickText(i18n, 'en', 'title', String(row.source_title));
  const groupFa = pickText(i18n, 'fa', 'group', String(row.source_group || ''));
  const groupEn = pickText(i18n, 'en', 'group', String(row.source_group || ''));
  return {
    itemId: Number(row.id),
    /** Legacy meaning (vendor service id); purchases must send itemId. */
    serviceId: Number(row.vendor_item_id),
    platform: String(row.category_slug || 'smm-other').replace(/^smm-/, ''),
    title: pickText(i18n, lang, 'title', String(row.source_title)),
    groupLabel: pickText(i18n, lang, 'group', String(row.source_group || '')),
    group: String(row.source_group || ''),
    categoryEn: String(row.source_group || ''),
    categoryFa: groupFa || groupEn,
    nameEn: titleEn,
    nameFa: titleFa,
    type: String(attrs.type || 'Default'),
    rateUsd: retail,
    retailRatePer1000: retail,
    pointsPer1000: Math.max(1, Math.ceil(retail * pointsPerUsd)),
    minQty: Number(row.min_qty || 10),
    maxQty: Number(row.max_qty || 100000),
    refill: Boolean(attrs.refill),
    cancel: Boolean(attrs.cancel),
  };
}

smmRoutes.get('/catalog', requireAuth, async (c) => {
  const platform = String(c.req.query('platform') || 'all').toLowerCase();
  const group = String(c.req.query('group') || c.req.query('categoryEn') || '').trim();
  const query = String(c.req.query('query') || '').trim();
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const pageSize = Math.max(1, Math.min(40, Number(c.req.query('pageSize')) || 18));
  const lang = normLang(c.req.query('lang'));
  const cfg = getAllConfig();

  const cats = listCategories('smm', lang);
  const platforms = [
    { id: 'all', label: pickText({ fa: { n: 'همه' }, en: { n: 'All' }, ar: { n: 'الكل' }, ru: { n: 'Все' }, tr: { n: 'Tümü' } }, lang, 'n', 'All'), labelEn: 'All', labelFa: 'همه' },
    ...cats.map((ct) => ({
      id: ct.slug.replace(/^smm-/, ''),
      label: ct.label,
      labelEn: pickText(ct.i18n, 'en', 'name', ct.slug),
      labelFa: pickText(ct.i18n, 'fa', 'name', ct.slug),
      count: ct.count,
    })),
  ];
  const categorySlug = platform && platform !== 'all' ? `smm-${platform}` : undefined;

  // Groups (vendor sub-categories) within the platform, labelled from a representative item.
  const gParams: (string | number)[] = [];
  let gWhere = "i.service_type = 'smm' AND i.status = 'published' AND i.visible = 1 AND i.source_group IS NOT NULL";
  if (categorySlug) {
    gWhere += ' AND c.slug = ?';
    gParams.push(categorySlug);
  }
  const groups = db
    .prepare(
      `SELECT i.source_group g, COUNT(*) n, MIN(i.id) rep FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id
       WHERE ${gWhere} GROUP BY i.source_group ORDER BY n DESC, g ASC LIMIT 100`,
    )
    .all(...gParams) as { g: string; n: number; rep: number }[];
  const gTr = loadTranslations('item', groups.map((g) => g.rep));

  const res = group
    ? queryItemsInGroup(categorySlug, group, query, page, pageSize)
    : queryItems({ type: 'smm', category: categorySlug, q: query, page, pageSize });
  const rows = res.rows;
  const tr = loadTranslations('item', rows.map((r) => String(r.id)));

  return c.json({
    platforms,
    categories: groups.map((g) => {
      const i18n = gTr.get(String(g.rep));
      return {
        categoryEn: g.g,
        categoryFa: pickText(i18n, 'fa', 'group', g.g),
        label: pickText(i18n, lang, 'group', g.g),
        count: Number(g.n),
      };
    }),
    items: rows.map((r) => smmView(r, tr.get(String(r.id)), lang, cfg.pointsPerUsd)),
    total: res.total,
    page: res.page,
    totalPages: res.totalPages,
    markupPercent: cfg.smmMarkupPercent,
    configured: Boolean(cfg.prosmmApiKey),
  });
});

function queryItemsInGroup(categorySlug: string | undefined, group: string, q: string, page: number, pageSize: number) {
  const where = ["i.service_type = 'smm'", "i.status = 'published'", 'i.visible = 1', 'i.source_group = ?'];
  const params: (string | number)[] = [group];
  if (categorySlug) {
    where.push('c.slug = ?');
    params.push(categorySlug);
  }
  if (q) {
    where.push(`(i.source_title LIKE ? OR EXISTS (SELECT 1 FROM catalog_translations t WHERE t.entity_type = 'item' AND t.entity_id = CAST(i.id AS TEXT) AND t.text LIKE ?))`);
    params.push(`%${q}%`, `%${q}%`);
  }
  const from = `FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN vendors v ON v.id = i.vendor_id WHERE ${where.join(' AND ')}`;
  const total = Number((db.prepare(`SELECT COUNT(*) n ${from}`).get(...params) as { n: number }).n);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.max(0, Math.min(page, totalPages - 1));
  const ids = (db.prepare(`SELECT i.id ${from} ORDER BY i.featured DESC, i.wholesale_micros ASC, i.id ASC LIMIT ? OFFSET ?`).all(...params, pageSize, p * pageSize) as { id: number }[]).map((r) => Number(r.id));
  return { rows: ids.map((id) => getItemRow(id)).filter((r): r is Record<string, unknown> => !!r), total, page: p, totalPages };
}

smmRoutes.post('/buy', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const hasItemId = body.itemId !== undefined && body.itemId !== null && body.itemId !== '';
  const itemId = Number(hasItemId ? body.itemId : body.serviceId);
  const link = String(body.link || '').trim();
  const quantity = Math.round(Number(body.quantity));
  const paymentMethod = body.paymentMethod === 'points' ? 'points' : 'wallet';

  if (!Number.isFinite(itemId) || itemId <= 0 || link.length < 3 || !Number.isFinite(quantity) || quantity <= 0) {
    return c.json({ error: 'Valid serviceId, link, and quantity are required.' }, 400);
  }

  // itemId = unified catalog id. A bare serviceId is always the legacy ProSMM id (stale clients) —
  // never guessed as a catalog id, so a stale tab can't buy a different item than it showed.
  const item = hasItemId ? getItemRow(itemId) : getItemByVendorRef('prosmm', String(itemId));
  if (!item || item.service_type !== 'smm' || item.status !== 'published' || !Number(item.visible ?? 1)) {
    return c.json({ error: 'Service not found.' }, 404);
  }
  const minQty = Number(item.min_qty || 10);
  const maxQty = Number(item.max_qty || 100000);
  if (quantity < minQty || quantity > maxQty) {
    return c.json({ error: `Quantity must be between ${minQty} and ${maxQty}.` }, 400);
  }
  const client = smmClient(String(item.vendor_id));
  if (!client) return c.json({ error: 'This service is temporarily unavailable.' }, 400);

  const attrs = attrsOf(item);
  const vendorServiceId = Number(item.vendor_item_id);
  const wholesaleRate = Number(item.wholesale_micros) / 1_000_000;
  const retailRate = itemRetail(item);
  const wholesaleCents = Math.round((wholesaleRate * quantity) / 10);
  const retailCents = Math.max(1, Math.ceil((retailRate * quantity) / 10));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);
  const titleI18n = titleSnapshot(item);
  const snap = JSON.parse(titleI18n) as Record<string, string>;
  const tr = loadTranslations('item', [String(item.id)]).get(String(item.id));
  const nameEn = snap.en || String(item.source_title);
  const nameFa = snap.fa || nameEn;
  const groupEn = pickText(tr, 'en', 'group', String(item.source_group || ''));
  const groupFa = pickText(tr, 'fa', 'group', String(item.source_group || ''));

  return withUserLock(user.id, 'purchase', async () => {
    let requiredPoints = 0;
    let updatedWallet;
    if (paymentMethod === 'points') {
      requiredPoints = calculateRequiredPoints(retailCents);
      const debit = debitPointsAtomic({ userId: user.id, amountPoints: requiredPoints, type: 'purchase', note: `SMM #${item.id} x${quantity}` });
      if (!debit.ok) return c.json({ error: 'Insufficient referral points.', code: 'INSUFFICIENT_POINTS' }, 400);
      updatedWallet = debit.wallet;
    } else {
      const debit = debitWalletAtomic({ userId: user.id, amountCents: retailCents, type: 'purchase', note: `SMM #${item.id} x${quantity}` });
      if (!debit.ok) return c.json({ error: 'Insufficient wallet balance.', code: 'INSUFFICIENT_BALANCE' }, 400);
      updatedWallet = debit.wallet;
    }

    const refund = (reason: string) => {
      if (paymentMethod === 'points') {
        creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `SMM Auto-refund (${reason})` });
      } else {
        creditWallet({ userId: user.id, amountCents: retailCents, type: 'refund', note: `SMM Auto-refund (${reason})` });
      }
    };

    // Provider call only inside the refund block — nothing after a successful order may refund it.
    let providerOrderId: string;
    try {
      const res = await client.addOrder({ service: vendorServiceId, link, quantity });
      if (!res.ok) {
        refund('provider_error');
        return c.json({ error: 'The provider rejected this order. Your payment was refunded.' }, 400);
      }
      providerOrderId = res.orderId;
    } catch {
      refund('network_error');
      return c.json({ error: 'Network error placing order. Refunded automatically.' }, 502);
    }

    try {
      db.prepare(
        `INSERT OR IGNORE INTO smm_orders
         (provider_order_id, service_id, service_name_en, service_name_fa, category_en, category_fa, link, quantity, user_id, status,
          wholesale_cents, retail_cents, commission_cents, payment_method, points_spent, refill_allowed, cancel_allowed,
          catalog_item_id, title_i18n_json, vendor_id, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        providerOrderId, vendorServiceId, nameEn, nameFa, groupEn, groupFa, link, quantity, user.id,
        wholesaleCents,
        paymentMethod === 'points' ? 0 : retailCents,
        paymentMethod === 'points' ? 0 : commissionCents,
        paymentMethod,
        paymentMethod === 'points' ? requiredPoints : 0,
        attrs.refill ? 1 : 0,
        attrs.cancel ? 1 : 0,
        Number(item.id), titleI18n, String(item.vendor_id), channelSource(c.get('authChannel')),
      );
    } catch (err) {
      console.error('[smm] order placed but not recorded', providerOrderId, err);
    }

    return c.json({
      providerOrderId,
      itemId: Number(item.id),
      serviceId: vendorServiceId,
      serviceNameEn: nameEn,
      serviceNameFa: nameFa,
      title: snap,
      categoryEn: groupEn,
      categoryFa: groupFa,
      link,
      quantity,
      status: 'Pending',
      paymentMethod,
      retailCents: paymentMethod === 'points' ? 0 : retailCents,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      refillAllowed: Boolean(attrs.refill),
      cancelAllowed: Boolean(attrs.cancel),
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    });
  });
});

smmRoutes.post('/status', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const providerOrderId = String(body.providerOrderId || '').trim();
  const order = db.prepare('SELECT * FROM smm_orders WHERE provider_order_id = ?').get(providerOrderId) as Record<string, unknown> | undefined;
  if (!order || Number(order.user_id) !== user.id) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const statusClient = smmClient(order.vendor_id ? String(order.vendor_id) : null);
  if (!statusClient) return c.json({ error: 'Provider not configured.' }, 400);
  const res = await statusClient.getOrderStatus(providerOrderId);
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
  if (!order || Number(order.user_id) !== user.id) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const client = smmClient(order.vendor_id ? String(order.vendor_id) : null);
  if (!client) return c.json({ error: 'Provider not configured.' }, 400);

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

