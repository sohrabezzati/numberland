import crypto from 'node:crypto';
import { Hono } from 'hono';
import { db } from '../db/index.js';
import { getSetting } from '../lib/store.js';
import {
  attrsOf,
  getItemRow,
  itemRetail,
  listCategories,
  loadTranslations,
  normLang,
  pickText,
  productCopy,
  queryItems,
} from '../catalog/read.js';
import { findSupplierLeaks, getPlatformLocales } from '../catalog/glossary.js';

export const catalogRoutes = new Hono();

const TYPES = new Set(['smm', 'digital']);

function itemView(row: Record<string, unknown>, i18n: Record<string, Record<string, string>> | undefined, lang: string) {
  const attrs = attrsOf(row);
  const retail = itemRetail(row);
  return {
    id: Number(row.id),
    type: String(row.service_type),
    category: row.category_slug ? String(row.category_slug) : null,
    status: String(row.status),
    title: pickText(i18n, lang, 'title', String(row.source_title)),
    ...productCopy(i18n, lang, row),
    group: pickText(i18n, lang, 'group', String(row.source_group || '')) || null,
    retailUsd: retail,
    minQty: row.min_qty == null ? null : Number(row.min_qty),
    maxQty: row.max_qty == null ? null : Number(row.max_qty),
    inStock: row.status === 'published' && Number(row.stock ?? 1) !== 0,
    featured: Boolean(row.featured),
    imageUrl: attrs.imageUrl ? String(attrs.imageUrl) : null,
    refill: Boolean(attrs.refill),
    cancel: Boolean(attrs.cancel),
  };
}

// Public catalog reads (browsing does not require login; buying does).
catalogRoutes.get('/categories', (c) => {
  const type = String(c.req.query('type') || 'smm');
  if (!TYPES.has(type)) return c.json({ error: 'Unknown type.' }, 400);
  const lang = normLang(c.req.query('lang'));
  return c.json({ categories: listCategories(type as 'smm' | 'digital', lang).map(({ i18n: _i, ...rest }) => rest) });
});

catalogRoutes.get('/items', (c) => {
  const type = String(c.req.query('type') || 'smm');
  if (!TYPES.has(type)) return c.json({ error: 'Unknown type.' }, 400);
  const lang = normLang(c.req.query('lang'));
  const res = queryItems({
    type: type as 'smm' | 'digital',
    category: c.req.query('category') || undefined,
    q: c.req.query('q') || '',
    page: Number(c.req.query('page')) || 0,
    pageSize: Number(c.req.query('pageSize')) || 18,
    inStockOnly: c.req.query('inStock') !== '0',
  });
  const tr = loadTranslations('item', res.rows.map((r) => String(r.id)));
  return c.json({ items: res.rows.map((r) => itemView(r, tr.get(String(r.id)), lang)), total: res.total, page: res.page, totalPages: res.totalPages });
});

catalogRoutes.get('/items/:id', (c) => {
  const row = getItemRow(Number(c.req.param('id')));
  if (!row || !Number(row.visible ?? 1) || (row.status !== 'published' && row.status !== 'out_of_stock')) return c.json({ error: 'Not found.' }, 404);
  const lang = normLang(c.req.query('lang'));
  const i18n = loadTranslations('item', [String(row.id)]).get(String(row.id));
  return c.json({ item: { ...itemView(row, i18n, lang), instructions: pickText(i18n, lang, 'instructions', String(row.source_instructions || '')) || null } });
});

// ---------- Export for the Telegram runtime (pull model, bearer token) ----------

function tokenOk(header: string | undefined): boolean {
  const expected = getSetting('catalog_export_token') || '';
  const got = (header || '').replace(/^Bearer\s+/i, '').trim();
  if (!expected || !got) return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

const exportHits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (exportHits.get(ip) || []).filter((t) => now - t < 60_000);
  hits.push(now);
  exportHits.set(ip, hits);
  return hits.length > 30;
}

/**
 * GET /api/catalog/export?since=<cursor>&limit=500
 * cursor = "<updated_at>:<id>" of the last row received. Returns published, out-of-stock and
 * archived rows changed after it (so the consumer can hide them), plus all categories.
 */
catalogRoutes.get('/export', (c) => {
  if (!tokenOk(c.req.header('authorization'))) return c.json({ error: 'Unauthorized' }, 401);
  const ip = c.req.header('x-forwarded-for')?.split(',')[0].trim() || 'local';
  if (rateLimited(ip)) return c.json({ error: 'Too many requests' }, 429);

  const limit = Math.max(1, Math.min(1000, Number(c.req.query('limit')) || 500));
  const [sinceTs, sinceId] = String(c.req.query('since') || '0:0').split(':').map((x) => Number(x) || 0);
  const locales = getPlatformLocales();

  const rows = db
    .prepare(
      `SELECT i.id FROM catalog_items i
       WHERE i.service_type IN ('smm','digital') AND i.status IN ('published','out_of_stock','archived')
         AND (i.updated_at > ? OR (i.updated_at = ? AND i.id > ?))
       ORDER BY i.updated_at, i.id LIMIT ?`,
    )
    .all(sinceTs, sinceTs, sinceId, limit) as { id: number }[];
  const full = rows.map((r) => getItemRow(Number(r.id))).filter((r): r is Record<string, unknown> => !!r);
  const tr = loadTranslations('item', full.map((r) => String(r.id)));

  const items = full.flatMap((r) => {
    const i18nSrc = tr.get(String(r.id));
    const i18n: Record<string, Record<string, string>> = {};
    for (const l of locales) {
      i18n[l] = {
        title: pickText(i18nSrc, l, 'title', String(r.source_title)),
        description: pickText(i18nSrc, l, 'description', String(r.source_description || '')),
        tagline: pickText(i18nSrc, l, 'tagline', ''),
        highlights: pickText(i18nSrc, l, 'highlights', ''),
        instructions: pickText(i18nSrc, l, 'instructions', String(r.source_instructions || '')),
        group: pickText(i18nSrc, l, 'group', String(r.source_group || '')),
      };
    }
    // Defence in depth: never export a row that still names a supplier.
    if (findSupplierLeaks(JSON.stringify(i18n)).length) return [];
    const retail = itemRetail(r);
    const attrs = attrsOf(r);
    return [
      {
        id: Number(r.id),
        vendorId: String(r.vendor_id),
        vendorItemId: String(r.vendor_item_id),
        type: String(r.service_type),
        category: r.category_slug ? String(r.category_slug) : null,
        status: Number(r.visible ?? 1) ? String(r.status) : 'archived',
        retailMicros: Math.round(retail * 1_000_000),
        // Server-to-server only (token-protected): lets the Telegram runtime book its own margin.
        wholesaleMicros: Number(r.wholesale_micros),
        retailCents: Math.max(1, Math.ceil(retail * 100)),
        minQty: r.min_qty == null ? null : Number(r.min_qty),
        maxQty: r.max_qty == null ? null : Number(r.max_qty),
        attrs: {
          type: attrs.type ?? null,
          refill: Boolean(attrs.refill),
          cancel: Boolean(attrs.cancel),
          imageUrl: attrs.imageUrl ?? null,
          deliveryType: attrs.deliveryType ?? null,
          requiresEmailActivation: Boolean(attrs.requiresEmailActivation),
        },
        i18n,
        updatedAt: Number(r.updated_at),
      },
    ];
  });

  const last = full[full.length - 1];
  const categories = (['smm', 'digital'] as const).flatMap((t) =>
    listCategories(t, 'en').map((ct) => ({ slug: ct.slug, type: t, icon: ct.icon, i18n: Object.fromEntries(locales.map((l) => [l, pickText(ct.i18n, l, 'name', ct.slug)])) })),
  );
  return c.json({
    items,
    categories,
    cursor: last ? `${Number(last.updated_at)}:${Number(last.id)}` : `${sinceTs}:${sinceId}`,
    hasMore: rows.length === limit,
    locales,
  });
});
