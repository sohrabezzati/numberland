/**
 * Pull-based catalog snapshot from the self-hosted server (the catalog's source of truth).
 *
 * The isolate has no timers, so freshness is checked on read: catalog endpoints call
 * ensureCatalogFresh(), which pulls changed rows when the snapshot is older than 5 minutes.
 * Pulls are cursor-based (only rows changed since the last pull), capped at 3 pages per call
 * to stay inside the request budget, and never throw: on any failure the stale snapshot is served.
 *
 * Configure with the owner command: /setcatalogsource <https://your-server> <export-token>
 */
import { db } from 'sdk';
import { sql } from 'sdk/db';
import { catalogSnapshot, catalogCategories } from '../schema.js';
import { getSetting, setSetting } from './store.js';
import { fetch } from './http.js';

const TTL_SEC = 300;
const MAX_PAGES = 3;
const PAGE = 500;
/** Vendors whose orders this runtime can place itself (it holds their API keys). */
export const TG_VENDORS = { smm: ['prosmm'], digital: ['prodseller'] };

let pulling = null; // per-isolate single-flight

export async function catalogSourceConfigured() {
  const [url, token] = await Promise.all([getSetting('catalog_source_url'), getSetting('catalog_source_token')]);
  return Boolean(url && token);
}

/** True once at least one successful pull has populated the snapshot. */
export async function snapshotReady() {
  const row = await db.get(sql`SELECT COUNT(*) AS c FROM catalog_snapshot`);
  return Number(row?.c || 0) > 0;
}

export async function ensureCatalogFresh({ force = false } = {}) {
  if (pulling) return pulling;
  pulling = (async () => {
    try {
      const [url, token, syncedAt] = await Promise.all([
        getSetting('catalog_source_url'),
        getSetting('catalog_source_token'),
        getSetting('catalog_synced_at'),
      ]);
      if (!url || !token) return { ok: false, reason: 'not_configured' };
      const now = Math.floor(Date.now() / 1000);
      if (!force && Number(syncedAt || 0) > now - TTL_SEC) return { ok: true, fresh: true };
      return await pullPages(url, token);
    } catch (err) {
      return { ok: false, reason: String(err?.message || err) };
    } finally {
      pulling = null;
    }
  })();
  return pulling;
}

async function pullPages(baseUrl, token) {
  let cursor = (await getSetting('catalog_cursor')) || '0:0';
  let pulled = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `${baseUrl.replace(/\/+$/, '')}/api/catalog/export?since=${encodeURIComponent(cursor)}&limit=${PAGE}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, timeoutMs: 15000 });
    if (!res.ok) return { ok: false, reason: `HTTP ${res.status}`, pulled };
    const data = await res.json();
    if (page === 0 && Array.isArray(data.categories)) await saveCategories(data.categories);
    if (Array.isArray(data.items) && data.items.length) {
      await saveItems(data.items);
      pulled += data.items.length;
    }
    if (data.cursor) {
      cursor = String(data.cursor);
      await setSetting('catalog_cursor', cursor);
    }
    if (!data.hasMore) {
      await setSetting('catalog_synced_at', String(Math.floor(Date.now() / 1000)));
      return { ok: true, pulled };
    }
  }
  // More pages remain: leave catalog_synced_at untouched so the next read continues the pull.
  return { ok: true, pulled, partial: true };
}

async function saveCategories(categories) {
  for (const c of categories) {
    if (!c?.slug) continue;
    await db
      .insert(catalogCategories)
      .values({ slug: String(c.slug), serviceType: String(c.type), icon: c.icon ? String(c.icon) : null, sortOrder: 0, i18nJson: JSON.stringify(c.i18n || {}) })
      .onConflictDoUpdate({
        target: catalogCategories.slug,
        set: { serviceType: sql`excluded.service_type`, icon: sql`excluded.icon`, i18nJson: sql`excluded.i18n_json` },
      })
      .run();
  }
}

async function saveItems(items) {
  // Chunked upserts keep each statement small.
  for (let i = 0; i < items.length; i += 50) {
    const rows = items.slice(i, i + 50).map((it) => ({
      id: Number(it.id),
      vendorId: String(it.vendorId),
      vendorItemId: String(it.vendorItemId),
      serviceType: String(it.type),
      categorySlug: it.category ? String(it.category) : null,
      status: String(it.status),
      retailMicros: Math.round(Number(it.retailMicros) || 0),
      wholesaleMicros: Math.round(Number(it.wholesaleMicros) || 0),
      minQty: it.minQty == null ? null : Number(it.minQty),
      maxQty: it.maxQty == null ? null : Number(it.maxQty),
      attrsJson: JSON.stringify(it.attrs || {}),
      i18nJson: JSON.stringify(it.i18n || {}),
      updatedAt: Number(it.updatedAt) || 0,
    }));
    await db
      .insert(catalogSnapshot)
      .values(rows)
      .onConflictDoUpdate({
        target: catalogSnapshot.id,
        set: {
          vendorId: sql`excluded.vendor_id`,
          vendorItemId: sql`excluded.vendor_item_id`,
          serviceType: sql`excluded.service_type`,
          categorySlug: sql`excluded.category_slug`,
          status: sql`excluded.status`,
          retailMicros: sql`excluded.retail_micros`,
          wholesaleMicros: sql`excluded.wholesale_micros`,
          minQty: sql`excluded.min_qty`,
          maxQty: sql`excluded.max_qty`,
          attrsJson: sql`excluded.attrs_json`,
          i18nJson: sql`excluded.i18n_json`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
      .run();
  }
}

// ---------- reads ----------

const parse = (s, fb) => {
  try {
    return s ? JSON.parse(s) : fb;
  } catch {
    return fb;
  }
};

/** Localized text with fallback: lang → en → first available. */
export function pick(i18n, lang, field) {
  return (i18n?.[lang]?.[field]) || (i18n?.en?.[field]) || '';
}

export function rowToItem(r) {
  return { ...r, attrs: parse(r.attrs_json, {}), i18n: parse(r.i18n_json, {}) };
}

export async function getSnapshotItem(id) {
  const r = await db.get(sql`SELECT * FROM catalog_snapshot WHERE id = ${Number(id)}`);
  return r ? rowToItem(r) : null;
}

export async function listSnapshotCategories(type) {
  const rows = await db.all(sql`
    SELECT c.slug, c.icon, c.i18n_json,
      (SELECT COUNT(*) FROM catalog_snapshot s WHERE s.category_slug = c.slug AND s.status = 'published') AS n
    FROM catalog_categories c WHERE c.service_type = ${type} ORDER BY c.slug`);
  return rows.map((r) => ({ slug: r.slug, icon: r.icon, count: Number(r.n || 0), i18n: parse(r.i18n_json, {}) }));
}

/** Published snapshot items of the vendors this runtime can fulfil. */
export async function querySnapshot({ type, category, group, query, page = 0, pageSize = 20, includeOutOfStock = false }) {
  const vendors = TG_VENDORS[type] || [];
  if (!vendors.length) return { items: [], total: 0, page: 0, totalPages: 1 };
  const statusSql = includeOutOfStock ? sql`s.status IN ('published','out_of_stock')` : sql`s.status = 'published'`;
  const none = sql.raw('');
  const catSql = category ? sql` AND s.category_slug = ${category}` : none;
  const q = String(query || '').trim();
  const qSql = q ? sql` AND (s.i18n_json LIKE ${'%' + q + '%'} OR s.vendor_item_id = ${q})` : none;
  const groupSql = group ? sql` AND json_extract(s.i18n_json, '$.en.group') = ${group}` : none;
  // One fulfilling vendor per section today (TG_VENDORS); extend with OR clauses if that changes.
  const where = sql`s.service_type = ${type} AND ${statusSql} AND s.vendor_id = ${vendors[0]}${catSql}${qSql}${groupSql}`;
  const totalRow = await db.get(sql`SELECT COUNT(*) AS c FROM catalog_snapshot s WHERE ${where}`);
  const total = Number(totalRow?.c || 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.max(0, Math.min(Number(page) || 0, totalPages - 1));
  const rows = await db.all(sql`SELECT * FROM catalog_snapshot s WHERE ${where} ORDER BY s.retail_micros ASC, s.id ASC LIMIT ${pageSize} OFFSET ${p * pageSize}`);
  return { items: rows.map(rowToItem), total, page: p, totalPages };
}

// ---------- purchase helpers (price from the snapshot the customer saw) ----------

/** Snapshot row → the `svc` shape buySmmService expects (vendor service id + wholesale rate). */
export function snapshotSmmService(snap) {
  const a = snap.attrs || {};
  return {
    serviceId: Number(snap.vendor_item_id),
    rateUsd: Number(snap.wholesale_micros || 0) / 1e6,
    minQty: Number(snap.min_qty || 10),
    maxQty: Number(snap.max_qty || 100000),
    refill: Boolean(a.refill),
    cancel: Boolean(a.cancel),
    nameEn: pick(snap.i18n, 'en', 'title'),
    nameFa: pick(snap.i18n, 'fa', 'title'),
    categoryEn: pick(snap.i18n, 'en', 'group'),
    categoryFa: pick(snap.i18n, 'fa', 'group'),
  };
}

/** Markup that reproduces the server's retail price from the wholesale rate. */
export function snapshotMarkupPercent(snap, fallback) {
  const w = Number(snap.wholesale_micros || 0);
  const r = Number(snap.retail_micros || 0);
  return w > 0 && r >= w ? ((r / w) - 1) * 100 : fallback;
}

export function snapshotTitleJson(snap) {
  const out = {};
  for (const [l, f] of Object.entries(snap.i18n || {})) if (f?.title) out[l] = f.title;
  return JSON.stringify(out);
}

/** Wraps an optional itemId lookup: null when absent, throws-shaped result when invalid. */
export async function loadPurchasableSnapshot(itemId, type) {
  if (itemId === undefined || itemId === null || itemId === '') return { snap: null };
  const snap = await getSnapshotItem(itemId);
  const ok = snap && snap.service_type === type && snap.status === 'published' && (TG_VENDORS[type] || []).includes(snap.vendor_id);
  return ok ? { snap } : { snap: null, invalid: true };
}

/** SMM groups (vendor sub-categories) in a platform, labelled from a representative item. */
export async function listSnapshotGroups(categorySlug, lang) {
  const catSql = categorySlug ? sql` AND category_slug = ${categorySlug}` : sql.raw('');
  const rows = await db.all(sql`
    SELECT json_extract(i18n_json, '$.en.group') AS g, COUNT(*) AS n, MIN(id) AS rep
    FROM catalog_snapshot
    WHERE service_type = 'smm' AND status = 'published' AND vendor_id = ${TG_VENDORS.smm[0]}${catSql}
      AND json_extract(i18n_json, '$.en.group') IS NOT NULL AND json_extract(i18n_json, '$.en.group') <> ''
    GROUP BY g ORDER BY n DESC, g ASC LIMIT 80`);
  const out = [];
  for (const r of rows) {
    const rep = await getSnapshotItem(r.rep);
    out.push({
      categoryEn: String(r.g),
      categoryFa: pick(rep?.i18n, 'fa', 'group') || String(r.g),
      label: pick(rep?.i18n, lang, 'group') || String(r.g),
      count: Number(r.n || 0),
    });
  }
  return out;
}
