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

