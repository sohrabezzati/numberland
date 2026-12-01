import { createSecondNumberClient, DEFAULT_BASE_URL, type PriceItem } from '../../lib/secondnumber.js';
import { POPULAR_SERVICE_CODES } from '../../lib/catalog.js';
import { usdToMicros } from '../normalize.js';
import type { NumberOffer, VendorAdapter } from '../types.js';

/**
 * SecondNumber (SMS-Activate style). The sync snapshots wholesale price + stock per service ×
 * country into number_offers (full list when the gateway allows it, else the popular services); purchases still re-check the live price (maxPrice).
 */
export const secondNumberAdapter: VendorAdapter = {
  id: 'secondnumber',
  kind: 'numbers',
  label: 'SecondNumber / SMS-Activate-compatible',
  requiresKey: true,
  async fetchCatalog(ctx) {
    if (!ctx.apiKey) throw new Error('API key is not set for this vendor.');
    const client = createSecondNumberClient(ctx.apiKey, ctx.baseUrl || DEFAULT_BASE_URL);
    const offers: NumberOffer[] = [];
    const add = (entries: PriceItem[], service?: string) => {
      for (const e of entries) {
        const w = usdToMicros(e.basePrice);
        const code = (service || e.service || '').toLowerCase();
        if (!code || !e.country || w <= 0) continue;
        offers.push({ serviceCode: code, countryId: String(e.country), wholesaleMicros: w, stock: Math.max(0, Math.round(e.phones || 0)) });
      }
    };

    // Some gateways serve the whole price list in one call; others require a service code.
    const all = await client.getPrices();
    if (all.ok && all.entries.length > 0) {
      add(all.entries);
      return { offers };
    }
    const codes = [...new Set(POPULAR_SERVICE_CODES.map((c) => c.toLowerCase()))];
    let failed = 0;
    let lastError = all.ok ? '' : all.error;
    for (let i = 0; i < codes.length; i += 4) {
      const batch = await Promise.allSettled(codes.slice(i, i + 4).map((code) => client.getPrices(code).then((r) => ({ code, r }))));
      for (const b of batch) {
        if (b.status === 'fulfilled' && b.value.r.ok) add(b.value.r.entries, b.value.code);
        else {
          failed++;
          lastError = b.status === 'rejected' ? String(b.reason) : b.value.r.error || lastError;
        }
      }
    }
    if (offers.length === 0) throw new Error(`Prices request rejected: ${lastError || 'no prices returned'}`);
    if (failed) console.warn(`[sync] secondnumber: ${failed}/${codes.length} service price lookups failed`);
    return { offers };
  },
  async testConnection(ctx) {
    if (!ctx.apiKey) return { ok: false, error: 'API key is not set.' };
    const client = createSecondNumberClient(ctx.apiKey, ctx.baseUrl || DEFAULT_BASE_URL);
    const r = await client.getBalance();
    if (!r.ok) return { ok: false, error: r.error };
    // The balance call can succeed while the account is still refused the price list (NO_ACCESS),
    // which is what the sync needs — check it too so "connected" means "can sync".
    const prices = await client.getPrices('tg');
    if (!prices.ok) {
      return {
        ok: false,
        balance: r.balance,
        currency: 'USD',
        error: `Balance OK (${r.balance} USD), but the provider refuses the price list: ${prices.error}. Ask the provider to enable price/API access for this key (or check its IP allow-list / minimum balance).`,
      };
    }
    return { ok: true, balance: r.balance, currency: 'USD' };
  },
};
