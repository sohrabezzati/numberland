/**
 * The tgcloud V8 isolate does NOT provide `setTimeout` / `setInterval` (verified with
 * `npx tgcloud run`: "setTimeout is not defined"). Never call timers directly in tgcloud/ code;
 * use these helpers, which degrade gracefully when timers are unavailable.
 */
export const HAS_TIMERS = typeof globalThis.setTimeout === 'function';

/** Waits `ms` when timers exist; resolves immediately otherwise. */
export function sleep(ms) {
  if (!HAS_TIMERS) return Promise.resolve();
  return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
}

/**
 * Races `promise` against a timeout when timers exist; otherwise returns `promise` unchanged
 * (the platform's own request time limit still applies).
 */
export async function withTimeout(promise, ms, message) {
  if (!HAS_TIMERS) return await promise;
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = globalThis.setTimeout(() => reject(new Error(message || `Timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer !== null && typeof globalThis.clearTimeout === 'function') globalThis.clearTimeout(timer);
  }
}
