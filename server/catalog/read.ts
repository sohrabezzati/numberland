import { db } from '../db/index.js';
import { getNumSetting } from '../lib/store.js';
import { DEFAULT_SMM_MARKUP_PERCENT } from '../lib/prosmm.js';
import { DEFAULT_DIGITAL_MARKUP_PERCENT } from '../lib/prodseller.js';
import { microsToUsd } from './normalize.js';
import { getPlatformLocales } from './glossary.js';
import type { ServiceType } from './types.js';

/** Localized text with fallback: requested locale → en → source text. */
export type I18n = Record<string, Record<string, string>>;

export function loadTranslations(entityType: string, ids: Array<string | number>): Map<string, I18n> {
  const out = new Map<string, I18n>();
  if (!ids.length) return out;
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500).map(String);
    const rows = db
      .prepare(
        `SELECT entity_id, locale, field, text FROM catalog_translations
         WHERE entity_type = ? AND entity_id IN (${chunk.map(() => '?').join(',')})`,
      )
      .all(entityType, ...chunk) as { entity_id: string; locale: string; field: string; text: string }[];
    for (const r of rows) {
      const m = out.get(r.entity_id) ?? {};
      (m[r.locale] ??= {})[r.field] = r.text;
      out.set(r.entity_id, m);
    }
  }
  return out;
}

export function pickText(i18n: I18n | undefined, lang: string, field: string, source: string | null | undefined): string {
  return i18n?.[lang]?.[field] || i18n?.en?.[field] || String(source ?? '');
}

/** AI-written product copy (tagline, detailed description, benefit bullets) in one language. */
export function productCopy(i18n: I18n | undefined, lang: string, row: Record<string, unknown>) {
  const highlights = pickText(i18n, lang, 'highlights', '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  return {
    tagline: pickText(i18n, lang, 'tagline', '') || null,
    description: pickText(i18n, lang, 'description', String(row.source_description || '')) || null,
    highlights,
  };
}

export function normLang(lang: unknown): string {
  const l = String(lang || 'fa').toLowerCase().slice(0, 5);
  return getPlatformLocales().includes(l) ? l : 'en';
}

/** Retail price in USD for one item (per 1,000 for SMM, per unit for digital). */
export function retailUsd(row: { wholesale_micros: number; retail_override_micros: number | null; markup_override_percent: number | null; vendor_markup: number | null; service_type: string }) {
  if (row.retail_override_micros && row.retail_override_micros > 0) return microsToUsd(row.retail_override_micros);
  // Only the markup settings — never decrypt secrets on the hot price path.
  const fallback =
    row.service_type === 'smm'
      ? getNumSetting('smm_markup_percent', DEFAULT_SMM_MARKUP_PERCENT, 0)
      : getNumSetting('digital_markup_percent', DEFAULT_DIGITAL_MARKUP_PERCENT, 0);
  const pct = row.markup_override_percent ?? row.vendor_markup ?? fallback;
  return Math.round(microsToUsd(row.wholesale_micros) * (1 + Number(pct) / 100) * 10000) / 10000;
}

export interface CategoryView {
  id: number;
  slug: string;
  icon: string | null;
  label: string;
  count: number;
  i18n: I18n;
}

export function listCategories(type: ServiceType, lang: string): CategoryView[] {
  const rows = db
    .prepare(
      `SELECT c.id, c.slug, c.icon, c.sort_order,
              (SELECT COUNT(*) FROM catalog_items i WHERE i.category_id = c.id AND i.status = 'published' AND i.visible = 1) AS n
       FROM categories c WHERE c.service_type = ? AND c.active = 1 ORDER BY c.sort_order, c.slug`,
    )
    .all(type) as { id: number; slug: string; icon: string | null; n: number }[];
  const tr = loadTranslations('category', rows.map((r) => r.id));
  return rows.map((r) => {
    const i18n = tr.get(String(r.id)) ?? {};
    return { id: Number(r.id), slug: r.slug, icon: r.icon, label: pickText(i18n, lang, 'name', r.slug), count: Number(r.n), i18n };
  });
}

const ITEM_COLS = `i.id, i.vendor_id, i.vendor_item_id, i.service_type, i.category_id, i.source_group, i.status,
  i.source_title, i.source_description, i.source_instructions, i.wholesale_micros, i.retail_override_micros,
  i.markup_override_percent, i.min_qty, i.max_qty, i.stock, i.attrs_json, i.featured, i.updated_at,
  c.slug AS category_slug, v.markup_percent AS vendor_markup`;

export interface ItemQuery {
  type: Exclude<ServiceType, 'numbers'>;
  category?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  inStockOnly?: boolean;
}

export function queryItems(opts: ItemQuery) {
  const pageSize = Math.max(1, Math.min(60, Number(opts.pageSize) || 18));
  const where = ['i.service_type = ?', 'i.visible = 1', opts.inStockOnly === false ? "i.status IN ('published','out_of_stock')" : "i.status = 'published'"];
  const params: (string | number)[] = [opts.type];
  if (opts.category && opts.category !== 'all') {
    where.push('c.slug = ?');
    params.push(opts.category);
  }
  const q = String(opts.q || '').trim();
  if (q) {
    const like = `%${q}%`;
    where.push(
      `(i.source_title LIKE ? OR i.source_group LIKE ? OR i.vendor_item_id = ? OR EXISTS (
         SELECT 1 FROM catalog_translations t WHERE t.entity_type = 'item' AND t.entity_id = CAST(i.id AS TEXT) AND t.text LIKE ?))`,
    );
    params.push(like, like, q, like);
  }
  const from = `FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN vendors v ON v.id = i.vendor_id WHERE ${where.join(' AND ')}`;
  const total = Number((db.prepare(`SELECT COUNT(*) n ${from}`).get(...params) as { n: number }).n);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(0, Math.min(Number(opts.page) || 0, totalPages - 1));
  const rows = db
    .prepare(`SELECT ${ITEM_COLS} ${from} ORDER BY i.featured DESC, i.wholesale_micros ASC, i.id ASC LIMIT ? OFFSET ?`)
    .all(...params, pageSize, page * pageSize) as Record<string, unknown>[];
  return { rows, total, page, totalPages };
}

export function getItemRow(id: number): Record<string, unknown> | null {
  return (
    (db
      .prepare(`SELECT ${ITEM_COLS} FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN vendors v ON v.id = i.vendor_id WHERE i.id = ?`)
      .get(id) as Record<string, unknown> | undefined) ?? null
  );
}

/** Finds the unified item behind a legacy SMM service id (ProSMM vendor). */
export function getItemByVendorRef(vendorId: string, vendorItemId: string): Record<string, unknown> | null {
  const r = db.prepare('SELECT id FROM catalog_items WHERE vendor_id = ? AND vendor_item_id = ?').get(vendorId, vendorItemId) as { id: number } | undefined;
  return r ? getItemRow(Number(r.id)) : null;
}

export function attrsOf(row: Record<string, unknown>): Record<string, unknown> {
  try {
    return JSON.parse(String(row.attrs_json || '{}'));
  } catch {
    return {};
  }
}

/** Full purchase-time text snapshot in every locale, stored on the order. */
export function titleSnapshot(row: Record<string, unknown>): string {
  const i18n = loadTranslations('item', [String(row.id)]).get(String(row.id)) ?? {};
  const snap: Record<string, string> = {};
  for (const l of getPlatformLocales()) snap[l] = pickText(i18n, l, 'title', String(row.source_title));
  return JSON.stringify(snap);
}

export function itemRetail(row: Record<string, unknown>) {
  return retailUsd({
    wholesale_micros: Number(row.wholesale_micros),
    retail_override_micros: row.retail_override_micros == null ? null : Number(row.retail_override_micros),
    markup_override_percent: row.markup_override_percent == null ? null : Number(row.markup_override_percent),
    vendor_markup: row.vendor_markup == null ? null : Number(row.vendor_markup),
    service_type: String(row.service_type),
  });
}
