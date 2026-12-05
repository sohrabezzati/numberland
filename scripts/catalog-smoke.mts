/**
 * Catalog engine smoke test — temp DB, fixture vendor, no network.
 *   npx tsx scripts/catalog-smoke.mts
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gelim-cat-'));
process.env.DATABASE_PATH = path.join(tmp, 'test.db');
process.env.SECRETS_KEY = Buffer.alloc(32, 7).toString('base64');

const { db } = await import('../server/db/index.ts');
const { ADAPTERS } = await import('../server/catalog/vendors/registry.ts');
const { runVendorSync } = await import('../server/catalog/syncEngine.ts');
const { autoPublishPass } = await import('../server/catalog/scheduler.ts');
const { setSetting } = await import('../server/lib/store.ts');
const { usdToMicros } = await import('../server/catalog/normalize.ts');
type NormalizedItem = import('../server/catalog/types.ts').NormalizedItem;

let failures = 0;
const check = (name: string, ok: boolean, detail?: unknown) => {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};

let feed: NormalizedItem[] = [];
const mk = (id: string, title: string, price: number, extra: Partial<NormalizedItem> = {}): NormalizedItem => ({
  vendorItemId: id,
  sourceTitle: title,
  sourceGroup: 'Instagram Followers',
  wholesaleMicros: usdToMicros(price),
  minQty: 10,
  maxQty: 1000,
  stock: null,
  attrs: { refill: true },
  ...extra,
});
ADAPTERS.fixture = {
  id: 'fixture',
  kind: 'smm',
  label: 'Fixture',
  requiresKey: false,
  async fetchCatalog() {
    return { items: feed.map((x) => ({ ...x })) };
  },
  async testConnection() {
    return { ok: true };
  },
};
db.prepare("INSERT INTO vendors (id, kind, adapter, name) VALUES ('fx', 'smm', 'fixture', 'Fixture')").run();
setSetting('ai_enabled', '0'); // M1: publish without waiting for AI

const jobs = () => Number((db.prepare("SELECT COUNT(*) n FROM translation_jobs").get() as { n: number }).n);
const item = (vid: string) => db.prepare("SELECT * FROM catalog_items WHERE vendor_id = 'fx' AND vendor_item_id = ?").get(vid) as Record<string, any>;

// 1. first sync adds items and queues translations; supplier names stripped
feed = [mk('1', 'ProSMM Instagram Followers | Real', 1.5), mk('2', 'Instagram Likes', 0.8), mk('3', 'Instagram Views', 0.1)];
let r = await runVendorSync('fx', 'manual');
check('first sync adds 3', r.added === 3 && r.status === 'ok', r);
check('3 translation jobs queued', jobs() === 3, jobs());
check('supplier name stripped from title', !/prosmm/i.test(item('1').source_title), item('1').source_title);
check('categorized to smm-instagram', db.prepare('SELECT slug FROM categories WHERE id = ?').get(item('1').category_id)?.slug === 'smm-instagram');
check('new items start as draft', item('1').status === 'draft');
autoPublishPass();
check('auto-publish (AI off) publishes drafts', item('1').status === 'published');

// 2. identical second sync: nothing changes, no new jobs
r = await runVendorSync('fx', 'manual');
check('second sync: all unchanged', r.unchanged === 3 && r.updated === 0 && r.added === 0, r);
check('second sync queues nothing', jobs() === 3, jobs());

// 3. price-only change: updated, no translation job
feed[1] = mk('2', 'Instagram Likes', 0.9);
r = await runVendorSync('fx', 'manual');
check('price change updates 1', r.updated === 1, r);
check('price change queues no translation', jobs() === 3, jobs());
check('price applied', item('2').wholesale_micros === 900000);

// 4. text change queues a job
feed[2] = mk('3', 'Instagram Views [Fast]', 0.1);
r = await runVendorSync('fx', 'manual');
const j3 = db.prepare("SELECT source_hash FROM translation_jobs WHERE entity_type='item' AND entity_id = ?").all(String(item('3').id)) as { source_hash: string }[];
check('text change re-queues translation (stale job superseded)', r.queued === 1 && j3.length === 1 && j3[0].source_hash === item('3').source_hash, { r, j3 });

// 5. suspicious drop held behind price_alert
feed[0] = mk('1', 'ProSMM Instagram Followers | Real', 0.01);
r = await runVendorSync('fx', 'manual');
check('>80% drop flagged, not applied', r.alerts === 1 && item('1').wholesale_micros === 1500000 && String(item('1').price_alert).startsWith('suspicious'), item('1'));
feed[0] = mk('1', 'ProSMM Instagram Followers | Real', 1.5);

// 6. admin price lock survives sync
db.prepare(`UPDATE catalog_items SET locked_fields_json = '["price"]', wholesale_micros = 2000000 WHERE vendor_item_id = '2' AND vendor_id = 'fx'`).run();
feed[1] = mk('2', 'Instagram Likes', 0.95);
await runVendorSync('fx', 'manual');
check('locked price survives sync', item('2').wholesale_micros === 2000000, item('2').wholesale_micros);

// 7. removed item → out_of_stock; reappearing → back to published
feed = feed.filter((x) => x.vendorItemId !== '3');
feed.push(mk('4', 'Instagram Saves', 0.3));
r = await runVendorSync('fx', 'manual');
check('missing item → out_of_stock', item('3').status === 'out_of_stock' && r.deactivated === 1, { s: item('3').status, r });
feed.push(mk('3', 'Instagram Views [Fast]', 0.1));
r = await runVendorSync('fx', 'manual');
check('reappearing item → published again', item('3').status === 'published' && r.reactivated === 1, { s: item('3').status, r });

// 8. archive after N days
feed = feed.filter((x) => x.vendorItemId !== '4');
await runVendorSync('fx', 'manual');
db.prepare("UPDATE catalog_items SET missing_since = unixepoch() - 8*86400 WHERE vendor_id='fx' AND vendor_item_id='4'").run();
await runVendorSync('fx', 'manual');
check('missing > 7 days → archived', item('4').status === 'archived', item('4').status);

// 9. empty / shrunken feed deactivates nothing
const saved = feed;
feed = [];
r = await runVendorSync('fx', 'manual');
check('empty feed → partial, nothing deactivated', r.status === 'partial' && r.deactivated === 0 && item('1').status === 'published', r);
feed = saved;

// 10. vendor failure is recorded, items untouched
ADAPTERS.fixture.fetchCatalog = async () => {
  throw new Error('HTTP 503 from vendor');
};
r = await runVendorSync('fx', 'manual');
const run = db.prepare('SELECT * FROM sync_runs WHERE id = ?').get(r.runId!) as Record<string, any>;
check('failed fetch → run failed with error', r.status === 'failed' && /503/.test(run.error_summary), run);
check('failed fetch leaves items published', item('1').status === 'published');

// 11. single-flight lease
const { acquireLock } = await import('../server/lib/jobLock.ts');
acquireLock('sync:fx', 60, 'someone-else');
r = await runVendorSync('fx', 'manual');
check('concurrent sync skipped by lease', r.status === 'skipped', r);

// ---------------- M2: translation engine (mocked Gemini) ----------------
const { runTranslationPass } = await import('../server/catalog/translationWorker.ts');
setSetting('ai_enabled', '1');
setSetting('gemini_api_key', 'test-key');
setSetting('ai_rpm', '6000');
let geminiCalls = 0;
let mode: 'good' | 'leak' | 'numbers' | 'malformed' = 'good';
const LOC: Record<string, string> = { fa: 'سرویس', en: 'Service' };
const PAD: Record<string, string> = { fa: ' اینستاگرام فالوور', en: '' };
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  if (!String(url).includes('generativelanguage')) return realFetch(url, init);
  geminiCalls++;
  const body = JSON.parse(String(init.body));
  const req = JSON.parse(body.contents[0].parts[0].text);
  if (mode === 'malformed') {
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items": [' }] }, finishReason: 'MAX_TOKENS' }] }), { status: 200 });
  }
  const items = req.items.map((it: any) => {
    const t: Record<string, Record<string, string>> = {};
    for (const l of Object.keys(LOC)) {
      t[l] = {};
      for (const [f, src] of Object.entries<string>(it.translate || {})) {
        const nums = (src.match(/\d+(?:\.\d+)?/g) || []).join(' ');
        let out = `${LOC[l]} ${f} ${nums}`.trim();
        if (mode === 'leak' && l === 'en') out += ' ProSMM';
        if (mode === 'numbers' && l === 'en') out = out.replace(/\d+/g, '7');
        t[l][f] = out + PAD[l];
      }
      // Written copy: grounded in facts, no invented numbers.
      for (const f of it.write || []) {
        const line = `${LOC[l]} ${f} copy${PAD[l]}`;
        t[l][f] =
          f === 'tagline' ? line : f === 'highlights' ? [line, `${line} two`, `${line} three`].join('\n') : Array(8).fill(line).join('. ');
      }
    }
    return { id: it.id, t, ...(it.chooseCategory ? { category_slug: 'smm-tiktok' } : {}) };
  });
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items }) }] } }], usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200 } }), { status: 200 });
}) as typeof fetch;

ADAPTERS.fixture.fetchCatalog = async () => ({ items: feed.map((x) => ({ ...x })) });
db.prepare("DELETE FROM job_locks").run();
// make every item's job due
db.prepare("UPDATE translation_jobs SET next_attempt_at = 0").run();
let pass = await runTranslationPass();
const st = (vid: string) => item(vid).translation_state;
check('worker translated pending jobs via Gemini', geminiCalls > 0 && pass.translated > 0, { pass, geminiCalls });
check('item translation complete in fa+en', st('1') === 'complete', st('1'));
const trCount = Number((db.prepare("SELECT COUNT(*) n FROM catalog_translations WHERE entity_type='item' AND entity_id=? AND origin='ai'").get(String(item('1').id)) as any).n);
check('2 locales × 5 fields written (title, group, tagline, description, highlights)', trCount === 10, trCount);
const ai = db.prepare("SELECT * FROM ai_usage").get() as any;
check('AI usage recorded', ai && ai.requests >= 1 && ai.input_tokens >= 100, ai);

// translation memory: identical source on a new item → no Gemini call
feed.push(mk('9', 'Instagram Likes', 0.85));
await runVendorSync('fx', 'manual');
const before = geminiCalls;
pass = await runTranslationPass();
check('identical text served from translation memory', geminiCalls === before && pass.fromMemory === 1 && st('9') === 'complete', { pass, calls: geminiCalls - before, st: st('9') });

// AI turned on: new drafts wait for translation, then auto-publish
check('item 9 auto-published after translation', item('9').status === 'published', item('9').status);
feed.push(mk('10', 'Followers for profile 250', 1, { sourceGroup: 'General' }));
await runVendorSync('fx', 'manual');
autoPublishPass();
check('with AI on, untranslated draft is NOT published', item('10').status === 'draft', item('10').status);

// supplier-name leak rejected
mode = 'leak';
pass = await runTranslationPass();
const j10 = () => db.prepare("SELECT * FROM translation_jobs WHERE entity_type='item' AND entity_id = ?").get(String(item('10').id)) as any;
check('leaked supplier name → job failed', j10().status === 'failed' && /supplier/.test(j10().last_error), j10());
check('…and item stays draft', item('10').status === 'draft');

// numeric token change rejected
mode = 'numbers';
db.prepare("UPDATE translation_jobs SET next_attempt_at = 0 WHERE id = ?").run(j10().id);
await runTranslationPass();
check('changed number → job failed', j10().status === 'failed' && /numbers/.test(j10().last_error), j10().last_error);

// malformed JSON → split & retried, then fails with attempt counted
mode = 'malformed';
feed.push(mk('11', 'Instagram Story Views 100', 0.2));
await runVendorSync('fx', 'manual');
db.prepare("UPDATE translation_jobs SET next_attempt_at = 0 WHERE status IN ('pending','failed')").run();
const callsBefore = geminiCalls;
await runTranslationPass();
check('malformed batch split and retried', geminiCalls - callsBefore >= 3, geminiCalls - callsBefore);
check('malformed → failed with error', /Malformed JSON/.test(j10().last_error), j10().last_error);

// recovery + AI recategorization of "other" items
mode = 'good';
db.prepare("UPDATE translation_jobs SET next_attempt_at = 0 WHERE status = 'failed'").run();
await runTranslationPass();
check('retry succeeds after fix', st('10') === 'complete' && item('10').status === 'published', { st: st('10'), s: item('10').status });
const cat10 = (db.prepare('SELECT slug FROM categories WHERE id = ?').get(item('10').category_id) as any)?.slug;
check('unmatched item recategorized by AI', cat10 === 'smm-tiktok' && item('10').category_origin === 'ai', { cat10, o: item('10').category_origin });

// admin-locked translation survives retranslation
const id1 = String(item('1').id);
db.prepare("UPDATE catalog_translations SET text = 'ADMIN TEXT', origin = 'admin', locked = 1 WHERE entity_type='item' AND entity_id=? AND locale='fa' AND field='title'").run(id1);
const { requeueTranslation } = await import('../server/catalog/jobs.ts');
requeueTranslation('item', id1, item('1').source_hash);
await runTranslationPass();
const faTitle = (db.prepare("SELECT text FROM catalog_translations WHERE entity_type='item' AND entity_id=? AND locale='fa' AND field='title'").get(id1) as any).text;
check('locked admin translation not overwritten', faTitle === 'ADMIN TEXT', faTitle);

// export cursor paginates
setSetting('catalog_export_token', 'tok_123');
const { catalogRoutes } = await import('../server/routes/catalog.ts');
const get = async (q: string, auth = 'Bearer tok_123') => {
  const res = await catalogRoutes.request(`/export${q}`, { headers: { authorization: auth } });
  return { status: res.status, body: (await res.json()) as any };
};
check('export rejects bad token', (await get('', 'Bearer nope')).status === 401);
let page1 = await get('?limit=2');
let page2 = await get(`?limit=2&since=${page1.body.cursor}`);
check('export page 1 has 2 + hasMore', page1.body.items.length === 2 && page1.body.hasMore, page1.body.items.length);
check('export cursor advances without overlap', page2.body.items.length > 0 && !page2.body.items.some((x: any) => page1.body.items.some((y: any) => y.id === x.id)));
check('export rows carry fa+en', Object.keys(page1.body.items[0].i18n).join(',') === 'fa,en', Object.keys(page1.body.items[0].i18n));
check('export rows carry written copy', Boolean(page1.body.items[0].i18n.fa.description && page1.body.items[0].i18n.en.highlights), page1.body.items[0].i18n.en);
globalThis.fetch = realFetch;

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll catalog checks passed');
process.exit(failures ? 1 : 0);
