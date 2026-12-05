import { Hono } from 'hono';
import { db, runInTx } from '../../db/index.js';
import { getNumSetting, getSetting, setSetting } from '../../lib/store.js';
import { maskSecret } from '../../lib/secrets.js';
import { ADAPTERS, getAdapter } from '../../catalog/vendors/registry.js';
import { getVendor, getVendorSecrets, listVendors, setVendorApiKey } from '../../catalog/vendorStore.js';
import { runningVendors, syncNow, autoPublishPass, aiActive } from '../../catalog/scheduler.js';
import { getPlatformLocales, invalidateGlossary, listGlossary } from '../../catalog/glossary.js';
import { invalidateCategoryCache } from '../../catalog/categorize.js';
import { enqueueTranslation, requeueTranslation } from '../../catalog/jobs.js';
import { refreshItemState, runTranslationPass, workerStatus } from '../../catalog/translationWorker.js';
import { geminiSettings, requestsToday, testGemini } from '../../catalog/gemini/client.js';
import { itemRetail, loadTranslations } from '../../catalog/read.js';
import { textHash } from '../../catalog/normalize.js';
import { type AdminEnv, auditFrom, ownerOnly } from '../auth.js';

export const catalogAdminRoutes = new Hono<AdminEnv>();

const count = (sql: string, ...p: (string | number)[]) => Number((db.prepare(sql).get(...p) as { n: number }).n);
const json = (v: unknown, fb: unknown = null) => {
  try {
    return v ? JSON.parse(String(v)) : fb;
  } catch {
    return fb;
  }
};

// ======================= Vendors & sync =======================

function vendorView(id: string) {
  const v = getVendor(id)!;
  const { apiKey, baseUrl } = getVendorSecrets(id);
  const { apiKeySetting: _a, baseUrlSetting: _b, ...publicConfig } = v.config as Record<string, unknown>;
  return {
    ...v,
    config: publicConfig,
    apiKeyMasked: maskSecret(apiKey),
    baseUrl,
    running: runningVendors().includes(id),
    items: count('SELECT COUNT(*) n FROM catalog_items WHERE vendor_id = ?', id),
    published: count("SELECT COUNT(*) n FROM catalog_items WHERE vendor_id = ? AND status = 'published'", id),
    offers: count('SELECT COUNT(*) n FROM number_offers WHERE vendor_id = ?', id),
  };
}

catalogAdminRoutes.get('/vendors', (c) =>
  c.json({
    vendors: listVendors().map((v) => vendorView(v.id)),
    adapters: Object.values(ADAPTERS).map((a) => ({ id: a.id, kind: a.kind, label: a.label, requiresKey: a.requiresKey })),
  }),
);

catalogAdminRoutes.post('/vendors', ownerOnly, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const id = String(b.id || '').trim().toLowerCase();
  const adapter = getAdapter(String(b.adapter || ''));
  if (!/^[a-z][a-z0-9_-]{1,30}$/.test(id)) return c.json({ error: 'Vendor id: 2–31 chars, a–z, 0–9, _ or -.' }, 400);
  if (!adapter) return c.json({ error: 'Unknown adapter.' }, 400);
  if (getVendor(id)) return c.json({ error: 'A vendor with this id already exists.' }, 409);
  const baseUrl = String(b.baseUrl || '').trim();
  if (baseUrl && !/^https:\/\//.test(baseUrl)) return c.json({ error: 'API URL must start with https://' }, 400);
  db.prepare(
    `INSERT INTO vendors (id, kind, adapter, name, enabled, base_url, markup_percent, publish_mode, sync_interval_sec, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM vendors))`,
  ).run(
    id, adapter.kind, adapter.id, String(b.name || id).slice(0, 80), b.enabled === false ? 0 : 1, baseUrl || null,
    b.markupPercent === '' || b.markupPercent == null ? null : Number(b.markupPercent),
    b.publishMode === 'review' ? 'review' : 'auto',
    b.syncIntervalSec ? Math.max(60, Number(b.syncIntervalSec)) : null,
  );
  if (b.apiKey) setVendorApiKey(id, String(b.apiKey).trim());
  auditFrom(c, 'vendor.create', { targetType: 'vendor', targetId: id, after: { ...b, apiKey: b.apiKey ? 'set' : undefined } });
  return c.json({ ok: true, vendor: vendorView(id) });
});

catalogAdminRoutes.patch('/vendors/:id', async (c) => {
  const id = String(c.req.param('id'));
  const before = getVendor(id);
  if (!before) return c.json({ error: 'Vendor not found.' }, 404);
  const b = await c.req.json().catch(() => ({}));
  const isOwner = c.get('admin').role === 'owner';
  // Keys, URLs and pricing are owner-only; staff may pause/resume and trigger syncs.
  if (!isOwner && (b.apiKey !== undefined || b.baseUrl !== undefined || b.markupPercent !== undefined || b.publishMode !== undefined)) {
    return c.json({ error: 'Only the owner can change vendor keys, URLs or pricing.', code: 'OWNER_ONLY' }, 403);
  }
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (b.name !== undefined) sets.push('name = ?'), params.push(String(b.name).slice(0, 80));
  if (b.enabled !== undefined) sets.push('enabled = ?'), params.push(b.enabled ? 1 : 0);
  if (b.baseUrl !== undefined) {
    const u = String(b.baseUrl || '').trim();
    if (u && !/^https:\/\//.test(u)) return c.json({ error: 'API URL must start with https://' }, 400);
    sets.push('base_url = ?'), params.push(u || null);
  }
  if (b.markupPercent !== undefined) sets.push('markup_percent = ?'), params.push(b.markupPercent === '' || b.markupPercent === null ? null : Math.max(0, Math.min(500, Number(b.markupPercent))));
  if (b.publishMode !== undefined) sets.push('publish_mode = ?'), params.push(b.publishMode === 'review' ? 'review' : 'auto');
  if (b.syncIntervalSec !== undefined) sets.push('sync_interval_sec = ?'), params.push(b.syncIntervalSec ? Math.max(60, Number(b.syncIntervalSec)) : null);
  if (sets.length) db.prepare(`UPDATE vendors SET ${sets.join(', ')}, updated_at = unixepoch() WHERE id = ?`).run(...params, id);
  if (b.apiKey) setVendorApiKey(id, String(b.apiKey).trim());
  auditFrom(c, 'vendor.update', {
    targetType: 'vendor',
    targetId: id,
    before: { name: before.name, enabled: before.enabled, baseUrl: before.baseUrl, markupPercent: before.markupPercent, publishMode: before.publishMode, syncIntervalSec: before.syncIntervalSec },
    after: { ...b, apiKey: b.apiKey ? 'changed' : undefined },
  });
  return c.json({ ok: true, vendor: vendorView(id) });
});

catalogAdminRoutes.delete('/vendors/:id', ownerOnly, (c) => {
  const id = String(c.req.param('id'));
  if (['prosmm', 'prodseller', 'herosms'].includes(id)) return c.json({ error: 'Built-in vendors can be disabled, not deleted.' }, 400);
  if (!getVendor(id)) return c.json({ error: 'Vendor not found.' }, 404);
  // Items are archived, not deleted: historical orders keep pointing at them.
  db.prepare("UPDATE catalog_items SET status = 'archived', updated_at = unixepoch() WHERE vendor_id = ?").run(id);
  db.prepare('DELETE FROM number_offers WHERE vendor_id = ?').run(id);
  db.prepare('DELETE FROM vendors WHERE id = ?').run(id);
  auditFrom(c, 'vendor.delete', { targetType: 'vendor', targetId: id });
  return c.json({ ok: true });
});

catalogAdminRoutes.post('/vendors/:id/test', async (c) => {
  const v = getVendor(c.req.param('id'));
  const a = v && getAdapter(v.adapter);
  if (!v || !a) return c.json({ error: 'Vendor not found.' }, 404);
  const started = Date.now();
  const { apiKey, baseUrl } = getVendorSecrets(v.id);
  const r = await a.testConnection({ vendor: v, apiKey, baseUrl }).catch((e: Error) => ({ ok: false, error: e.message }));
  return c.json({ ...r, latencyMs: Date.now() - started });
});

catalogAdminRoutes.post('/vendors/:id/sync', async (c) => {
  const id = String(c.req.param('id'));
  if (!getVendor(id)) return c.json({ error: 'Vendor not found.' }, 404);
  auditFrom(c, 'sync.manual', { targetType: 'vendor', targetId: id });
  const [r] = await syncNow(id);
  return c.json(r);
});

catalogAdminRoutes.post('/sync', async (c) => {
  auditFrom(c, 'sync.manual_all');
  return c.json({ results: await syncNow() });
});

catalogAdminRoutes.get('/sync/runs', (c) => {
  const vendor = c.req.query('vendor');
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const where = vendor ? 'WHERE vendor_id = ?' : '';
  const p = vendor ? [vendor] : [];
  const rows = db.prepare(`SELECT * FROM sync_runs ${where} ORDER BY id DESC LIMIT 30 OFFSET ?`).all(...p, page * 30) as Record<string, unknown>[];
  return c.json({
    runs: rows.map(({ error_detail: _d, ...r }) => r),
    total: count(`SELECT COUNT(*) n FROM sync_runs ${where}`, ...p),
    page,
  });
});

catalogAdminRoutes.get('/sync/runs/:id', (c) => {
  const r = db.prepare('SELECT * FROM sync_runs WHERE id = ?').get(Number(c.req.param('id')));
  return r ? c.json({ run: r }) : c.json({ error: 'Not found.' }, 404);
});

catalogAdminRoutes.get('/scheduler', (c) =>
  c.json({
    intervalSec: getNumSetting('sync_interval_sec', 300, 60),
    paused: getSetting('sync_paused') === '1',
    archiveAfterDays: getNumSetting('archive_after_days', 7, 1),
    priceTolerancePercent: getNumSetting('digital_price_tolerance_percent', 3, 0),
    running: runningVendors(),
  }),
);

catalogAdminRoutes.patch('/scheduler', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const isOwner = c.get('admin').role === 'owner';
  if (!isOwner && (b.intervalSec !== undefined || b.archiveAfterDays !== undefined || b.priceTolerancePercent !== undefined)) {
    return c.json({ error: 'Only the owner can change scheduler settings.', code: 'OWNER_ONLY' }, 403);
  }
  if (b.paused !== undefined) setSetting('sync_paused', b.paused ? '1' : '0');
  if (b.intervalSec !== undefined) setSetting('sync_interval_sec', String(Math.max(60, Math.min(86400, Number(b.intervalSec) || 300))));
  if (b.archiveAfterDays !== undefined) setSetting('archive_after_days', String(Math.max(1, Math.min(90, Number(b.archiveAfterDays) || 7))));
  if (b.priceTolerancePercent !== undefined) setSetting('digital_price_tolerance_percent', String(Math.max(0, Math.min(50, Number(b.priceTolerancePercent) || 0))));
  auditFrom(c, 'scheduler.update', { after: b });
  return c.json({ ok: true });
});

// ======================= AI translation =======================

catalogAdminRoutes.get('/ai/settings', (c) => {
  const s = geminiSettings();
  return c.json({
    enabled: s.enabled,
    active: aiActive(),
    apiKeyMasked: maskSecret(s.apiKey),
    model: s.model,
    temperature: s.temperature,
    timeoutSec: s.timeoutMs / 1000,
    rpm: s.rpm,
    dailyCap: s.dailyCap,
    batchSize: s.batchSize,
    concurrency: s.concurrency,
    customInstructions: s.customInstructions,
    locales: getPlatformLocales(),
    requestsToday: requestsToday(),
    worker: workerStatus(),
  });
});

catalogAdminRoutes.patch('/ai/settings', ownerOnly, async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const num = (v: unknown, min: number, max: number) => String(Math.max(min, Math.min(max, Number(v))));
  if (b.enabled !== undefined) setSetting('ai_enabled', b.enabled ? '1' : '0');
  if (b.apiKey) setSetting('gemini_api_key', String(b.apiKey).trim());
  if (b.model) setSetting('ai_model', String(b.model).trim().replace(/^models\//, '').slice(0, 80));
  if (b.temperature !== undefined) setSetting('ai_temperature', num(b.temperature, 0, 1));
  if (b.timeoutSec !== undefined) setSetting('ai_timeout_sec', num(b.timeoutSec, 5, 300));
  if (b.rpm !== undefined) setSetting('ai_rpm', num(b.rpm, 1, 2000));
  if (b.dailyCap !== undefined) setSetting('ai_daily_request_cap', num(b.dailyCap, 1, 1_000_000));
  if (b.batchSize !== undefined) setSetting('ai_batch_size', num(b.batchSize, 1, 50));
  if (b.concurrency !== undefined) setSetting('ai_concurrency', num(b.concurrency, 1, 4));
  if (b.customInstructions !== undefined) setSetting('ai_custom_instructions', String(b.customInstructions).slice(0, 4000));
  if (b.locales !== undefined) {
    const list = String(Array.isArray(b.locales) ? b.locales.join(',') : b.locales)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => /^[a-z]{2,3}$/.test(s));
    if (!list.includes('en')) return c.json({ error: 'English (en) must stay enabled.' }, 400);
    setSetting('platform_locales', [...new Set(list)].join(','));
  }
  auditFrom(c, 'ai.settings', { after: { ...b, apiKey: b.apiKey ? 'changed' : undefined } });
  return c.json({ ok: true });
});

catalogAdminRoutes.post('/ai/test', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  return c.json(await testGemini(b.model ? String(b.model) : undefined));
});

catalogAdminRoutes.get('/ai/queue', (c) => {
  const status = c.req.query('status') || 'failed';
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const counts = Object.fromEntries(
    (db.prepare('SELECT status, COUNT(*) n FROM translation_jobs GROUP BY status').all() as { status: string; n: number }[]).map((r) => [r.status, Number(r.n)]),
  );
  const rows = db
    .prepare(
      `SELECT j.*, i.source_title, i.service_type, i.vendor_id FROM translation_jobs j
       LEFT JOIN catalog_items i ON j.entity_type = 'item' AND i.id = CAST(j.entity_id AS INTEGER)
       WHERE j.status = ? ORDER BY j.updated_at DESC LIMIT 50 OFFSET ?`,
    )
    .all(status, page * 50);
  return c.json({ counts, jobs: rows, page, itemStates: Object.fromEntries((db.prepare('SELECT translation_state s, COUNT(*) n FROM catalog_items GROUP BY 1').all() as { s: string; n: number }[]).map((r) => [r.s, Number(r.n)])) });
});

catalogAdminRoutes.post('/ai/queue/retry-failed', (c) => {
  const r = db.prepare("UPDATE translation_jobs SET status = 'pending', attempts = 0, next_attempt_at = 0, last_error = NULL, updated_at = unixepoch() WHERE status = 'failed'").run();
  db.prepare("UPDATE catalog_items SET translation_state = 'pending' WHERE translation_state = 'failed'").run();
  auditFrom(c, 'ai.retry_failed', { after: { jobs: Number(r.changes) } });
  return c.json({ ok: true, requeued: Number(r.changes) });
});

catalogAdminRoutes.post('/ai/process-now', async (c) => {
  if (!aiActive()) return c.json({ error: 'AI translation is off or has no API key.' }, 400);
  return c.json(await runTranslationPass());
});

/** Re-translate selected items (optionally with a different model, e.g. a Pro model). */
catalogAdminRoutes.post('/ai/retranslate', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const ids: number[] = Array.isArray(b.ids) ? b.ids.map(Number).filter((n: number) => n > 0).slice(0, 5000) : [];
  if (!ids.length) return c.json({ error: 'No items selected.' }, 400);
  const model = b.model ? String(b.model).slice(0, 80) : null;
  let n = 0;
  runInTx(() => {
    for (const id of ids) {
      const r = db.prepare('SELECT source_hash FROM catalog_items WHERE id = ?').get(id) as { source_hash: string } | undefined;
      if (!r) continue;
      // Drop non-locked AI text's freshness so every unlocked cell is regenerated.
      db.prepare("UPDATE catalog_translations SET source_hash = NULL WHERE entity_type = 'item' AND entity_id = ? AND locked = 0 AND origin <> 'admin'").run(String(id));
      requeueTranslation('item', String(id), r.source_hash, model);
      n++;
    }
  });
  auditFrom(c, 'ai.retranslate', { after: { count: n, model } });
  return c.json({ ok: true, queued: n });
});

catalogAdminRoutes.get('/ai/usage', (c) => {
  const rows = db.prepare('SELECT * FROM ai_usage ORDER BY day DESC, model LIMIT 120').all();
  return c.json({ usage: rows, requestsToday: requestsToday(), dailyCap: geminiSettings().dailyCap });
});

catalogAdminRoutes.get('/ai/glossary', (c) => c.json({ terms: listGlossary() }));

catalogAdminRoutes.post('/ai/glossary', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const term = String(b.term || '').trim();
  if (term.length < 2) return c.json({ error: 'Term is required.' }, 400);
  try {
    db.prepare('INSERT INTO glossary_terms (term, kind, locale_forms_json, case_sensitive, note) VALUES (?, ?, ?, ?, ?)').run(
      term.slice(0, 80),
      b.kind === 'strip' ? 'strip' : 'protect',
      JSON.stringify(b.localeForms && typeof b.localeForms === 'object' ? b.localeForms : {}),
      b.caseSensitive ? 1 : 0,
      b.note ? String(b.note).slice(0, 200) : null,
    );
  } catch {
    return c.json({ error: 'This term already exists.' }, 409);
  }
  invalidateGlossary();
  auditFrom(c, 'glossary.create', { after: b });
  return c.json({ ok: true });
});

catalogAdminRoutes.patch('/ai/glossary/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json().catch(() => ({}));
  if (b.localeForms !== undefined) db.prepare('UPDATE glossary_terms SET locale_forms_json = ? WHERE id = ?').run(JSON.stringify(b.localeForms || {}), id);
  if (b.kind !== undefined) db.prepare('UPDATE glossary_terms SET kind = ? WHERE id = ?').run(b.kind === 'strip' ? 'strip' : 'protect', id);
  if (b.note !== undefined) db.prepare('UPDATE glossary_terms SET note = ? WHERE id = ?').run(b.note ? String(b.note).slice(0, 200) : null, id);
  if (b.caseSensitive !== undefined) db.prepare('UPDATE glossary_terms SET case_sensitive = ? WHERE id = ?').run(b.caseSensitive ? 1 : 0, id);
  invalidateGlossary();
  auditFrom(c, 'glossary.update', { targetType: 'glossary', targetId: id, after: b });
  return c.json({ ok: true });
});

catalogAdminRoutes.delete('/ai/glossary/:id', (c) => {
  const id = Number(c.req.param('id'));
  db.prepare('DELETE FROM glossary_terms WHERE id = ?').run(id);
  invalidateGlossary();
  auditFrom(c, 'glossary.delete', { targetType: 'glossary', targetId: id });
  return c.json({ ok: true });
});

// ======================= Catalog items =======================

catalogAdminRoutes.get('/catalog/items', (c) => {
  const q = c.req.query();
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q.vendor) where.push('i.vendor_id = ?'), params.push(q.vendor);
  if (q.type) where.push('i.service_type = ?'), params.push(q.type);
  if (q.category) where.push('c.slug = ?'), params.push(q.category);
  if (q.status) where.push('i.status = ?'), params.push(q.status);
  if (q.tstate) where.push('i.translation_state = ?'), params.push(q.tstate);
  if (q.alert === '1') where.push('i.price_alert IS NOT NULL');
  if (q.q) {
    where.push(`(i.source_title LIKE ? OR i.vendor_item_id = ? OR CAST(i.id AS TEXT) = ? OR EXISTS (SELECT 1 FROM catalog_translations t WHERE t.entity_type='item' AND t.entity_id = CAST(i.id AS TEXT) AND t.text LIKE ?))`);
    params.push(`%${q.q}%`, q.q, q.q, `%${q.q}%`);
  }
  const page = Math.max(0, Number(q.page) || 0);
  const pageSize = Math.max(10, Math.min(100, Number(q.pageSize) || 30));
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = `FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN vendors v ON v.id = i.vendor_id ${w}`;
  const total = count(`SELECT COUNT(*) n ${from}`, ...params);
  const rows = db
    .prepare(
      `SELECT i.*, c.slug AS category_slug, v.markup_percent AS vendor_markup, v.name AS vendor_name ${from}
       ORDER BY i.updated_at DESC, i.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, page * pageSize) as Record<string, unknown>[];
  const tr = loadTranslations('item', rows.map((r) => String(r.id)));
  return c.json({
    items: rows.map((r) => ({
      id: Number(r.id),
      vendorId: String(r.vendor_id),
      vendorName: String(r.vendor_name || r.vendor_id),
      vendorItemId: String(r.vendor_item_id),
      type: String(r.service_type),
      category: r.category_slug ? String(r.category_slug) : null,
      categoryOrigin: String(r.category_origin),
      status: String(r.status),
      translationState: String(r.translation_state),
      sourceTitle: String(r.source_title),
      titles: Object.fromEntries(Object.entries(tr.get(String(r.id)) || {}).map(([l, f]) => [l, f.title || ''])),
      wholesaleUsd: Number(r.wholesale_micros) / 1e6,
      retailUsd: itemRetail(r),
      stock: r.stock == null ? null : Number(r.stock),
      featured: Boolean(r.featured),
      visible: Boolean(r.visible),
      locked: json(r.locked_fields_json, []),
      priceAlert: r.price_alert ? String(r.price_alert) : null,
      updatedAt: Number(r.updated_at),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

catalogAdminRoutes.get('/catalog/items/:id', (c) => {
  const id = Number(c.req.param('id'));
  const r = db
    .prepare(
      `SELECT i.*, c.slug AS category_slug, v.markup_percent AS vendor_markup, v.name AS vendor_name FROM catalog_items i
       LEFT JOIN categories c ON c.id = i.category_id LEFT JOIN vendors v ON v.id = i.vendor_id WHERE i.id = ?`,
    )
    .get(id) as Record<string, unknown> | undefined;
  if (!r) return c.json({ error: 'Not found.' }, 404);
  const translations = db
    .prepare("SELECT locale, field, text, origin, locked, model, source_hash, updated_at FROM catalog_translations WHERE entity_type = 'item' AND entity_id = ?")
    .all(String(id)) as Record<string, unknown>[];
  const job = db.prepare("SELECT * FROM translation_jobs WHERE entity_type = 'item' AND entity_id = ? ORDER BY id DESC LIMIT 1").get(String(id));
  return c.json({
    item: {
      ...r,
      source_json: json(r.source_json),
      attrs: json(r.attrs_json, {}),
      locked: json(r.locked_fields_json, []),
      retailUsd: itemRetail(r),
      wholesaleUsd: Number(r.wholesale_micros) / 1e6,
    },
    translations: translations.map((t) => ({ ...t, current: t.origin === 'admin' || Boolean(t.locked) || t.source_hash === r.source_hash })),
    job,
    locales: getPlatformLocales(),
    categories: db.prepare('SELECT id, slug FROM categories WHERE service_type = ? ORDER BY sort_order').all(String(r.service_type)),
  });
});

const LOCKABLE = new Set(['category', 'price', 'status', 'featured', 'visible']);

catalogAdminRoutes.patch('/catalog/items/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const before = db.prepare('SELECT * FROM catalog_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!before) return c.json({ error: 'Not found.' }, 404);
  const b = await c.req.json().catch(() => ({}));
  const isOwner = c.get('admin').role === 'owner';
  if (!isOwner && (b.retailOverrideUsd !== undefined || b.markupOverridePercent !== undefined)) {
    return c.json({ error: 'Only the owner can change prices.', code: 'OWNER_ONLY' }, 403);
  }
  const locked = new Set<string>(json(before.locked_fields_json, []));
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  if (b.categoryId !== undefined) {
    sets.push("category_id = ?, category_origin = 'admin'"), params.push(Number(b.categoryId) || null);
    locked.add('category');
  }
  if (b.status !== undefined && ['draft', 'published', 'out_of_stock', 'archived'].includes(b.status)) {
    sets.push('status = ?', 'published_at = CASE WHEN ? = \'published\' THEN COALESCE(published_at, unixepoch()) ELSE published_at END');
    params.push(b.status, b.status);
    locked.add('status');
  }
  if (b.featured !== undefined) sets.push('featured = ?'), params.push(b.featured ? 1 : 0), locked.add('featured');
  if (b.visible !== undefined) sets.push('visible = ?'), params.push(b.visible ? 1 : 0), locked.add('visible');
  if (b.retailOverrideUsd !== undefined) {
    const v = b.retailOverrideUsd === null || b.retailOverrideUsd === '' ? null : Math.round(Number(b.retailOverrideUsd) * 1e6);
    if (v !== null && (!Number.isFinite(v) || v <= 0)) return c.json({ error: 'Invalid price.' }, 400);
    if (v !== null && v < Number(before.wholesale_micros)) return c.json({ error: 'Retail price cannot be below the wholesale cost.' }, 400);
    sets.push('retail_override_micros = ?'), params.push(v);
  }
  if (b.markupOverridePercent !== undefined) {
    sets.push('markup_override_percent = ?'), params.push(b.markupOverridePercent === null || b.markupOverridePercent === '' ? null : Math.max(0, Math.min(500, Number(b.markupOverridePercent))));
  }
  if (b.clearPriceAlert) sets.push('price_alert = NULL');
  if (Array.isArray(b.locked)) {
    locked.clear();
    for (const f of b.locked) if (LOCKABLE.has(String(f))) locked.add(String(f));
  }
  sets.push('locked_fields_json = ?'), params.push(JSON.stringify([...locked]));
  db.prepare(`UPDATE catalog_items SET ${sets.join(', ')}, updated_at = unixepoch() WHERE id = ?`).run(...params, id);
  auditFrom(c, 'catalog.item.update', { targetType: 'item', targetId: id, before: { status: before.status, category_id: before.category_id, featured: before.featured, visible: before.visible, retail_override_micros: before.retail_override_micros, markup_override_percent: before.markup_override_percent, locked: before.locked_fields_json }, after: b });
  return c.json({ ok: true });
});

/** Admin edit of one locale. Auto-locks the edited cells so AI never overwrites them. */
catalogAdminRoutes.put('/catalog/items/:id/translations/:locale', async (c) => {
  const id = Number(c.req.param('id'));
  const locale = c.req.param('locale');
  if (!getPlatformLocales().includes(locale)) return c.json({ error: 'Unknown locale.' }, 400);
  const item = db.prepare('SELECT source_hash FROM catalog_items WHERE id = ?').get(id) as { source_hash: string } | undefined;
  if (!item) return c.json({ error: 'Not found.' }, 404);
  const b = await c.req.json().catch(() => ({}));
  const fields = (b.fields && typeof b.fields === 'object' ? b.fields : {}) as Record<string, unknown>;
  const lock = b.lock !== false;
  runInTx(() => {
    for (const [f, v] of Object.entries(fields)) {
      if (!['title', 'tagline', 'description', 'highlights', 'instructions', 'group'].includes(f)) continue;
      const text = String(v ?? '').trim();
      if (!text) {
        db.prepare("DELETE FROM catalog_translations WHERE entity_type='item' AND entity_id = ? AND locale = ? AND field = ?").run(String(id), locale, f);
        continue;
      }
      db.prepare(
        `INSERT INTO catalog_translations (entity_type, entity_id, locale, field, text, source_hash, origin, locked, updated_at)
         VALUES ('item', ?, ?, ?, ?, ?, 'admin', ?, unixepoch())
         ON CONFLICT(entity_type, entity_id, locale, field) DO UPDATE SET text = excluded.text, source_hash = excluded.source_hash,
           origin = 'admin', locked = excluded.locked, updated_at = unixepoch()`,
      ).run(String(id), locale, f, text.slice(0, 4000), item.source_hash, lock ? 1 : 0);
    }
    if (Array.isArray(b.unlock)) {
      for (const f of b.unlock) {
        db.prepare("UPDATE catalog_translations SET locked = 0, origin = 'ai', source_hash = NULL WHERE entity_type='item' AND entity_id = ? AND locale = ? AND field = ?").run(String(id), locale, String(f));
      }
      enqueueTranslation('item', String(id), item.source_hash, 5);
    }
    db.prepare('UPDATE catalog_items SET updated_at = unixepoch() WHERE id = ?').run(id);
  });
  refreshItemState(id);
  autoPublishPass();
  auditFrom(c, 'catalog.translation.edit', { targetType: 'item', targetId: `${id}:${locale}`, after: { fields, lock, unlock: b.unlock } });
  return c.json({ ok: true });
});

catalogAdminRoutes.post('/catalog/items/bulk', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const ids: number[] = Array.isArray(b.ids) ? b.ids.map(Number).filter((n: number) => n > 0).slice(0, 5000) : [];
  const action = String(b.action || '');
  if (!ids.length) return c.json({ error: 'No items selected.' }, 400);
  let n = 0;
  runInTx(() => {
    for (const id of ids) {
      const r = db.prepare('SELECT locked_fields_json, source_hash FROM catalog_items WHERE id = ?').get(id) as { locked_fields_json: string; source_hash: string } | undefined;
      if (!r) continue;
      const locked = new Set<string>(json(r.locked_fields_json, []));
      if (action === 'publish' || action === 'unpublish' || action === 'archive') {
        const st = action === 'publish' ? 'published' : action === 'archive' ? 'archived' : 'draft';
        locked.add('status');
        db.prepare("UPDATE catalog_items SET status = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, unixepoch()) ELSE published_at END, locked_fields_json = ?, updated_at = unixepoch() WHERE id = ?").run(st, st, JSON.stringify([...locked]), id);
      } else if (action === 'recategorize' && b.categoryId) {
        locked.add('category');
        db.prepare("UPDATE catalog_items SET category_id = ?, category_origin = 'admin', locked_fields_json = ?, updated_at = unixepoch() WHERE id = ?").run(Number(b.categoryId), JSON.stringify([...locked]), id);
      } else if (action === 'retranslate') {
        db.prepare("UPDATE catalog_translations SET source_hash = NULL WHERE entity_type = 'item' AND entity_id = ? AND locked = 0 AND origin <> 'admin'").run(String(id));
        requeueTranslation('item', String(id), r.source_hash, b.model ? String(b.model) : null);
      } else if (action === 'feature' || action === 'unfeature') {
        locked.add('featured');
        db.prepare('UPDATE catalog_items SET featured = ?, locked_fields_json = ?, updated_at = unixepoch() WHERE id = ?').run(action === 'feature' ? 1 : 0, JSON.stringify([...locked]), id);
      } else if (action === 'unlock') {
        db.prepare("UPDATE catalog_items SET locked_fields_json = '[]', updated_at = unixepoch() WHERE id = ?").run(id);
      } else if (action === 'clear_alert') {
        db.prepare('UPDATE catalog_items SET price_alert = NULL, updated_at = unixepoch() WHERE id = ?').run(id);
      } else {
        continue;
      }
      n++;
    }
  });
  auditFrom(c, `catalog.bulk.${action}`, { after: { count: n, ids: ids.slice(0, 50), categoryId: b.categoryId } });
  return c.json({ ok: true, affected: n });
});

// ======================= Categories =======================

catalogAdminRoutes.get('/catalog/categories', (c) => {
  const type = c.req.query('type');
  const rows = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM catalog_items i WHERE i.category_id = c.id AND i.status = 'published') AS published
       FROM categories c ${type ? 'WHERE c.service_type = ?' : ''} ORDER BY c.service_type, c.sort_order, c.slug`,
    )
    .all(...(type ? [type] : [])) as Record<string, unknown>[];
  const tr = loadTranslations('category', rows.map((r) => String(r.id)));
  return c.json({
    categories: rows.map((r) => ({
      ...r,
      names: Object.fromEntries(Object.entries(tr.get(String(r.id)) || {}).map(([l, f]) => [l, f.name || ''])),
    })),
    locales: getPlatformLocales(),
  });
});

function saveCategoryNames(id: number, names: Record<string, unknown>) {
  for (const [l, v] of Object.entries(names || {})) {
    const text = String(v ?? '').trim();
    if (!text || !getPlatformLocales().includes(l)) continue;
    db.prepare(
      `INSERT INTO catalog_translations (entity_type, entity_id, locale, field, text, origin, locked) VALUES ('category', ?, ?, 'name', ?, 'admin', 1)
       ON CONFLICT(entity_type, entity_id, locale, field) DO UPDATE SET text = excluded.text, origin = 'admin', locked = 1, updated_at = unixepoch()`,
    ).run(String(id), l, text.slice(0, 120));
  }
}

catalogAdminRoutes.post('/catalog/categories', async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const type = b.serviceType === 'digital' ? 'digital' : 'smm';
  const slug = `${type}-${String(b.slug || '').trim().toLowerCase().replace(/^(smm|digital)-/, '').replace(/[^a-z0-9-]/g, '-')}`.replace(/-+$/, '');
  if (slug.length < type.length + 3) return c.json({ error: 'A slug is required.' }, 400);
  if (!b.names?.en) return c.json({ error: 'An English name is required.' }, 400);
  let id: number;
  try {
    id = Number(
      db.prepare("INSERT INTO categories (slug, service_type, icon, sort_order, origin) VALUES (?, ?, ?, ?, 'admin')").run(slug, type, b.icon ? String(b.icon) : null, Number(b.sortOrder) || 50).lastInsertRowid,
    );
  } catch {
    return c.json({ error: 'This slug already exists.' }, 409);
  }
  saveCategoryNames(id, b.names);
  // Fill the locales the admin left empty via the translation engine.
  const missing = getPlatformLocales().filter((l) => !String(b.names?.[l] || '').trim());
  if (missing.length) enqueueTranslation('category', String(id), textHash({ name: String(b.names.en) }), 5);
  invalidateCategoryCache();
  auditFrom(c, 'category.create', { targetType: 'category', targetId: id, after: b });
  return c.json({ ok: true, id, slug });
});

catalogAdminRoutes.patch('/catalog/categories/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const b = await c.req.json().catch(() => ({}));
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id)) return c.json({ error: 'Not found.' }, 404);
  if (b.icon !== undefined) db.prepare('UPDATE categories SET icon = ?, updated_at = unixepoch() WHERE id = ?').run(b.icon ? String(b.icon) : null, id);
  if (b.sortOrder !== undefined) db.prepare('UPDATE categories SET sort_order = ?, updated_at = unixepoch() WHERE id = ?').run(Number(b.sortOrder) || 0, id);
  if (b.active !== undefined) db.prepare('UPDATE categories SET active = ?, updated_at = unixepoch() WHERE id = ?').run(b.active ? 1 : 0, id);
  if (b.names) saveCategoryNames(id, b.names);
  // Category text/visibility changes must reach the Telegram snapshot: touch its items.
  db.prepare('UPDATE catalog_items SET updated_at = unixepoch() WHERE category_id = ?').run(id);
  invalidateCategoryCache();
  auditFrom(c, 'category.update', { targetType: 'category', targetId: id, after: b });
  return c.json({ ok: true });
});

catalogAdminRoutes.delete('/catalog/categories/:id', (c) => {
  const id = Number(c.req.param('id'));
  const cat = db.prepare('SELECT slug, service_type FROM categories WHERE id = ?').get(id) as { slug: string; service_type: string } | undefined;
  if (!cat) return c.json({ error: 'Not found.' }, 404);
  if (cat.slug.endsWith('-other')) return c.json({ error: 'The fallback category cannot be deleted.' }, 400);
  const fallback = db.prepare('SELECT id FROM categories WHERE slug = ?').get(`${cat.service_type}-other`) as { id: number } | undefined;
  runInTx(() => {
    db.prepare("UPDATE catalog_items SET category_id = ?, category_origin = 'rule', updated_at = unixepoch() WHERE category_id = ?").run(fallback?.id ?? null, id);
    db.prepare("DELETE FROM catalog_translations WHERE entity_type = 'category' AND entity_id = ?").run(String(id));
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  });
  invalidateCategoryCache();
  auditFrom(c, 'category.delete', { targetType: 'category', targetId: id, before: cat });
  return c.json({ ok: true });
});
