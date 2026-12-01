/**
 * Outbound HTTP for provider clients and vendor adapters.
 *
 * - Every call gets a hard timeout (AbortSignal.timeout).
 * - `retries` applies ONLY to idempotent reads (catalog lists, balances, status checks). Never pass
 *   retries for a purchase / order-creating call: a retried order can double-charge at the vendor.
 * - Retries on network errors, 408/425/429 and 5xx, with exponential backoff + jitter, honouring
 *   Retry-After (seconds or HTTP date, capped at 60 s).
 */
export interface HttpOptions {
  timeoutMs?: number;
  /** Extra attempts after the first (idempotent requests only). Default 0. */
  retries?: number;
  /** Base backoff in ms (doubles each attempt). Default 500. */
  backoffMs?: number;
}

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function retryAfterMs(res: Response): number | null {
  const h = res.headers.get('retry-after');
  if (!h) return null;
  const secs = Number(h);
  if (Number.isFinite(secs)) return Math.min(secs * 1000, 60_000);
  const at = Date.parse(h);
  return Number.isFinite(at) ? Math.min(Math.max(at - Date.now(), 0), 60_000) : null;
}

/** fetch with timeout and optional retry. Resolves with the Response for any non-retryable status. */
export async function httpFetch(url: string, init: RequestInit = {}, opts: HttpOptions = {}): Promise<Response> {
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const retries = Math.max(0, opts.retries ?? 0);
  const backoff = opts.backoffMs ?? 500;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (attempt < retries && RETRYABLE_STATUS.has(res.status)) {
        const wait = retryAfterMs(res) ?? backoff * 2 ** attempt + Math.random() * backoff;
        await res.body?.cancel().catch(() => {});
        await sleep(wait);
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt >= retries) break;
      await sleep(backoff * 2 ** attempt + Math.random() * backoff);
    }
  }
  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
  throw new Error(/timeout|abort/i.test(msg) ? `Request timed out after ${timeoutMs} ms` : `Network error: ${msg}`);
}

/** GET/POST returning parsed JSON; throws HttpError on non-2xx. */
export async function httpJson<T = unknown>(url: string, init: RequestInit = {}, opts: HttpOptions = {}): Promise<T> {
  const res = await httpFetch(url, init, opts);
  const text = await res.text();
  if (!res.ok) throw new HttpError(`HTTP ${res.status} from ${new URL(url).host}`, res.status, text.slice(0, 500));
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(`Invalid JSON from ${new URL(url).host}`, res.status, text.slice(0, 500));
  }
}

export async function httpText(url: string, init: RequestInit = {}, opts: HttpOptions = {}): Promise<string> {
  const res = await httpFetch(url, init, opts);
  const text = await res.text();
  if (!res.ok) throw new HttpError(`HTTP ${res.status} from ${new URL(url).host}`, res.status, text.slice(0, 500));
  return text;
}
