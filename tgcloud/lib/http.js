import { fetch as sdkFetch } from 'sdk';

export const DEFAULT_HTTP_TIMEOUT_MS = 20000;

/**
 * `sdk` fetch with a hard timeout. A hung upstream (provider, RPC, payment gateway) rejects with
 * a normal Error after `timeoutMs` instead of holding the request until the platform kills it,
 * so callers' existing network-error paths (refund / retry / review) run deterministically.
 * Same signature as fetch, plus an optional `timeoutMs` option.
 */
export async function fetch(url, options = {}) {
  const { timeoutMs = DEFAULT_HTTP_TIMEOUT_MS, ...init } = options || {};
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const host = (() => {
        try {
          return new URL(String(url)).host;
        } catch {
          return 'upstream';
        }
      })();
      reject(new Error(`Request to ${host} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([sdkFetch(url, init), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
