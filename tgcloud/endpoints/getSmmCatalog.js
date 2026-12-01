import { EndpointError } from 'sdk';
import {
  checkAccess,
  getSmmMarkupPercent,
  getPointsPerUsd,
  getProSmmApiKey,
} from '../lib/store.js';
import {
  SMM_PLATFORMS,
  applySmmMarkup,
  syncSmmCatalog,
  listSmmCategories,
  querySmmServices,
} from '../lib/prosmm.js';
import { ensureCatalogFresh, snapshotReady, querySnapshot, listSnapshotCategories, listSnapshotGroups, pick } from '../lib/catalog_pull.js';

const ALL_LABEL = { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' };

/** Unified-catalog response (same shape as the self-hosted /api/smm/catalog). */
async function fromSnapshot({ platform, categoryEn, query, page, pageSize, lang }) {
  const [cats, pointsPerUsd, smmKey] = await Promise.all([listSnapshotCategories('smm'), getPointsPerUsd(), getProSmmApiKey()]);
  const categorySlug = platform && platform !== 'all' ? `smm-${platform}` : null;
  const [res, groups] = await Promise.all([
    querySnapshot({ type: 'smm', category: categorySlug, group: categoryEn, query, page, pageSize }),
    listSnapshotGroups(categorySlug, lang),
  ]);
  return {
    platforms: [
      { id: 'all', label: ALL_LABEL[lang] || ALL_LABEL.en, labelEn: 'All', labelFa: 'همه' },
      ...cats.map((c) => ({
        id: c.slug.replace(/^smm-/, ''),
        label: c.i18n[lang] || c.i18n.en || c.slug,
        labelEn: c.i18n.en || c.slug,
        labelFa: c.i18n.fa || c.i18n.en || c.slug,
        count: c.count,
      })),
    ],
    categories: groups,
    items: res.items.map((s) => {
      const retail = Number(s.retail_micros) / 1e6;
      return {
        itemId: Number(s.id),
        serviceId: Number(s.vendor_item_id),
        platform: String(s.category_slug || 'smm-other').replace(/^smm-/, ''),
        title: pick(s.i18n, lang, 'title'),
        groupLabel: pick(s.i18n, lang, 'group'),
        categoryEn: pick(s.i18n, 'en', 'group'),
        categoryFa: pick(s.i18n, 'fa', 'group'),
        nameEn: pick(s.i18n, 'en', 'title'),
        nameFa: pick(s.i18n, 'fa', 'title'),
        type: String(s.attrs.type || 'Default'),
        rateUsd: retail,
        retailRatePer1000: retail,
        pointsPer1000: Math.max(1, Math.ceil(retail * pointsPerUsd)),
        minQty: Number(s.min_qty || 10),
        maxQty: Number(s.max_qty || 100000),
        refill: Boolean(s.attrs.refill),
        cancel: Boolean(s.attrs.cancel),
      };
    }),
    total: res.total,
    page: res.page,
    totalPages: res.totalPages,
    pointsPerUsd,
    configured: Boolean(smmKey),
  };
}

export default async function (input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const access = await checkAccess(user.id);
  if (!access.authorized) {
    throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });
  }

  const platform = String(input?.platform || 'all').trim().toLowerCase();
  const categoryEn = input?.categoryEn ? String(input.categoryEn).trim() : null;
  const query = String(input?.query || '').trim();
  const page = Math.max(0, Number(input?.page) || 0);
  const pageSize = Math.max(1, Math.min(40, Number(input?.pageSize) || 20));
  const lang = String(input?.lang || 'en').trim().toLowerCase();
  const forceSync = Boolean(input?.forceSync && access.isOwner);

  // Prefer the unified catalog pulled from the server; fall back to the legacy ProSMM sync.
  await ensureCatalogFresh({ force: forceSync }).catch(() => null);
  if (await snapshotReady()) {
    return await fromSnapshot({ platform, categoryEn, query, page, pageSize, lang });
  }
  await syncSmmCatalog({ force: forceSync }).catch(() => null);

  const [res, categories, markupPercent, pointsPerUsd, smmKey] = await Promise.all([
    querySmmServices({ platform, categoryEn, query, page, pageSize }),
    listSmmCategories({ platform: platform === 'all' ? null : platform, lang }),
    getSmmMarkupPercent(),
    getPointsPerUsd(),
    getProSmmApiKey(),
  ]);

  const items = res.items.map((svc) => {
    const retailRatePer1000 = applySmmMarkup(svc.rateUsd, markupPercent);
    return {
      ...svc,
      retailRatePer1000,
      pointsPer1000: Math.max(1, Math.ceil(retailRatePer1000 * pointsPerUsd)),
    };
  });

  return {
    platforms: SMM_PLATFORMS,
    categories: categories.slice(0, 80),
    items,
    total: res.total,
    page: res.page,
    totalPages: res.totalPages,
    markupPercent,
    pointsPerUsd,
    configured: Boolean(smmKey),
  };
}

