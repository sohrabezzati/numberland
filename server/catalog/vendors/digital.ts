import { createProdSellerClient } from '../../lib/prodseller.js';
import { usdToMicros } from '../normalize.js';
import type { NormalizedItem, VendorAdapter } from '../types.js';

/** ProdSeller digital accounts / keys. */
export const prodsellerAdapter: VendorAdapter = {
  id: 'prodseller',
  kind: 'digital',
  label: 'ProdSeller (digital accounts)',
  requiresKey: true,
  async fetchCatalog(ctx) {
    if (!ctx.apiKey) throw new Error('API key is not set for this vendor.');
    const res = await createProdSellerClient(ctx.apiKey).listProducts(true);
    if (!res.ok) throw new Error(`Products request rejected: ${res.error}`);
    const items: NormalizedItem[] = res.products
      .filter((p) => p.id && p.name)
      .map((p) => ({
        vendorItemId: p.id,
        sourceTitle: p.name,
        sourceDescription: p.description || null,
        sourceInstructions: p.activationPrompt || null,
        categoryHint: p.category,
        wholesaleMicros: usdToMicros(p.price),
        minQty: 1,
        maxQty: null,
        stock: p.inStock ? null : 0,
        attrs: {
          imageUrl: p.imageUrl,
          deliveryType: p.deliveryType,
          requiresEmailActivation: p.requiresEmailActivation,
          sold: p.sold,
        },
        raw: p,
      }));
    return { items };
  },
  async testConnection(ctx) {
    if (!ctx.apiKey) return { ok: false, error: 'API key is not set.' };
    const r = await createProdSellerClient(ctx.apiKey).getBalance();
    return r.ok ? { ok: true, balance: String(r.balance), currency: 'USD' } : { ok: false, error: r.error };
  },
};
