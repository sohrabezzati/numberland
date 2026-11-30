import { fetch as sdkFetch } from 'sdk';
import { withTimeout } from './timers.js';

export const DEFAULT_HTTP_TIMEOUT_MS = 20000;

/**
 * `sdk` fetch with an optional hard timeout. When the runtime provides timers, a hung upstream
 * rejects with a normal Error after `timeoutMs` so callers' network-error paths (refund / retry /
 * review) run deterministically. The tgcloud isolate has no `setTimeout`, in which case this is
 * exactly `sdk` fetch (bounded by the platform's own request limit).
 * Same signature as fetch, plus an optional `timeoutMs` option.
 */
export async function fetch(url, options = {}) {
  const { timeoutMs = DEFAULT_HTTP_TIMEOUT_MS, ...init } = options || {};
  let host = 'upstream';
  try {
    host = new URL(String(url)).host;
  } catch {
    /* keep default */
  }
  return await withTimeout(sdkFetch(url, init), timeoutMs, `Request to ${host} timed out after ${timeoutMs}ms`);
}
