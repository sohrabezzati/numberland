import { db, runInTx } from '../db/index.js';
import { getSetting, setSetting } from '../lib/store.js';
import { sanitizeItem, stableJson, usdToMicros } from './normalize.js';
import { categoryIdBySlug, ruleCategorySlug } from './categorize.js';
import { enqueueTranslation } from './jobs.js';

/**
 * One-time move of the legacy ProSMM table (smm_services) into the unified catalog, so the
 * storefront keeps every live service across the upgrade. Hashes are computed exactly as the
 * ProSMM adapter will compute them, so the first scheduled sync re-translates nothing.
 * The legacy Persian names become vendor-origin fa text; translation jobs are queued for the rest.
 */
export function backfillLegacySmm(): number {
  if (getSetting('catalog_backfill_smm') === '1') return 0;
  const rows = db.prepare('SELECT * FROM smm_services WHERE active = 1').all() as Record<string, unknown>[];
  const already = Number((db.prepare("SELECT COUNT(*) c FROM catalog_items WHERE vendor_id = 'prosmm'").get() as { c: number }).c);
  if (already > 0 || rows.length === 0) {
    setSetting('catalog_backfill_smm', '1');
    return 0;
  }
  let n = 0;
  runInTx(() => {
    const insert = db.prepare(
      `INSERT OR IGNORE INTO catalog_items
        (vendor_id, vendor_item_id, service_type, category_id, category_origin, source_group, status, published_at,
         source_title, source_json, source_hash, price_hash, wholesale_micros, min_qty, max_qty, stock, attrs_json, translation_state)
       VALUES ('prosmm', ?, 'smm', ?, 'rule', ?, 'published', unixepoch(), ?, ?, ?, ?, ?, ?, ?, NULL, ?, 'partial')`,
    );
    const tr = db.prepare(
      `INSERT OR IGNORE INTO catalog_translations (entity_type, entity_id, locale, field, text, source_hash, origin)
       VALUES ('item', ?, 'fa', ?, ?, ?, 'vendor')`,
    );
    for (const r of rows) {
      const it = sanitizeItem({
        vendorItemId: String(r.service_id),
        sourceTitle: String(r.name_en || ''),
        sourceGroup: String(r.category_en || 'General'),
        categoryHint: String(r.category_en || ''),
        wholesaleMicros: usdToMicros(r.rate_usd),
        minQty: Number(r.min_qty || 10),
        maxQty: Number(r.max_qty || 100000),
        stock: null,
        attrs: { type: String(r.type || 'Default'), refill: Boolean(r.refill), cancel: Boolean(r.cancel) },
        raw: r,
      });
      const cat = ruleCategorySlug('smm', it);
      const info = insert.run(
        it.vendorItemId, categoryIdBySlug(cat.slug), it.sourceGroup, it.sourceTitle, JSON.stringify(r), it.sourceHash, it.priceHash,
        it.wholesaleMicros, it.minQty ?? null, it.maxQty ?? null, stableJson(it.attrs || {}),
      );
      if (!info.changes) continue;
      const id = String(info.lastInsertRowid);
      if (r.name_fa) tr.run(id, 'title', String(r.name_fa), it.sourceHash);
      if (r.category_fa) tr.run(id, 'group', String(r.category_fa), it.sourceHash);
      enqueueTranslation('item', id, it.sourceHash);
      n++;
    }
  });
  setSetting('catalog_backfill_smm', '1');
  if (n) console.log(`[catalog] backfilled ${n} legacy SMM services into the unified catalog`);
  return n;
}
