import { httpFetch } from './http.js';

/**
 * Hero-SMS client (numbers only). Spec: docs/hero-sms-openapi.json.
 *
 * Two surfaces of the same account:
 * - REST  `${base}/api/v1/...`, header `Authorization: ApiKey <key>` — activations, offers, OTPs,
 *   replace / reactivate / prolong.
 * - SMS-Activate-compatible `${base}/stubs/handler_api.php?api_key=...&action=...` — balance,
 *   text status, resend (setStatus 3), operators, rent prices.
 *
 * Money rule: only idempotent reads retry. Buy / replace / reactivate / prolong / cancel never retry
 * (a retried purchase can double-charge at the vendor).
 */
export const DEFAULT_BASE_URL = 'https://hero-sms.com';
export const DEFAULT_MARKUP_PERCENT = 20;
/** Rental durations Hero-SMS accepts, in hours. */
export const RENT_DURATIONS = [24, 72, 168, 336, 720, 1440, 2160, 4320] as const;

export function applyMarkup(basePrice: number, markupPercent = DEFAULT_MARKUP_PERCENT): number | null {
  const num = Number(basePrice);
  if (!Number.isFinite(num) || num < 0) return null;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_MARKUP_PERCENT;
  return Math.round(num * (1 + pct / 100) * 100) / 100;
}

export type HeroResult<T> = ({ ok: true } & T) | { ok: false; error: string; status?: number; code?: string; info?: Record<string, unknown> };

export interface HeroOtp {
  id: string;
  code: string | null;
  text: string | null;
  from: string | null;
  receivedAt: string | null;
  type: string;
}

export interface HeroActivation {
  id: string;
  phone: string;
  service: string;
  country: string;
  operator: string | null;
  /** Wholesale price actually charged by Hero-SMS (USD). */
  price: number;
  status: number;
  /** 1 = activation, 2 = rent. */
  subtype: number;
  createdAt: string | null;
  expiresAt: string | null;
  lastOtp: HeroOtp | null;
}

export interface HeroOffer {
  service: string;
  country: string;
  /** Cheapest price that currently has stock (USD). */
  price: number;
  stock: number;
}

export interface ExtendOption {
  hours: number;
  price: number;
}

/** Text status from the compatible API, normalized. */
export type ActivationState = 'WAIT_CODE' | 'WAIT_RESEND' | 'WAIT_RETRY' | 'OK' | 'CANCEL';

const ERROR_TEXT: Record<string, string> = {
  BAD_KEY: 'Invalid Hero-SMS API key.',
  UNAUTHORIZED: 'Invalid Hero-SMS API key.',
  UNAUTHENTICATED: 'Invalid Hero-SMS API key.',
  NO_NUMBERS: 'No numbers available for this service and country right now.',
  NO_BALANCE: 'The platform provider balance is too low. Please contact support.',
  PAYMENT_REQUIRED: 'The platform provider balance is too low. Please contact support.',
  NO_ACTIVATION: 'Activation not found or already closed.',
  EARLY_CANCEL_DENIED: 'This number cannot be cancelled yet. Please wait a couple of minutes.',
};

function friendly(status: number, body: unknown, raw: string): { error: string; code: string; info?: Record<string, unknown> } {
  const b = (body && typeof body === 'object' ? body : {}) as { title?: string; details?: string; info?: Record<string, unknown> };
  const title = String(b.title || '').trim();
  const details = String(b.details || '').trim();
  const key = (title || raw).toUpperCase().replace(/[^A-Z_]/g, '_').replace(/_+$/, '');
  if (ERROR_TEXT[key]) return { error: ERROR_TEXT[key], code: key, info: b.info };
  if (status === 401) return { error: ERROR_TEXT.BAD_KEY, code: 'BAD_KEY' };
  if (status === 402) return { error: ERROR_TEXT.NO_BALANCE, code: 'NO_BALANCE' };
  if (/numbers gone|no numbers/i.test(details)) return { error: ERROR_TEXT.NO_NUMBERS, code: 'NO_NUMBERS', info: b.info };
  if (/maximum price is less/i.test(details)) return { error: 'The price changed. Please refresh and try again.', code: 'PRICE_CHANGED', info: b.info };
  if (status === 404) return { error: details || ERROR_TEXT.NO_ACTIVATION, code: 'NOT_FOUND', info: b.info };
  return { error: details || title || raw.slice(0, 200) || `Hero-SMS HTTP ${status}`, code: title || `HTTP_${status}`, info: b.info };
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v));

function mapOtp(o: Record<string, unknown> | null | undefined): HeroOtp | null {
  if (!o || typeof o !== 'object') return null;
  return {
    id: s(o.id),
    code: o.smsCode != null ? s(o.smsCode) : o.code != null ? s(o.code) : null,
    text: o.smsText != null ? s(o.smsText) : o.text != null ? s(o.text) : null,
    from: o.phoneFrom != null ? s(o.phoneFrom) : null,
    receivedAt: o.receivedAt != null ? s(o.receivedAt) : o.date != null ? s(o.date) : null,
    type: s(o.type || o.verificationType || 'sms'),
  };
}

function mapActivation(a: Record<string, unknown>): HeroActivation {
  return {
    id: s(a.id ?? a.activationId),
    phone: s(a.phone ?? a.phoneNumber).replace(/^\+/, ''),
    service: s(a.service ?? a.serviceCode),
    country: s(a.country ?? a.countryCode),
    operator: a.operator ? s(a.operator) : a.activationOperator ? s(a.activationOperator) : null,
    price: Number(a.price ?? a.activationCost ?? 0) || 0,
    status: Number(a.status ?? a.activationStatus ?? 4) || 4,
    subtype: Number(a.subtype ?? 1) || 1,
    createdAt: a.createdAt ? s(a.createdAt) : a.activationTime ? s(a.activationTime) : null,
    expiresAt: a.expiredAt ? s(a.expiredAt) : a.activationEndTime ? s(a.activationEndTime) : null,
    lastOtp: mapOtp(a.otpLast as Record<string, unknown> | null),
  };
}

function mapOptions(data: unknown): ExtendOption[] {
  const opts = ((data as { data?: { options?: unknown[] } })?.data?.options || []) as Array<Record<string, unknown>>;
  const out: ExtendOption[] = [];
  for (const o of opts) {
    const d = (o.duration || {}) as { value?: number; unit?: string };
    const value = Number(d.value ?? o.duration);
    const hours = d.unit === 'minute' ? value / 60 : value;
    const price = Number(o.price);
    if (Number.isFinite(hours) && hours > 0 && Number.isFinite(price) && price >= 0) out.push({ hours, price });
  }
  return out.sort((a, b) => a.hours - b.hours);
}

/** Cheapest in-stock price from an offers cell `{prices, counts, map}`. */
function pickOfferPrice(cell: Record<string, unknown>): { price: number; stock: number } | null {
  const prices = (cell.prices || {}) as Record<string, unknown>;
  const counts = (cell.counts || {}) as Record<string, unknown>;
  const map = (cell.map || {}) as Record<string, unknown>;
  const total = Number(counts.total ?? 0) || 0;
  if (total <= 0) return null;
  const def = Number(prices.default);
  if (Number(counts.defaultPrice ?? 0) > 0 && Number.isFinite(def) && def > 0) return { price: def, stock: total };
  const keyed = Object.entries(map)
    .map(([p, q]) => ({ p: Number(p), q: Number(q) }))
    .filter((x) => Number.isFinite(x.p) && x.p > 0 && x.q > 0)
    .sort((a, b) => a.p - b.p);
  if (keyed.length) return { price: keyed[0].p, stock: total };
  const min = Number(prices.min ?? prices.retail ?? prices.default);
  return Number.isFinite(min) && min > 0 ? { price: min, stock: total } : null;
}

export function createHeroSmsClient(apiKey: string, baseUrl = DEFAULT_BASE_URL) {
  const base = (baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '').replace(/\/(api\/v1|stubs\/handler_api\.php)$/, '');
  const restBase = `${base}/api/v1`;
  const compatBase = `${base}/stubs/handler_api.php`;

  async function rest<T = unknown>(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    opts: { query?: Record<string, string | number | undefined>; body?: unknown; read?: boolean; timeoutMs?: number } = {},
  ): Promise<HeroResult<{ data: T; status: number }>> {
    const qs = Object.entries(opts.query || {})
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    const url = `${restBase}${path}${qs ? `?${qs}` : ''}`;
    const res = await httpFetch(
      url,
      {
        method,
        headers: {
          Authorization: `ApiKey ${apiKey}`,
          Accept: 'application/json',
          ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      },
      { timeoutMs: opts.timeoutMs ?? 25_000, retries: opts.read ? 2 : 0 },
    );
    const raw = await res.text();
    let json: unknown = null;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch {}
    if (!res.ok) return { ok: false, status: res.status, ...friendly(res.status, json, raw) };
    return { ok: true, data: json as T, status: res.status };
  }

  async function compat(params: Record<string, string | number | undefined>, read: boolean): Promise<{ status: number; raw: string; json: unknown }> {
    const pairs = Object.entries({ api_key: apiKey, ...params })
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    const res = await httpFetch(`${compatBase}?${pairs.join('&')}`, { headers: { Accept: 'application/json, text/plain, */*' } }, {
      timeoutMs: 25_000,
      retries: read ? 2 : 0,
    });
    const raw = (await res.text()).trim();
    let json: unknown = null;
    try {
      json = raw.startsWith('{') || raw.startsWith('[') || raw.startsWith('"') ? JSON.parse(raw) : null;
    } catch {}
    return { status: res.status, raw: typeof json === 'string' ? json : raw, json };
  }

  return {
    async getBalance(): Promise<HeroResult<{ balance: string }>> {
      const r = await compat({ action: 'getBalance' }, true);
      const m = r.raw.match(/^ACCESS_BALANCE\s*:\s*(.+)$/i);
      return m ? { ok: true, balance: m[1].trim() } : { ok: false, status: r.status, ...friendly(r.status, r.json, r.raw) };
    },

    /** Activation (SMS) offers: cheapest in-stock price + stock per service × country. */
    async getOffers(filter: { services?: string[]; countries?: string[] } = {}): Promise<HeroResult<{ offers: HeroOffer[] }>> {
      const offers: HeroOffer[] = [];
      for (let page = 1; page <= 50; page++) {
        const r = await rest<{ data?: Record<string, Record<string, Record<string, unknown>>>; meta?: { hasMore?: boolean } }>(
          'GET',
          '/activations/offers/sms',
          {
            query: { services: filter.services?.join(','), countries: filter.countries?.join(','), page: page > 1 ? page : undefined },
            read: true,
            timeoutMs: 60_000,
          },
        );
        if (!r.ok) return page === 1 ? r : { ok: true, offers };
        for (const [service, byCountry] of Object.entries(r.data?.data || {})) {
          for (const [country, cell] of Object.entries(byCountry || {})) {
            const p = pickOfferPrice(cell || {});
            if (p) offers.push({ service: service.toLowerCase(), country: String(country), price: p.price, stock: p.stock });
          }
        }
        if (!r.data?.meta?.hasMore) break;
      }
      return { ok: true, offers };
    },

    /** Rental prices for one service: country → hours → {price, count}. */
    async getRentPrices(service: string, country?: string, operator?: string): Promise<HeroResult<{ byCountry: Record<string, (ExtendOption & { count: number })[]> }>> {
      const r = await compat({ action: 'serviceCountRent', service, country, operator, currency: 840 }, true);
      if (r.status >= 400 || !r.json || typeof r.json !== 'object') return { ok: false, status: r.status, ...friendly(r.status, r.json, r.raw) };
      const src = r.json as Record<string, Record<string, { price?: number; count?: number }>>;
      const byCountry: Record<string, (ExtendOption & { count: number })[]> = {};
      for (const [cid, byDur] of Object.entries(src)) {
        if (!byDur || typeof byDur !== 'object') continue;
        const list = Object.entries(byDur)
          .map(([h, v]) => ({ hours: Number(h), price: Number(v?.price), count: Number(v?.count ?? 0) || 0 }))
          .filter((x) => Number.isFinite(x.hours) && x.hours > 0 && Number.isFinite(x.price) && x.price > 0)
          .sort((a, b) => a.hours - b.hours);
        if (list.length) byCountry[String(cid)] = list;
      }
      return { ok: true, byCountry };
    },

    async getOperators(country?: string): Promise<HeroResult<{ byCountry: Record<string, string[]> }>> {
      const r = await compat({ action: 'getOperators', country }, true);
      const j = r.json as { countryOperators?: Record<string, string[]> } | null;
      if (!j || !j.countryOperators) return { ok: false, status: r.status, ...friendly(r.status, r.json, r.raw) };
      const byCountry: Record<string, string[]> = {};
      for (const [cid, ops] of Object.entries(j.countryOperators)) {
        const list = (Array.isArray(ops) ? ops : []).map(String).filter((o) => o && o !== 'any');
        byCountry[String(cid)] = list;
      }
      return { ok: true, byCountry };
    },

    /** Non-standard activation lifetimes in minutes: service → country → minutes. */
    async getCustomLifetimes(): Promise<HeroResult<{ data: Record<string, Record<string, number>> }>> {
      const r = await rest<{ data?: Record<string, Record<string, number>> }>('GET', '/classifiers/activations/custom-durations', { read: true });
      return r.ok ? { ok: true, data: r.data?.data || {} } : r;
    },

    /** Buys ONE activation (or a rent when `durationHours` is set). Never retried. */
    async buy(input: {
      service: string;
      country: string;
      operator?: string;
      maxPrice?: number;
      durationHours?: number;
      phoneException?: string;
      resellerUserId?: string;
    }): Promise<HeroResult<{ activation: HeroActivation }>> {
      const body: Record<string, unknown> = {
        service: input.service,
        country: Number(input.country),
        amount: 1,
        verificationType: 'sms',
      };
      if (input.operator) body.operator = input.operator;
      if (input.maxPrice && input.maxPrice > 0) body.maxPrice = Math.max(0.0067, Math.ceil(input.maxPrice * 10_000) / 10_000);
      if (input.durationHours) body.duration = input.durationHours;
      if (input.phoneException) body.phoneException = input.phoneException;
      if (input.resellerUserId) body.resellerUserId = input.resellerUserId.slice(0, 36);
      const r = await rest<{ data?: Record<string, unknown>[] }>('POST', '/activations', { body });
      if (!r.ok) return r;
      const a = r.data?.data?.[0];
      if (!a) return { ok: false, error: 'Hero-SMS returned no activation.', code: 'EMPTY' };
      return { ok: true, activation: mapActivation(a) };
    },

    /** Text status (compatible API): the most reliable lifecycle signal. */
    async getStatus(id: string): Promise<HeroResult<{ state: ActivationState; code: string | null }>> {
      const r = await compat({ action: 'getStatus', id }, true);
      const raw = r.raw;
      if (/^STATUS_WAIT_CODE$/i.test(raw)) return { ok: true, state: 'WAIT_CODE', code: null };
      if (/^STATUS_WAIT_RESEND$/i.test(raw)) return { ok: true, state: 'WAIT_RESEND', code: null };
      if (/^STATUS_CANCEL$/i.test(raw)) return { ok: true, state: 'CANCEL', code: null };
      const retry = raw.match(/^STATUS_WAIT_RETRY\s*:\s*(.+)$/i);
      if (retry) return { ok: true, state: 'WAIT_RETRY', code: retry[1].trim() };
      const ok = raw.match(/^STATUS_OK\s*:\s*(.+)$/i);
      if (ok) return { ok: true, state: 'OK', code: ok[1].trim().replace(/^['"]|['"]$/g, '') };
      return { ok: false, status: r.status, ...friendly(r.status, r.json, raw) };
    },

    /** Every OTP received on the activation (newest first). */
    async getOtps(id: string): Promise<HeroResult<{ otps: HeroOtp[] }>> {
      const r = await rest<{ data?: Record<string, unknown>[] }>('GET', `/activations/${encodeURIComponent(id)}/otp`, { query: { size: 100 }, read: true });
      if (!r.ok) return r;
      const otps = (r.data?.data || []).map((o) => mapOtp(o)).filter((o): o is HeroOtp => Boolean(o));
      return { ok: true, otps };
    },

    /** Ask for another SMS on the same number. */
    async requestResend(id: string): Promise<HeroResult<{ raw: string }>> {
      const r = await compat({ action: 'setStatus', id, status: 3 }, false);
      return /^ACCESS_/i.test(r.raw) ? { ok: true, raw: r.raw } : { ok: false, status: r.status, ...friendly(r.status, r.json, r.raw) };
    },

    async finish(id: string): Promise<HeroResult<{}>> {
      const r = await rest('POST', `/activations/${encodeURIComponent(id)}/finish`);
      return r.ok ? { ok: true } : r;
    },

    /** Cancel + provider refund. Only allowed before an OTP (or within 40 min for 24h+ lifetimes). */
    async cancel(id: string): Promise<HeroResult<{}>> {
      const r = await rest('DELETE', `/activations/${encodeURIComponent(id)}`);
      return r.ok ? { ok: true } : r;
    },

    /** Swap the number: returns the new activation. */
    async replace(id: string): Promise<HeroResult<{ activation: HeroActivation }>> {
      const r = await rest<{ data?: Record<string, unknown>[] }>('POST', `/activations/${encodeURIComponent(id)}/replace`);
      if (!r.ok) return r;
      const a = r.data?.data?.[0];
      return a ? { ok: true, activation: mapActivation(a) } : { ok: false, error: 'Hero-SMS returned no activation.', code: 'EMPTY' };
    },

    async reactivateOptions(id: string): Promise<HeroResult<{ options: ExtendOption[] }>> {
      const r = await rest('GET', `/activations/${encodeURIComponent(id)}/reactivate/options`, { read: true });
      return r.ok ? { ok: true, options: mapOptions(r.data) } : r;
    },

    async reactivate(id: string, hours?: number): Promise<HeroResult<{ activation: HeroActivation }>> {
      const r = await rest<{ data?: Record<string, unknown>[] }>('POST', `/activations/${encodeURIComponent(id)}/reactivate`, {
        body: hours ? { duration: hours } : {},
      });
      if (!r.ok) return r;
      const a = r.data?.data?.[0];
      return a ? { ok: true, activation: mapActivation(a) } : { ok: false, error: 'Hero-SMS returned no activation.', code: 'EMPTY' };
    },

    async prolongOptions(id: string): Promise<HeroResult<{ options: ExtendOption[] }>> {
      const r = await rest('GET', `/activations/${encodeURIComponent(id)}/prolong/options`, { read: true });
      return r.ok ? { ok: true, options: mapOptions(r.data) } : r;
    },

    async prolong(id: string, hours: number): Promise<HeroResult<{ activation: HeroActivation | null }>> {
      const r = await rest<{ data?: Record<string, unknown>[] }>('POST', `/activations/${encodeURIComponent(id)}/prolong`, { body: { duration: hours } });
      if (!r.ok) return r;
      const a = r.data?.data?.[0];
      return { ok: true, activation: a ? mapActivation(a) : null };
    },

    async prolongHistory(id: string): Promise<HeroResult<{ items: unknown[] }>> {
      const r = await rest<{ data?: unknown[] }>('GET', `/activations/${encodeURIComponent(id)}/prolong/history`, { read: true });
      return r.ok ? { ok: true, items: r.data?.data || [] } : r;
    },

    // ----- Admin-only reads -----
    async getActive(page = 1, size = 50): Promise<HeroResult<{ items: HeroActivation[]; total: number }>> {
      const r = await rest<{ data?: Record<string, unknown>[]; meta?: { total?: number } }>('GET', '/activations', { query: { page, size }, read: true });
      return r.ok ? { ok: true, items: (r.data?.data || []).map(mapActivation), total: Number(r.data?.meta?.total ?? 0) } : r;
    },

    async getHistory(fromIso: string, toIso: string, page = 1, size = 50): Promise<HeroResult<{ items: HeroActivation[]; total: number }>> {
      const r = await rest<{ data?: Record<string, unknown>[]; meta?: { total?: number } }>('GET', '/activations/history', {
        query: { from: fromIso, to: toIso, page, size },
        read: true,
      });
      return r.ok ? { ok: true, items: (r.data?.data || []).map(mapActivation), total: Number(r.data?.meta?.total ?? 0) } : r;
    },

    async getStats(date?: string): Promise<HeroResult<{ data: unknown }>> {
      const r = await rest<{ data?: unknown }>('GET', '/activations/stats', { query: { date }, read: true });
      return r.ok ? { ok: true, data: r.data?.data ?? r.data } : r;
    },
  };
}

export type HeroSmsClient = ReturnType<typeof createHeroSmsClient>;
