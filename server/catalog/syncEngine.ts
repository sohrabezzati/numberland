import { db, runInTx } from '../db/index.js';
import { getNumSetting } from '../lib/store.js';
import { acquireLock, releaseLock } from '../lib/jobLock.js';
import { getAdapter } from './vendors/registry.js';
import { getVendor, getVendorSecrets, markVendorSync } from './vendorStore.js';
import { sanitizeItem, stableJson, type SanitizedItem } from './normalize.js';
import { categoryIdBySlug, ruleCategorySlug } from './categorize.js';
import { enqueueTranslation } from './jobs.js';
import type { NumberOffer, ServiceType } from './types.js';

const CHUNK = 200;
/** Never mass-deactivate on a feed that shrank below this share of what was live (vendor glitch). */
const MIN_FEED_RATIO = 0.5;
/** A wholesale price below this share of the previous one is held for review, not applied. */
const SUSPICIOUS_DROP_RATIO = 0.2;

export interface SyncResult {
  runId: number | null;
  vendorId: string;
  status: 'ok' | 'partial' | 'failed' | 'skipped';
  fetched: number;
  added: number;
  updated: number;
  unchanged: number;
  deactivated: number;
  reactivated: number;
  queued: number;
  alerts: number;
  error?: string;
}

interface ExistingRow {
  id: number;
  source_hash: string;
  price_hash: string;
  status: string;
  published_at: number | null;
  wholesale_micros: number;
  locked_fields_json: string;
  missing_since: number | null;
  translation_state: string;
}

const now = () => Math.floor(Date.now() / 1000);
const locks = (r: ExistingRow) => {
  try {
    return new Set<string>(JSON.parse(r.locked_fields_json || '[]'));
  } catch {
    return new Set<string>();
  }
};

/** Vendor-origin text fills gaps / refreshes older vendor text; it never replaces AI, admin or locked text. */
function upsertVendorTranslations(itemId: number, item: SanitizedItem) {
  const stmt = db.prepare(
    `INSERT INTO catalog_translations (entity_type, entity_id, locale, field, text, source_hash, origin, updated_at)
     VALUES ('item', ?, ?, ?, ?, ?, 'vendor', unixepoch())
     ON CONFLICT(entity_type, entity_id, locale, field) DO UPDATE SET
       text = excluded.text, source_hash = excluded.source_hash, updated_at = unixepoch()
     WHERE catalog_translations.locked = 0 AND catalog_translations.origin = 'vendor'`,
  );
  for (const [locale, fields] of Object.entries(item.vendorTranslations || {})) {
    for (const [field, text] of Object.entries(fields)) {
      if (text) stmt.run(String(itemId), locale, field, text, item.sourceHash);
    }
  }
}

function syncItems(vendorId: string, type: ServiceType, items: SanitizedItem[], res: SyncResult) {
  const existing = new Map<string, ExistingRow>();
  for (const r of db
    .prepare(
      `SELECT id, vendor_item_id, source_hash, price_hash, status, published_at, wholesale_micros,
              locked_fields_json, missing_since, translation_state
       FROM catalog_items WHERE vendor_id = ?`,
    )
    .all(vendorId) as unknown as Array<ExistingRow & { vendor_item_id: string }>) {
    existing.set(r.vendor_item_id, r);
  }
  const liveBefore = [...existing.values()].filter((r) => r.status === 'published' || r.status === 'draft').length;
  const seen = new Set<string>();
  const t = now();

  const insert = db.prepare(
    `INSERT INTO catalog_items
      (vendor_id, vendor_item_id, service_type, category_id, category_origin, source_group, status,
       source_title, source_description, source_instructions, source_json, source_hash, price_hash,
       wholesale_micros, currency, min_qty, max_qty, stock, attrs_json, translation_state,
       first_seen_at, last_seen_at, updated_at)
     VALUES (?, ?, ?, ?, 'rule', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
  );

  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    runInTx(() => {
      for (const it of chunk) {
        if (seen.has(it.vendorItemId)) continue;
        seen.add(it.vendorItemId);
        const row = existing.get(it.vendorItemId);
        const outOfStock = it.stock === 0;

        if (!row) {
          const cat = ruleCategorySlug(type, it);
          const info = insert.run(
            vendorId, it.vendorItemId, type, categoryIdBySlug(cat.slug), it.sourceGroup ?? null,
            outOfStock ? 'out_of_stock' : 'draft',
            it.sourceTitle, it.sourceDescription ?? null, it.sourceInstructions ?? null,
            JSON.stringify(it.raw ?? null), it.sourceHash, it.priceHash,
            Math.round(it.wholesaleMicros), it.currency || 'USD', it.minQty ?? null, it.maxQty ?? null,
            it.stock ?? null, stableJson(it.attrs || {}), t, t, t,
          );
          const id = Number(info.lastInsertRowid);
          upsertVendorTranslations(id, it);
          if (enqueueTranslation('item', String(id), it.sourceHash)) res.queued++;
          res.added++;
          continue;
        }

        const locked = locks(row);
        const sets: string[] = ['last_seen_at = ?', 'missing_since = NULL'];
        const params: unknown[] = [t];
        let changed = false;

        if (row.source_hash !== it.sourceHash) {
          sets.push('source_title = ?', 'source_description = ?', 'source_instructions = ?', 'source_group = ?', 'source_hash = ?', 'source_json = ?');
          params.push(it.sourceTitle, it.sourceDescription ?? null, it.sourceInstructions ?? null, it.sourceGroup ?? null, it.sourceHash, JSON.stringify(it.raw ?? null));
          if (row.translation_state === 'complete') sets.push("translation_state = 'partial'");
          upsertVendorTranslations(row.id, it);
          if (enqueueTranslation('item', String(row.id), it.sourceHash)) res.queued++;
          changed = true;
        }

        if (row.price_hash !== it.priceHash) {
          const suspicious =
            it.wholesaleMicros <= 0 || (row.wholesale_micros > 0 && it.wholesaleMicros < row.wholesale_micros * SUSPICIOUS_DROP_RATIO);
          if (locked.has('price')) {
            // Admin pinned the price: only refresh limits/stock/attrs.
            sets.push('min_qty = ?', 'max_qty = ?', 'stock = ?', 'attrs_json = ?');
            params.push(it.minQty ?? null, it.maxQty ?? null, it.stock ?? null, stableJson(it.attrs || {}));
          } else if (suspicious) {
            sets.push('price_alert = ?', 'stock = ?');
            params.push(`suspicious_price:${it.wholesaleMicros}`, it.stock ?? null);
            res.alerts++;
          } else {
            sets.push('wholesale_micros = ?', 'min_qty = ?', 'max_qty = ?', 'stock = ?', 'attrs_json = ?', 'price_hash = ?', 'price_alert = NULL');
            params.push(Math.round(it.wholesaleMicros), it.minQty ?? null, it.maxQty ?? null, it.stock ?? null, stableJson(it.attrs || {}), it.priceHash);
          }
          changed = true;
        }

        // Status: derived from stock/presence unless an admin pinned it.
        if (!locked.has('status')) {
          const base = row.status === 'published' || row.status === 'draft' ? row.status : row.published_at ? 'published' : 'draft';
          const next = outOfStock ? 'out_of_stock' : base;
          if (next !== row.status) {
            sets.push('status = ?');
            params.push(next);
            if (row.status === 'out_of_stock' || row.status === 'archived') res.reactivated++;
            changed = true;
          }
        }

        if (changed) {
          sets.push('updated_at = ?');
          params.push(t);
        }
        db.prepare(`UPDATE catalog_items SET ${sets.join(', ')} WHERE id = ?`).run(...(params as never[]), row.id);
        if (changed) res.updated++;
        else res.unchanged++;
      }
    });
  }

  // Disappeared items → out of stock; archived after N days. Skipped on a suspiciously small feed.
  const feedLooksComplete = items.length > 0 && items.length >= liveBefore * MIN_FEED_RATIO;
  if (!feedLooksComplete && liveBefore > 0) {
    res.status = 'partial';
    res.error = `Feed returned ${items.length} items vs ${liveBefore} live; skipped deactivation to be safe.`;
    return;
  }
  const missing = [...existing.entries()].filter(([vid, r]) => !seen.has(vid) && r.status !== 'archived');
  const archiveAfter = getNumSetting('archive_after_days', 7, 1) * 86400;
  for (let i = 0; i < missing.length; i += CHUNK) {
    runInTx(() => {
      for (const [, r] of missing.slice(i, i + CHUNK)) {
        const since = r.missing_since ?? t;
        const lockedStatus = locks(r).has('status');
        const next = lockedStatus ? r.status : t - since >= archiveAfter ? 'archived' : 'out_of_stock';
        db.prepare('UPDATE catalog_items SET status = ?, missing_since = ?, updated_at = ? WHERE id = ?').run(next, since, t, r.id);
        if (r.status !== next && (r.status === 'published' || r.status === 'draft')) res.deactivated++;
      }
    });
  }
}

function syncOffers(vendorId: string, offers: NumberOffer[], res: SyncResult) {
  const before = Number((db.prepare('SELECT COUNT(*) c FROM number_offers WHERE vendor_id = ?').get(vendorId) as { c: number }).c);
  const t = now();
  const stmt = db.prepare(
    `INSERT INTO number_offers (vendor_id, service_code, country_id, wholesale_micros, stock, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(vendor_id, service_code, country_id) DO UPDATE SET
       wholesale_micros = excluded.wholesale_micros, stock = excluded.stock, updated_at = excluded.updated_at`,
  );
  for (let i = 0; i < offers.length; i += 1000) {
    runInTx(() => {
      for (const o of offers.slice(i, i + 1000)) stmt.run(vendorId, o.serviceCode, o.countryId, Math.round(o.wholesaleMicros), o.stock, t);
    });
  }
  res.updated = offers.length;
  if (offers.length > 0 && offers.length >= before * MIN_FEED_RATIO) {
    const del = db.prepare('DELETE FROM number_offers WHERE vendor_id = ? AND updated_at < ?').run(vendorId, t);
    res.deactivated = Number(del.changes);
  } else if (before > 0) {
    res.status = 'partial';
    res.error = `Feed returned ${offers.length} offers vs ${before}; kept previous offers.`;
  }
}

/** One vendor sync, single-flight. Safe to call from the scheduler and the admin "sync now" button. */
export async function runVendorSync(vendorId: string, trigger: 'schedule' | 'manual' | 'boot' = 'manual'): Promise<SyncResult> {
  const res: SyncResult = { runId: null, vendorId, status: 'ok', fetched: 0, added: 0, updated: 0, unchanged: 0, deactivated: 0, reactivated: 0, queued: 0, alerts: 0 };
  const vendor = getVendor(vendorId);
  const adapter = vendor ? getAdapter(vendor.adapter) : null;
  if (!vendor || !adapter) return { ...res, status: 'failed', error: 'Unknown vendor or adapter.' };

  const lockName = `sync:${vendorId}`;
  if (!acquireLock(lockName, 15 * 60)) return { ...res, status: 'skipped', error: 'A sync for this vendor is already running.' };

  const started = Date.now();
  const runId = Number(
    db.prepare('INSERT INTO sync_runs (vendor_id, trigger, status) VALUES (?, ?, ?)').run(vendorId, trigger, 'running').lastInsertRowid,
  );
  res.runId = runId;
  try {
    const { apiKey, baseUrl } = getVendorSecrets(vendorId);
    if (adapter.requiresKey && !apiKey) {
      res.status = 'skipped';
      res.error = 'not_configured: no API key set for this vendor.';
    } else {
      const out = await adapter.fetchCatalog({ vendor, apiKey, baseUrl });
      if (out.offers) {
        res.fetched = out.offers.length;
        syncOffers(vendorId, out.offers, res);
      }
      if (out.items) {
        const sanitized = out.items.map(sanitizeItem);
        res.fetched += sanitized.length;
        syncItems(vendorId, vendor.kind, sanitized, res);
      }
    }
  } catch (err) {
    res.status = 'failed';
    res.error = err instanceof Error ? err.message : String(err);
    db.prepare('UPDATE sync_runs SET error_detail = ? WHERE id = ?').run(err instanceof Error ? String(err.stack || err.message).slice(0, 4000) : String(err), runId);
  } finally {
    db.prepare(
      `UPDATE sync_runs SET status = ?, finished_at = unixepoch(), duration_ms = ?, fetched = ?, added = ?, updated = ?,
         unchanged = ?, deactivated = ?, reactivated = ?, queued = ?, alerts = ?, error_summary = ? WHERE id = ?`,
    ).run(res.status, Date.now() - started, res.fetched, res.added, res.updated, res.unchanged, res.deactivated, res.reactivated, res.queued, res.alerts, res.error ?? null, runId);
    markVendorSync(vendorId, res.status);
    releaseLock(lockName);
  }
  return res;
}
