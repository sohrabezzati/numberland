import { createHeroSmsClient, DEFAULT_BASE_URL } from '../../lib/herosms.js';
import { usdToMicros } from '../normalize.js';
import type { NumberOffer, VendorAdapter } from '../types.js';

/**
 * Hero-SMS: the sync snapshots the cheapest in-stock activation price + stock per service ×
 * country into number_offers. Purchases still re-check the price (maxPrice) at buy time; rental
 * prices are always read live.
 */
export const heroSmsAdapter: VendorAdapter = {
  id: 'herosms',
  kind: 'numbers',
  label: 'Hero-SMS',
  requiresKey: true,
  async fetchCatalog(ctx) {
    if (!ctx.apiKey) throw new Error('API key is not set for this vendor.');
    const client = createHeroSmsClient(ctx.apiKey, ctx.baseUrl || DEFAULT_BASE_URL);
    const r = await client.getOffers();
    if (!r.ok) throw new Error(`Offers request rejected: ${r.error}`);
    const offers: NumberOffer[] = [];
    for (const o of r.offers) {
      const w = usdToMicros(o.price);
      if (!o.service || !o.country || w <= 0) continue;
      offers.push({ serviceCode: o.service, countryId: o.country, wholesaleMicros: w, stock: Math.max(0, Math.round(o.stock)) });
    }
    if (offers.length === 0) throw new Error('Hero-SMS returned no offers.');
    return { offers };
  },
  async testConnection(ctx) {
    if (!ctx.apiKey) return { ok: false, error: 'API key is not set.' };
    const client = createHeroSmsClient(ctx.apiKey, ctx.baseUrl || DEFAULT_BASE_URL);
    const b = await client.getBalance();
    if (!b.ok) return { ok: false, error: b.error };
    // "Connected" must mean "can sync": also check the offers endpoint (REST auth).
    const offers = await client.getOffers({ services: ['tg'] });
    if (!offers.ok) {
      return { ok: false, balance: b.balance, currency: 'USD', error: `Balance OK (${b.balance} USD), but the offers API refused this key: ${offers.error}` };
    }
    return { ok: true, balance: b.balance, currency: 'USD' };
  },
};
