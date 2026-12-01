/**
 * Process lifecycle for background work. Schedulers register a stop hook (clear their timers) and
 * wrap each unit of work in `track()`. On SIGTERM/SIGINT the server stops scheduling new work,
 * waits for in-flight work (bounded), then closes listeners and the DB.
 */
type StopHook = () => void | Promise<void>;

const stopHooks: StopHook[] = [];
const inFlight = new Set<Promise<unknown>>();
let stopping = false;

export function onStop(hook: StopHook) {
  stopHooks.push(hook);
}

export function isStopping() {
  return stopping;
}

/** Tracks a background promise so shutdown can wait for it. */
export function track<T>(p: Promise<T>): Promise<T> {
  inFlight.add(p);
  p.finally(() => inFlight.delete(p)).catch(() => {});
  return p;
}

export async function stopBackgroundWork(timeoutMs = 20_000) {
  if (stopping) return;
  stopping = true;
  for (const hook of stopHooks) {
    try {
      await hook();
    } catch (err) {
      console.error('[lifecycle] stop hook failed', err);
    }
  }
  if (inFlight.size === 0) return;
  console.log(`[lifecycle] waiting for ${inFlight.size} background task(s)…`);
  await Promise.race([
    Promise.allSettled([...inFlight]),
    new Promise((r) => setTimeout(r, timeoutMs)),
  ]);
}
