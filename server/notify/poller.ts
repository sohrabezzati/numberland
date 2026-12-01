import { db } from '../db/index.js';
import { isStopping, onStop, track } from '../lib/lifecycle.js';
import { acquireLock, releaseLock } from '../lib/jobLock.js';
import { numbersClient, refreshActivation } from '../services/numbers.js';

/**
 * SMS poller: checks waiting activations so codes reach the customer (in-app + Telegram push)
 * without them pressing "check". Activations are watched for 25 minutes; a provider-side
 * cancellation/expiry is refunded by refreshActivation (idempotent).
 */
const TICK_MS = 15_000;
const WATCH_SEC = 25 * 60;
const PER_TICK = 25;

export async function runPollerPass(): Promise<number> {
  if (!numbersClient()) return 0;
  if (!acquireLock('sms_poller', 120)) return 0;
  let checked = 0;
  try {
    const rows = db
      .prepare(
        `SELECT * FROM orders WHERE status IN ('WAIT_CODE','WAIT_RESEND') AND refunded = 0
           AND created_at >= unixepoch() - ?
         ORDER BY created_at ASC LIMIT ?`,
      )
      .all(WATCH_SEC, PER_TICK) as Record<string, unknown>[];
    for (const o of rows) {
      if (isStopping()) break;
      try {
        await refreshActivation(o);
      } catch (err) {
        console.warn('[sms-poller]', o.activation_id, (err as Error).message);
      }
      checked++;
    }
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
