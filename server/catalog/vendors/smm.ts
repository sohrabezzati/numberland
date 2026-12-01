import {
  PROSMM_API_URL,
  PROSMM_EN_SERVICES_URL,
  PROSMM_FA_SERVICES_URL,
  createProSmmClient,
  parseProSmmServicesHtml,
} from '../../lib/prosmm.js';
import { httpText } from '../../lib/http.js';
import { usdToMicros } from '../normalize.js';
import type { NormalizedItem, VendorAdapter, VendorContext } from '../types.js';

/** Maps one "SMM panel API v2" service row (action=services) to a normalized item. */
function fromV2Service(item: Record<string, unknown>): NormalizedItem | null {
  const sid = String(item.service ?? '').trim();
  if (!sid || !/^\d+$/.test(sid)) return null;
  const name = String(item.name || '').trim();
  if (!name) return null;
  const min = Math.max(1, Math.round(Number(item.min || 10)));
  return {
    vendorItemId: sid,
    sourceTitle: name,
    sourceGroup: String(item.category || 'General').trim(),
    categoryHint: String(item.category || ''),
    wholesaleMicros: usdToMicros(item.rate),
    minQty: min,
    maxQty: Math.max(min, Math.round(Number(item.max || 100000))),
    stock: null,
    attrs: {
      type: String(item.type || 'Default'),
      refill: Boolean(item.refill),
      cancel: Boolean(item.cancel),
    },
    raw: item,
  };
}

const SCRAPE = { timeoutMs: 30_000, retries: 1 };

/** Built-in ProSMM: API v2 with a key, public price list without one; plus the vendor's own Persian list. */
export const prosmmAdapter: VendorAdapter = {
  id: 'prosmm',
  kind: 'smm',
  label: 'ProSMM (SMM panel)',
  requiresKey: false,
  async fetchCatalog(ctx: VendorContext) {
    const wantFa = ctx.vendor.config.scrapeFa !== false;
    const faPromise = wantFa
      ? httpText(PROSMM_FA_SERVICES_URL, {}, SCRAPE)
          .then(parseProSmmServicesHtml)
          .catch(() => null)
      : Promise.resolve(null);

    let items: NormalizedItem[] = [];
    if (ctx.apiKey) {
      const res = await createProSmmClient(ctx.apiKey, ctx.baseUrl || PROSMM_API_URL).getServices();
      if (!res.ok) throw new Error(`Services request rejected: ${res.error}`);
      items = res.services.map(fromV2Service).filter((x): x is NormalizedItem => !!x);
    } else {
      const parsed = parseProSmmServicesHtml(await httpText(PROSMM_EN_SERVICES_URL, {}, SCRAPE));
      for (const [sid, en] of parsed.services) {
        items.push({
          vendorItemId: String(sid),
          sourceTitle: en.name,
          sourceGroup: en.category || 'General',
          categoryHint: en.category,
          wholesaleMicros: usdToMicros(en.rateUsd),
          minQty: en.minQty,
          maxQty: en.maxQty,
          stock: null,
          attrs: { type: 'Default', refill: false, cancel: false, source: 'public_list' },
          raw: en,
        });
      }
    }

    const fa = await faPromise;
    if (fa) {
      for (const it of items) {
        const f = fa.services.get(Number(it.vendorItemId));
        if (f) it.vendorTranslations = { fa: { title: f.name, group: f.category } };
      }
    }
    return { items };
  },
  async testConnection(ctx) {
    if (!ctx.apiKey) return { ok: false, error: 'No API key set (public price list will be used for sync).' };
    const r = await createProSmmClient(ctx.apiKey, ctx.baseUrl || PROSMM_API_URL).getBalance();
    return r.ok ? { ok: true, balance: r.balance, currency: r.currency } : { ok: false, error: r.error };
  },
};

/** Any SMM panel exposing the standard "API v2" (action=services/add/status/refill/cancel). */
export const smmV2Adapter: VendorAdapter = {
  id: 'smmv2',
  kind: 'smm',
  label: 'Generic SMM panel (API v2)',
  requiresKey: true,
  async fetchCatalog(ctx) {
    if (!ctx.baseUrl) throw new Error('API URL is not set for this vendor.');
    if (!ctx.apiKey) throw new Error('API key is not set for this vendor.');
    const res = await createProSmmClient(ctx.apiKey, ctx.baseUrl).getServices();
    if (!res.ok) throw new Error(`Services request rejected: ${res.error}`);
    return { items: res.services.map(fromV2Service).filter((x): x is NormalizedItem => !!x) };
  },
  async testConnection(ctx) {
    if (!ctx.baseUrl || !ctx.apiKey) return { ok: false, error: 'API URL and key are required.' };
    const r = await createProSmmClient(ctx.apiKey, ctx.baseUrl).getBalance();
    return r.ok ? { ok: true, balance: r.balance, currency: r.currency } : { ok: false, error: r.error };
  },
};
