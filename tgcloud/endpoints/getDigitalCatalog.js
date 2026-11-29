import { EndpointError } from 'sdk';
import {
  checkAccess,
  getProdSellerApiKey,
  getDigitalMarkupPercent,
  getPointsPerUsd,
} from '../lib/store.js';
import {
  DIGITAL_CATEGORIES,
  createProdSellerClient,
  applyDigitalMarkup,
} from '../lib/prodseller.js';

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const category = String(input?.category || 'all').toLowerCase();
  const query = String(input?.query || '').trim().toLowerCase();
  const inStockOnly = input?.inStockOnly === true || input?.inStockOnly === 'true';
  const force = input?.refresh === 1 || input?.refresh === '1' || input?.refresh === true;

  const [apiKey, markupPercent, pointsPerUsd] = await Promise.all([
    getProdSellerApiKey(),
    getDigitalMarkupPercent(),
    getPointsPerUsd(),
  ]);

  if (!apiKey) {
    return {
      categories: DIGITAL_CATEGORIES,
      items: [],
      total: 0,
      markupPercent,
      configured: false,
    };
  }

  const res = await createProdSellerClient(apiKey).listProducts(force);
  if (!res.ok) {
    throw new EndpointError(res.error || 'Could not load Digital Accounts catalog.', { code: 'PROVIDER_ERROR' });
  }

  let items = res.products;
  if (category && category !== 'all') items = items.filter((p) => p.category === category);
  if (inStockOnly) items = items.filter((p) => p.inStock);
  if (query) items = items.filter((p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query));

  const sorted = [...items].sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    return b.sold - a.sold;
  });

  return {
    categories: DIGITAL_CATEGORIES,
    items: sorted.map((p) => {
      const retailPriceUsd = applyDigitalMarkup(p.price, markupPercent);
      const retailCents = Math.max(1, Math.ceil(retailPriceUsd * 100));
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        imageUrl: p.imageUrl,
        category: p.category,
        deliveryType: p.deliveryType,
        sold: p.sold,
        inStock: p.inStock,
        requiresEmailActivation: p.requiresEmailActivation,
        activationPrompt: p.activationPrompt,
        retailPriceUsd,
        retailCents,
        requiredPoints: Math.max(1, Math.ceil((retailCents / 100) * pointsPerUsd)),
      };
    }),
    total: sorted.length,
    markupPercent,
    configured: true,
  };
}

