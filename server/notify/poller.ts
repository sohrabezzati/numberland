import { db } from '../db/index.js';
import { isStopping, onStop, track } from '../lib/lifecycle.js';
import { acquireLock, releaseLock } from '../lib/jobLock.js';
import { numbersClient, refreshActivation } from '../services/numbers.js';

/**
 * SMS poller: checks live numbers so codes reach the customer (in-app + Telegram push) without
 * them pressing "check".
 * - Activations: watched until their provider expiry (or 25 min when unknown) — a provider-side
 *   cancellation of a code-less activation is refunded by refreshActivation (idempotent).
 * - Rentals: watched until expiry; checked less often (every ~minute) since they live for days.
 */
const TICK_MS = 15_000;
const WATCH_SEC = 25 * 60;
const GRACE_SEC = 5 * 60;
const RENT_EVERY_SEC = 60;
const PER_TICK = 40;

export async function runPollerPass(): Promise<number> {
  if (!numbersClient()) return 0;
  if (!acquireLock('sms_poller', 120)) return 0;
  let checked = 0;
  try {
    const rows = db
      .prepare(
        `SELECT * FROM orders
         WHERE status IN ('WAIT_CODE','WAIT_RESEND','WAIT_RETRY','OK') AND refunded = 0
           AND (
             (order_type = 'activation' AND (
                (expires_at IS NOT NULL AND expires_at >= unixepoch() - ?)
                OR (expires_at IS NULL AND created_at >= unixepoch() - ?)))
             OR (order_type = 'rent' AND (expires_at IS NULL OR expires_at >= unixepoch() - ?)
                 AND COALESCE(updated_at, 0) <= unixepoch() - ?)
           )
         ORDER BY COALESCE(updated_at, created_at) ASC LIMIT ?`,
      )
      .all(GRACE_SEC, WATCH_SEC, GRACE_SEC, RENT_EVERY_SEC, PER_TICK) as Record<string, unknown>[];
    for (const o of rows) {
      if (isStopping()) break;
      try {
        await refreshActivation(o);
      } catch (err) {
        console.warn('[sms-poller]', o.activation_id, (err as Error).message);
      }
      checked++;
    }
    // Rentals past expiry that the provider never reported: close them (no money moves).
    db.prepare(
      `UPDATE orders SET status = 'EXPIRED', updated_at = unixepoch()
       WHERE order_type = 'rent' AND status IN ('WAIT_CODE','WAIT_RESEND','WAIT_RETRY','OK')
         AND expires_at IS NOT NULL AND expires_at < unixepoch() - ?`,
    ).run(GRACE_SEC * 2);
  } finally {
    releaseLock('sms_poller');
  }
  return checked;
}

let timer: ReturnType<typeof setTimeout> | null = null;
export function startSmsPoller() {
  if (timer) return;
  const loop = async () => {
    timer = null;
    if (isStopping()) return;
    await track(runPollerPass()).catch((e) => console.error('[sms-poller]', e));
    if (!isStopping()) timer = setTimeout(loop, TICK_MS);
  };
  timer = setTimeout(loop, 20_000);
  onStop(() => {
    if (timer) clearTimeout(timer);
    timer = null;
  });
}
