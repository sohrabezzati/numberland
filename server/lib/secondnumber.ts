import { httpFetch } from './http.js';

export const DEFAULT_BASE_URL = 'https://secondnumber.io/stubs/handler_api.php';
export const DEFAULT_MARKUP_PERCENT = 20;

export const ActivationSetStatus = {
  SMS_SENT: 1,
  REQUEST_MORE_SMS: 3,
  COMPLETE: 6,
  CANCEL: 8,
} as const;

export function applyMarkup(basePrice: number, markupPercent = DEFAULT_MARKUP_PERCENT): number | null {
  const num = Number(basePrice);
  if (!Number.isFinite(num) || num < 0) return null;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_MARKUP_PERCENT;
  return Math.round(num * (1 + pct / 100) * 100) / 100;
}

function buildUrl(baseUrl: string, params: Record<string, string | number | undefined>) {
  const pairs: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
  }
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}${pairs.join('&')}`;
}

function formatError(code: string) {
  const errors: Record<string, string> = {
    BAD_KEY: 'Invalid gateway API key (BAD_KEY).',
    BAD_SERVICE: 'Unsupported service code.',
    NO_NUMBERS: 'No virtual numbers currently available for this service and country.',
    NO_BALANCE: 'Insufficient platform gateway balance.',
    NO_ACTIVATION: 'Activation ID not found or expired.',
    EARLY_CANCEL_DENIED: 'Cannot cancel yet — please wait a couple of minutes.',
    ERROR_SQL: 'Temporary gateway error. Please retry shortly.',
  };
  return errors[code] || `Gateway Error: ${code}`;
}

export interface PriceItem {
  service: string;
  country: string;
  basePrice: number;
  phones: number;
}

function parsePricesPayload(data: unknown, requestedService?: string, requestedCountry?: string) {
  const entries: PriceItem[] = [];
  const byCountry = new Map<string, PriceItem>();
  const byService = new Map<string, PriceItem>();
  if (!data || typeof data !== 'object') return { entries, byCountry, byService };

  const push = (item: PriceItem) => {
    entries.push(item);
    byCountry.set(item.country, item);
    byService.set(item.service.toLowerCase(), item);
  };

  if (Array.isArray(data)) {
    for (const row of data as Record<string, unknown>[]) {
      if (!row || typeof row !== 'object') continue;
      const service = String(row.service_code ?? row.service ?? requestedService ?? '').trim();
      const country = String(row.country_code ?? row.country ?? requestedCountry ?? '').trim();
      const basePrice = Number(row.cost ?? row.price);
      const phones = Number(row.count ?? row.phones ?? 0);
      if (service && country && Number.isFinite(basePrice)) {
        push({ service, country, basePrice, phones: Number.isFinite(phones) ? phones : 0 });
      }
    }
    return { entries, byCountry, byService };
  }

  const obj = data as Record<string, Record<string, unknown>>;
  for (const [outerKey, outerVal] of Object.entries(obj)) {
    if (!outerVal || typeof outerVal !== 'object') continue;
    if (outerVal.price !== undefined || outerVal.cost !== undefined) {
      const basePrice = Number(outerVal.price ?? outerVal.cost);
      const phones = Number(outerVal.phones ?? outerVal.count ?? 0);
      if (!Number.isFinite(basePrice)) continue;
      push({
        service: requestedService ? String(requestedService) : outerKey,
        country: requestedCountry ? String(requestedCountry) : outerKey,
        basePrice,
        phones: Number.isFinite(phones) ? phones : 0,
      });
      continue;
    }

    for (const [innerKey, leafRaw] of Object.entries(outerVal)) {
      const leaf = leafRaw as Record<string, unknown>;
      if (!leaf || typeof leaf !== 'object') continue;
      const basePrice = Number(leaf.price ?? leaf.cost);
      const phones = Number(leaf.phones ?? leaf.count ?? 0);
      if (!Number.isFinite(basePrice)) continue;
      const outerIsCountry =
        (requestedCountry && outerKey === String(requestedCountry)) ||
        (requestedService && innerKey.toLowerCase() === requestedService.toLowerCase()) ||
        (/^\d+$/.test(outerKey) && !/^\d+$/.test(innerKey));
      push({
        service: outerIsCountry ? innerKey : outerKey,
        country: outerIsCountry ? outerKey : innerKey,
        basePrice,
        phones: Number.isFinite(phones) ? phones : 0,
      });
    }
  }
  return { entries, byCountry, byService };
}

export function createSecondNumberClient(apiKey: string, baseUrl = DEFAULT_BASE_URL) {
  async function request(params: Record<string, string | number | undefined>) {
    const url = buildUrl(baseUrl || DEFAULT_BASE_URL, { api_key: apiKey, ...params });
    // Price/status/balance reads retry; getNumber / setStatus never do.
    const idempotent = ['getBalance', 'getPrices', 'getStatus'].includes(String(params.action));
    const res = await httpFetch(url, { headers: { Accept: 'application/json, text/plain, */*' } }, {
      timeoutMs: params.action === 'getPrices' ? 45_000 : 20_000,
      retries: idempotent ? 2 : 0,
    });
    if (!res.ok) throw new Error(`Gateway HTTP ${res.status}`);
    return (await res.text()).trim();
  }

  return {
    async getBalance() {
      const raw = await request({ action: 'getBalance' });
      const m = raw.match(/^ACCESS_BALANCE\s*[:\-]\s*(.+)$/i);
      return m ? { ok: true as const, balance: m[1].trim() } : { ok: false as const, error: formatError(raw) };
    },
    async getPrices(service?: string, country?: string) {
      const raw = await request({ action: 'getPrices', service, country });
      if (!raw || (!raw.startsWith('{') && !raw.startsWith('['))) {
        return { ok: false as const, error: formatError(raw), entries: [] as PriceItem[], byCountry: new Map<string, PriceItem>(), byService: new Map<string, PriceItem>() };
      }
      try {
        const parsed = JSON.parse(raw);
        return { ok: true as const, ...parsePricesPayload(parsed, service, country) };
      } catch {
        return { ok: false as const, error: 'Invalid gateway pricing response.', entries: [] as PriceItem[], byCountry: new Map<string, PriceItem>(), byService: new Map<string, PriceItem>() };
      }
    },
    async getNumber(service: string, country: string, maxPrice?: number) {
      const raw = await request({ action: 'getNumber', service, country, maxPrice });
      const m = raw.match(/^ACCESS_NUMBER\s*[:\-]\s*([^:\-\s]+)\s*[:\-]\s*(.+)$/i);
      return m
        ? { ok: true as const, activationId: m[1].trim(), phoneNumber: m[2].trim() }
        : { ok: false as const, error: formatError(raw) };
    },
    async getStatus(activationId: string) {
      const raw = await request({ action: 'getStatus', id: activationId });
      if (/^STATUS_WAIT_CODE$/i.test(raw)) return { ok: true as const, state: 'WAIT_CODE' as const, code: null };
      if (/^STATUS_WAIT_RESEND$/i.test(raw)) return { ok: true as const, state: 'WAIT_RESEND' as const, code: null };
      if (/^STATUS_CANCEL$/i.test(raw)) return { ok: true as const, state: 'CANCEL' as const, code: null };
      const m = raw.match(/^STATUS_OK\s*[:\-]\s*(.+)$/i);
      if (m) return { ok: true as const, state: 'OK' as const, code: m[1].trim().replace(/^['"]|['"]$/g, '') };
      return { ok: false as const, state: 'ERROR' as const, code: null, error: formatError(raw) };
    },
    async setStatus(activationId: string, status: number) {
      const raw = await request({ action: 'setStatus', id: activationId, status });
      return /^ACCESS_/i.test(raw)
        ? { ok: true as const, raw }
        : { ok: false as const, error: formatError(raw), raw };
    },
  };
}

