import { db, runInTx } from '../db/index.js';
import { isStopping, onStop, track } from '../lib/lifecycle.js';
import { getPlatformLocales } from './glossary.js';
import { categoryIdBySlug, categorySlugs } from './categorize.js';
import { memoryHash } from './normalize.js';
import { autoPublishPass, aiActive } from './scheduler.js';
import { GeminiError, generateJson, geminiSettings, requestsToday } from './gemini/client.js';
import { responseSchema, systemPrompt, userPrompt, type PromptItem } from './gemini/prompt.js';
import { polish, validateField } from './gemini/validate.js';

const LOOP_MS = 10_000;
const STALE_CLAIM_SEC = 300;
const MAX_ATTEMPTS = 5;
const BACKOFF_SEC = [30, 120, 600, 3600, 3600];

interface Job {
  id: number;
  entity_type: string;
  entity_id: string;
  source_hash: string;
  attempts: number;
  model_override: string | null;
}

/** What needs translating for one entity: source fields + locales still missing per field. */
interface Work {
  job: Job;
  type: 'smm' | 'digital' | 'category';
  fields: Record<string, string>;
  /** locale → fields that must be written (not locked, not already current). */
  need: Map<string, Set<string>>;
  chooseCategory: boolean;
}

const nowSec = () => Math.floor(Date.now() / 1000);
let pausedUntil = 0;
let lastPauseReason = '';

export function workerStatus() {
  return { pausedUntil, pauseReason: pausedUntil > Date.now() ? lastPauseReason : '' };
}

function pause(ms: number, reason: string) {
  pausedUntil = Date.now() + ms;
  lastPauseReason = reason;
  console.warn(`[translate] paused ${Math.round(ms / 1000)}s: ${reason}`);
}

/** Atomically claims up to `limit` due jobs (also reclaims jobs stuck in processing). */
function claim(limit: number): Job[] {
  const t = nowSec();
  return runInTx(() => {
    const rows = db
      .prepare(
        `SELECT id, entity_type, entity_id, source_hash, attempts, model_override FROM translation_jobs
         WHERE (status IN ('pending','failed') AND next_attempt_at <= ? AND attempts < ?)
            OR (status = 'processing' AND claimed_at < ?)
         ORDER BY priority DESC, id ASC LIMIT ?`,
      )
      .all(t, MAX_ATTEMPTS, t - STALE_CLAIM_SEC, limit) as unknown as Job[];
    const upd = db.prepare("UPDATE translation_jobs SET status = 'processing', claimed_at = ?, updated_at = ? WHERE id = ?");
    for (const r of rows) upd.run(t, t, r.id);
    return rows;
  });
}

function finishJob(id: number, status: 'completed' | 'manual_locked') {
  db.prepare('UPDATE translation_jobs SET status = ?, last_error = NULL, updated_at = unixepoch() WHERE id = ?').run(status, id);
}

function failJob(job: Job, error: string, opts: { countAttempt?: boolean; delaySec?: number } = {}) {
  const attempts = job.attempts + (opts.countAttempt === false ? 0 : 1);
  const delay = opts.delaySec ?? BACKOFF_SEC[Math.min(attempts - 1, BACKOFF_SEC.length - 1)] ?? 60;
  db.prepare(
    `UPDATE translation_jobs SET status = ?, attempts = ?, last_error = ?, next_attempt_at = ?, claimed_at = NULL, updated_at = unixepoch() WHERE id = ?`,
  ).run(opts.countAttempt === false ? 'pending' : 'failed', attempts, error.slice(0, 1000), nowSec() + delay, job.id);
  if (attempts >= MAX_ATTEMPTS && job.entity_type === 'item') {
    db.prepare("UPDATE catalog_items SET translation_state = 'failed', updated_at = unixepoch() WHERE id = ?").run(Number(job.entity_id));
  }
}

/** Builds the work unit for a job, or null when the job is obsolete / nothing is left to do. */
function loadWork(job: Job, locales: string[]): Work | null {
  let type: Work['type'];
  let fields: Record<string, string> = {};
  let currentHash: string;
  let chooseCategory = false;

  if (job.entity_type === 'item') {
    const r = db
      .prepare(
        `SELECT i.*, c.slug AS category_slug FROM catalog_items i LEFT JOIN categories c ON c.id = i.category_id WHERE i.id = ?`,
      )
      .get(Number(job.entity_id)) as Record<string, unknown> | undefined;
    if (!r) return null;
    type = r.service_type === 'digital' ? 'digital' : 'smm';
    currentHash = String(r.source_hash);
    fields.title = String(r.source_title || '');
    if (type === 'smm' && r.source_group) fields.group = String(r.source_group);
    if (type === 'digital') {
      if (r.source_description) fields.description = String(r.source_description);
      if (r.source_instructions) fields.instructions = String(r.source_instructions);
    }
    const locked = String(r.locked_fields_json || '[]');
    chooseCategory = String(r.category_slug || '').endsWith('-other') && r.category_origin !== 'admin' && !locked.includes('"category"');
  } else if (job.entity_type === 'category') {
    const r = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(job.entity_id)) as Record<string, unknown> | undefined;
    if (!r) return null;
    type = 'category';
    const en = db
      .prepare("SELECT text FROM catalog_translations WHERE entity_type='category' AND entity_id = ? AND locale = 'en' AND field = 'name'")
      .get(String(r.id)) as { text: string } | undefined;
    fields = { name: en?.text || String(r.slug).replace(/^(smm|digital)-/, '').replace(/-/g, ' ') };
    currentHash = job.source_hash; // categories are queued explicitly by admins
  } else {
    return null;
  }
  if (currentHash !== job.source_hash) return null; // superseded by newer source text

  const existing = db
    .prepare('SELECT locale, field, source_hash, origin, locked FROM catalog_translations WHERE entity_type = ? AND entity_id = ?')
    .all(job.entity_type, job.entity_id) as { locale: string; field: string; source_hash: string | null; origin: string; locked: number }[];
  const have = new Map(existing.map((e) => [`${e.locale}:${e.field}`, e]));

  const need = new Map<string, Set<string>>();
  for (const l of locales) {
    for (const [f, src] of Object.entries(fields)) {
      if (!src.trim()) continue;
      const e = have.get(`${l}:${f}`);
      if (e && (e.locked || e.origin === 'admin')) continue; // human text always wins
      if (e && e.origin === 'ai' && e.source_hash === job.source_hash) continue; // already current
      (need.get(l) ?? need.set(l, new Set()).get(l)!).add(f);
    }
  }
  if (need.size === 0 && !chooseCategory) return null;
  return { job, type, fields, need, chooseCategory };
}

/** Fills what we can from translation memory; returns true if anything is still needed. */
function applyMemory(w: Work): boolean {
  const get = db.prepare('SELECT text FROM translation_memory WHERE text_hash = ? AND locale = ? AND field = ?');
  for (const [l, fs] of w.need) {
    for (const f of [...fs]) {
      const m = get.get(memoryHash(f, w.fields[f]), l, f) as { text: string } | undefined;
      if (m) {
        writeTranslation(w, l, f, m.text, 'memory');
        fs.delete(f);
      }
    }
    if (fs.size === 0) w.need.delete(l);
  }
  return w.need.size > 0 || w.chooseCategory;
}

function writeTranslation(w: Work, locale: string, field: string, text: string, model: string) {
  // Re-check the lock inside the write: an admin may have edited the cell mid-flight.
  db.prepare(
    `INSERT INTO catalog_translations (entity_type, entity_id, locale, field, text, source_hash, origin, model, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'ai', ?, unixepoch())
     ON CONFLICT(entity_type, entity_id, locale, field) DO UPDATE SET
       text = excluded.text, source_hash = excluded.source_hash, origin = 'ai', model = excluded.model, updated_at = unixepoch()
     WHERE catalog_translations.locked = 0 AND catalog_translations.origin <> 'admin'`,
  ).run(w.job.entity_type, w.job.entity_id, locale, field, text, w.job.source_hash, model);
}

/** Recomputes an item's translation_state from what is stored. */
export function refreshItemState(itemId: number, locales = getPlatformLocales()) {
  const r = db.prepare('SELECT * FROM catalog_items WHERE id = ?').get(itemId) as Record<string, unknown> | undefined;
  if (!r) return;
  const fields = ['title'];
  if (r.service_type === 'smm' && r.source_group) fields.push('group');
  if (r.service_type === 'digital') {
    if (r.source_description) fields.push('description');
    if (r.source_instructions) fields.push('instructions');
  }
  const rows = db
    .prepare("SELECT locale, field, source_hash, origin, locked FROM catalog_translations WHERE entity_type = 'item' AND entity_id = ?")
    .all(String(itemId)) as { locale: string; field: string; source_hash: string | null; origin: string; locked: number }[];
  const ok = new Set(
    rows.filter((x) => x.locked || x.origin === 'admin' || (x.origin === 'ai' && x.source_hash === r.source_hash)).map((x) => `${x.locale}:${x.field}`),
  );
  const total = locales.length * fields.length;
  const done = locales.reduce((n, l) => n + fields.filter((f) => ok.has(`${l}:${f}`)).length, 0);
  const state = done === total ? 'complete' : r.translation_state === 'failed' && done === 0 ? 'failed' : done > 0 ? 'partial' : 'pending';
  if (state !== r.translation_state) db.prepare('UPDATE catalog_items SET translation_state = ?, updated_at = unixepoch() WHERE id = ?').run(state, itemId);
}

interface ModelItem {
  id: string;
  category_slug?: string;
  t: Record<string, Record<string, string>>;
}

/** Translates one batch through Gemini; splits the batch on malformed output. */
async function translateBatch(works: Work[], locales: string[], model: string | undefined): Promise<void> {
  if (works.length === 0) return;
  const s = geminiSettings();
  const fields = [...new Set(works.flatMap((w) => Object.keys(w.fields)))];
  const types = [...new Set(works.map((w) => w.type).filter((t) => t !== 'category'))] as Array<'smm' | 'digital'>;
  const allowed = works.some((w) => w.chooseCategory) ? types.flatMap((t) => categorySlugs(t)) : [];
  const items: PromptItem[] = works.map((w) => ({ id: String(w.job.id), fields: w.fields, chooseCategory: w.chooseCategory }));

  let data: { items: ModelItem[] };
  let usedModel: string;
  try {
    const r = await generateJson<{ items: ModelItem[] }>({
      system: systemPrompt(locales, s.customInstructions),
      user: userPrompt(items, allowed),
      schema: responseSchema(locales, fields),
      model,
      settings: s,
    });
    data = r.data;
    usedModel = r.model;
  } catch (err) {
    const e = err as GeminiError;
    if (e instanceof GeminiError && e.status === 429) {
      pause((e.retryAfterSec ?? 60) * 1000, `rate limited: ${e.message}`);
      for (const w of works) failJob(w.job, e.message, { countAttempt: false, delaySec: e.retryAfterSec ?? 60 });
      return;
    }
    if (e instanceof GeminiError && (e.status === 400 || e.status === 401 || e.status === 403 || e.status === 404)) {
      // Configuration problem (bad key / unknown model): stop hammering, keep jobs pending.
      pause(10 * 60_000, e.message);
      for (const w of works) failJob(w.job, e.message, { countAttempt: false, delaySec: 600 });
      return;
    }
    if (e instanceof GeminiError && e.status === 422 && works.length > 1) {
      const mid = Math.ceil(works.length / 2);
      await translateBatch(works.slice(0, mid), locales, model);
      await translateBatch(works.slice(mid), locales, model);
      return;
    }
    for (const w of works) failJob(w.job, (err as Error).message);
    return;
  }

  const byId = new Map((Array.isArray(data?.items) ? data.items : []).map((x) => [String(x.id), x]));
  for (const w of works) {
    const out = byId.get(String(w.job.id));
    if (!out || typeof out.t !== 'object') {
      failJob(w.job, 'Model omitted this item.');
      continue;
    }
    const problems: string[] = [];
    const clean: Array<[string, string, string]> = [];
    for (const [l, fs] of w.need) {
      for (const f of fs) {
        const text = polish(l, String(out.t?.[l]?.[f] ?? ''));
        const p = validateField(l, f, w.fields[f], text);
        if (p.length) problems.push(...p);
        else clean.push([l, f, text]);
      }
    }
    if (problems.length) {
      failJob(w.job, problems.slice(0, 6).join('; '));
      continue;
    }
    runInTx(() => {
      const mem = db.prepare(
        'INSERT INTO translation_memory (text_hash, locale, field, text, model) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET text = excluded.text, model = excluded.model',
      );
      for (const [l, f, text] of clean) {
        writeTranslation(w, l, f, text, usedModel);
        mem.run(memoryHash(f, w.fields[f]), l, f, text, usedModel);
      }
      if (w.chooseCategory && out.category_slug && w.job.entity_type === 'item') {
        const slug = String(out.category_slug);
        const catId = allowed.includes(slug) ? categoryIdBySlug(slug) : null;
        if (catId) {
          db.prepare("UPDATE catalog_items SET category_id = ?, category_origin = 'ai', updated_at = unixepoch() WHERE id = ? AND category_origin <> 'admin'").run(
            catId,
            Number(w.job.entity_id),
          );
        }
      }
      finishJob(w.job.id, 'completed');
    });
    if (w.job.entity_type === 'item') refreshItemState(Number(w.job.entity_id), locales);
  }
}

/** One worker pass. Exported for tests and the admin "process now" action. */
export async function runTranslationPass(): Promise<{ claimed: number; translated: number; fromMemory: number }> {
  const s = geminiSettings();
  const locales = getPlatformLocales();
  const jobs = claim(s.batchSize * s.concurrency);
  let fromMemory = 0;
  const pending: Work[] = [];
  for (const job of jobs) {
    const w = loadWork(job, locales);
    if (!w) {
      finishJob(job.id, 'completed');
      if (job.entity_type === 'item') refreshItemState(Number(job.entity_id), locales);
      continue;
    }
    if (!applyMemory(w)) {
      fromMemory++;
      finishJob(job.id, 'completed');
      if (job.entity_type === 'item') refreshItemState(Number(job.entity_id), locales);
      continue;
    }
    pending.push(w);
  }

  // Group by model override, then fan out `concurrency` batches.
  const groups = new Map<string, Work[]>();
  for (const w of pending) {
    const k = w.job.model_override || '';
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(w);
  }
  const batches: Array<{ works: Work[]; model?: string }> = [];
  for (const [model, ws] of groups) {
    for (let i = 0; i < ws.length; i += s.batchSize) batches.push({ works: ws.slice(i, i + s.batchSize), model: model || undefined });
  }
  for (let i = 0; i < batches.length; i += s.concurrency) {
    await Promise.all(batches.slice(i, i + s.concurrency).map((b) => translateBatch(b.works, locales, b.model)));
  }
  autoPublishPass();
  return { claimed: jobs.length, translated: pending.length, fromMemory };
}

let timer: ReturnType<typeof setTimeout> | null = null;
let busy = false;

async function loop() {
  timer = null;
  if (isStopping()) return;
  try {
    if (!busy && aiActive() && Date.now() >= pausedUntil) {
      const s = geminiSettings();
      if (requestsToday() >= s.dailyCap) {
        pause(30 * 60_000, `daily request cap (${s.dailyCap}) reached`);
      } else {
        busy = true;
        await track(runTranslationPass()).finally(() => (busy = false));
      }
    }
  } catch (err) {
    console.error('[translate] pass failed', err);
  }
  if (!isStopping()) timer = setTimeout(loop, LOOP_MS);
}

export function startTranslationWorker() {
  if (timer) return;
  timer = setTimeout(loop, 15_000);
  onStop(() => {
    if (timer) clearTimeout(timer);
    timer = null;
  });
}
