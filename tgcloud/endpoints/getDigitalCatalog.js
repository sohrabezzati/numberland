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
import { ensureCatalogFresh, snapshotReady, querySnapshot, listSnapshotCategories, pick } from '../lib/catalog_pull.js';

const ALL_LABEL = { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' };

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });

  const access = await checkAccess(user.id);
  if (!access.authorized) throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });

  const category = String(input?.category || 'all').toLowerCase();
  const query = String(input?.query || '').trim().toLowerCase();
  const inStockOnly = input?.inStockOnly === true || input?.inStockOnly === 'true';
  const force = input?.refresh === 1 || input?.refresh === '1' || input?.refresh === true;

  const lang = String(input?.lang || 'en').trim().toLowerCase();
  await ensureCatalogFresh({ force: force && access.isOwner }).catch(() => null);
  if (await snapshotReady()) {
    const [cats, pointsPerUsd, apiKey] = await Promise.all([listSnapshotCategories('digital'), getPointsPerUsd(), getProdSellerApiKey()]);
    const res = await querySnapshot({
      type: 'digital',
      category: category !== 'all' ? `digital-${category}` : null,
      query,
      page: 0,
      pageSize: 60,
      includeOutOfStock: !inStockOnly,
    });
    const items = res.items
      .map((p) => {
        const retailPriceUsd = Number(p.retail_micros) / 1e6;
        const retailCents = Math.max(1, Math.ceil(retailPriceUsd * 100));
        return {
          id: String(p.vendor_item_id),
          itemId: Number(p.id),
          title: pick(p.i18n, lang, 'title'),
          name: pick(p.i18n, lang, 'title'),
          description: pick(p.i18n, lang, 'description'),
          imageUrl: p.attrs.imageUrl || null,
          category: String(p.category_slug || 'digital-other').replace(/^digital-/, ''),
          deliveryType: String(p.attrs.deliveryType || 'instant'),
          sold: 0,
          inStock: p.status === 'published',
          requiresEmailActivation: Boolean(p.attrs.requiresEmailActivation),
          activationPrompt: pick(p.i18n, lang, 'instructions') || null,
          retailPriceUsd,
          retailCents,
          requiredPoints: Math.max(1, Math.ceil((retailCents / 100) * pointsPerUsd)),
        };
      })
      .sort((a, b) => (a.inStock === b.inStock ? 0 : a.inStock ? -1 : 1));
    return {
      categories: [
        { id: 'all', label: ALL_LABEL[lang] || ALL_LABEL.en, labelEn: 'All', labelFa: 'همه' },
        ...cats.map((c) => ({ id: c.slug.replace(/^digital-/, ''), label: c.i18n[lang] || c.i18n.en || c.slug, labelEn: c.i18n.en || c.slug, labelFa: c.i18n.fa || c.slug, count: c.count })),
      ],
      items,
      total: res.total,
      configured: Boolean(apiKey),
    };
  }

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

