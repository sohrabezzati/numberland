import { db } from '../db/index.js';
import { getNumSetting, getSetting } from '../lib/store.js';
import { isStopping, onStop, track } from '../lib/lifecycle.js';
import { listVendors } from './vendorStore.js';
import { runVendorSync, type SyncResult } from './syncEngine.js';
import { alertAdminsThrottled } from '../notify/outbox.js';

const TICK_MS = 30_000;
let timer: ReturnType<typeof setInterval> | null = null;
const running = new Set<string>();

/** True when Gemini translation is switched on and has a key; new items then wait for it. */
export function aiActive(): boolean {
  return getSetting('ai_enabled') !== '0' && Boolean(getSetting('gemini_api_key'));
}

export function syncIntervalSec(vendorInterval: number | null) {
  return Math.max(60, vendorInterval || getNumSetting('sync_interval_sec', 300, 60));
}

/**
 * Publishes drafts that are ready: auto-publish vendors only, never admin-pinned status.
 * "Ready" = translations complete, or the AI engine is off (source text is shown as fallback).
 */
export function autoPublishPass(): number {
  const waitForAi = aiActive();
  const res = db
    .prepare(
      `UPDATE catalog_items SET status = 'published', published_at = COALESCE(published_at, unixepoch()), updated_at = unixepoch()
       WHERE status = 'draft'
         AND vendor_id IN (SELECT id FROM vendors WHERE publish_mode = 'auto')
         AND locked_fields_json NOT LIKE '%"status"%'
         AND (? = 0 OR translation_state = 'complete')`,
    )
    .run(waitForAi ? 1 : 0);
  return Number(res.changes);
}

function startRun(vendorId: string, trigger: 'schedule' | 'manual' | 'boot'): Promise<SyncResult> {
  running.add(vendorId);
  return track(
    runVendorSync(vendorId, trigger)
      .then((r) => {
        autoPublishPass();
        if (r.status === 'failed') {
          console.warn(`[sync] ${vendorId} failed: ${r.error}`);
          alertAdminsThrottled(`sync:${vendorId}`, `Catalog sync failed for ${vendorId}: ${String(r.error || '').slice(0, 200)}`);
        }
        if (r.alerts > 0) alertAdminsThrottled(`price:${vendorId}`, `${r.alerts} suspicious price change(s) held for review (${vendorId}).`, 3600_000);
        return r;
      })
      .finally(() => running.delete(vendorId)),
  );
}

function tick() {
  if (isStopping()) return;
  autoPublishPass();
  if (getSetting('sync_paused') === '1') return;
  const nowSec = Math.floor(Date.now() / 1000);
  // Vendors run concurrently and independently: one slow or failing supplier never blocks another.
  for (const v of listVendors()) {
    if (!v.enabled || running.has(v.id)) continue;
    const due = !v.lastSyncAt || nowSec - v.lastSyncAt >= syncIntervalSec(v.syncIntervalSec);
    if (due) void startRun(v.id, v.lastSyncAt ? 'schedule' : 'boot');
  }
}

export function startScheduler() {
  if (timer) return;
  setTimeout(tick, 10_000); // let the server finish booting first
  timer = setInterval(tick, TICK_MS);
  onStop(() => {
    if (timer) clearInterval(timer);
    timer = null;
  });
}

/** Manual "sync now" (one vendor or all enabled vendors). Resolves when the runs finish. */
export async function syncNow(vendorId?: string): Promise<SyncResult[]> {
  const ids = vendorId ? [vendorId] : listVendors().filter((v) => v.enabled).map((v) => v.id);
  return Promise.all(ids.map((id) => (running.has(id) ? Promise.resolve({ vendorId: id, status: 'skipped', error: 'Already running.' } as SyncResult) : startRun(id, 'manual'))));
}

export function runningVendors(): string[] {
  return [...running];
}
