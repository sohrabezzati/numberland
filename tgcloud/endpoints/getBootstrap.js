import { EndpointError } from 'sdk';
import {
  checkAccess,
  getSetting,
  hasUserSelectedLang,
  getUserLang,
  getUserCurrency,
  getAfnPerUsd,
  getSmmMarkupPercent,
  getProSmmApiKey,
  getProdSellerApiKey,
  getHesabPayApiKey,
  getDigitalMarkupPercent,
  getWallet,
  getRecentOrders,
  getRecentSmmOrders,
  getRecentDigitalOrders,
  getRecentTransactions,
  getMarkupPercent,
  getStarsPerUsd,
  getPayInfo,
  getPaymentAddresses,
  getReferralSummary,
  getApiConfig,
} from '../lib/store.js';
import { loadPromos } from '../lib/promos.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  findService,
  findCountry,
} from '../lib/catalog.js';

// Internal business fields that must never reach the client.
const PRIVATE_ORDER_FIELDS = ['wholesaleCents', 'commissionCents', 'chatId'];

function toUnixSeconds(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v > 1e12 ? Math.floor(v / 1000) : Math.floor(v);
  const ms = new Date(v).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

function toClientRow(row) {
  if (!row || typeof row !== 'object') return row;
  const out = { ...row };
  if ('createdAt' in out) out.createdAt = toUnixSeconds(out.createdAt);
  if ('updatedAt' in out) out.updatedAt = toUnixSeconds(out.updatedAt);
  return out;
}

function toClientOrder(row) {
  const out = toClientRow(row);
  if (!out || typeof out !== 'object') return out;
  for (const k of PRIVATE_ORDER_FIELDS) delete out[k];
  return out;
}

export default async function (_input, ctx) {
  const user = ctx.initData?.user;
  if (!user?.id) {
    throw new EndpointError('Unauthorized', { code: 'UNAUTHORIZED' });
  }

  const access = await checkAccess(user.id);
  if (!access.authorized) {
    throw new EndpointError('Your account is restricted.', { code: 'RESTRICTED' });
  }

  const [
    langSelected,
    lang,
    currency,
    afnPerUsd,
    smmMarkupPercent,
    proSmmApiKey,
    prodSellerApiKey,
    hesabPayApiKey,
    digitalMarkupPercent,
    wallet,
    orders,
    smmOrders,
    digitalOrders,
    transactions,
    markupPercent,
    starsPerUsd,
    payInfo,
    addresses,
    referral,
    rawBroadcasts,
    readAtRaw,
  ] = await Promise.all([
    hasUserSelectedLang(user.id),
    getUserLang(user.id, user.language_code),
    getUserCurrency(user.id),
    getAfnPerUsd(),
    getSmmMarkupPercent(),
    getProSmmApiKey(),
    getProdSellerApiKey().catch(() => ''),
    getHesabPayApiKey().catch(() => ''),
    getDigitalMarkupPercent().catch(() => 25),
    getWallet(user.id),
    getRecentOrders(user.id, 15),
    getRecentSmmOrders(user.id, 15),
    getRecentDigitalOrders(user.id, 15).catch(() => []),
    getRecentTransactions(user.id, 15),
    getMarkupPercent(),
    getStarsPerUsd(),
    getPayInfo(),
    getPaymentAddresses(),
    getReferralSummary(user.id),
    getSetting('tg_broadcasts').catch(() => null),
    getSetting(`tg_notif_read_${user.id}`).catch(() => '0'),
  ]);
  const [apiCfg, promos] = await Promise.all([getApiConfig(), loadPromos().catch(() => [])]);
  const featured = promos.find((p) => p.active && p.featured && Number(p.usedCount || 0) < Number(p.maxUses || 0));
  const featuredPromo = featured
    ? {
        id: Number(featured.id) || 0,
        code: featured.code,
        titleEn: featured.titleEn,
        titleFa: featured.titleFa,
        rewardType: featured.rewardType,
        rewardValue: featured.rewardValue,
      }
    : null;

  let notifications = [];
  try {
    const parsed = rawBroadcasts ? JSON.parse(rawBroadcasts) : [];
    const readAt = Number(readAtRaw || 0);
    if (Array.isArray(parsed)) {
      notifications = parsed.map((n) => ({
        id: Number(n.id),
        titleEn: String(n.titleEn || ''),
        titleFa: String(n.titleFa || n.titleEn || ''),
        bodyEn: String(n.bodyEn || ''),
        bodyFa: String(n.bodyFa || n.bodyEn || ''),
        kind: String(n.kind || 'info'),
        isRead: Number(n.createdAt || 0) <= readAt,
        createdAt: Number(n.createdAt || 0),
      }));
    }
  } catch {}

  const enrichedOrders = orders.map((raw) => {
    const o = toClientOrder(raw);
    const svc = findService(o.serviceCode);
    const ctry = findCountry(o.countryId);
    return {
      ...o,
      serviceName: svc ? svc.name : o.serviceCode,
      serviceEmoji: svc ? svc.emoji : '📱',
      countryName: ctry ? ctry.name : `Country #${o.countryId}`,
      countryFlag: ctry ? ctry.flag : '🌍',
    };
  });

  return {
    user: {
      id: user.id,
      firstName: user.first_name || '',
      username: user.username || '',
      isOwner: access.isOwner,
      lang,
    },
    lang,
    langSelected,
    currency,
    afnPerUsd,
    wallet: toClientRow(wallet),
    orders: enrichedOrders,
    smmOrders: smmOrders.map(toClientOrder),
    digitalOrders,
    transactions: transactions.map(toClientRow),
    referral: referral
      ? { ...referral, pointTransactions: (referral.pointTransactions || []).map(toClientRow) }
      : referral,
    featuredPromo,
    notifications,
    popularServices: POPULAR_SERVICES,
    popularCountries: POPULAR_COUNTRIES,
    services: ALL_SERVICES,
    countries: ALL_COUNTRIES,
    catalogStats: {
      servicesCount: ALL_SERVICES.length,
      countriesCount: ALL_COUNTRIES.length,
    },
    config: {
      markupPercent,
      smmMarkupPercent,
      digitalMarkupPercent,
      smmConfigured: Boolean(proSmmApiKey),
      digitalConfigured: Boolean(prodSellerApiKey),
      vnConfigured: Boolean(apiCfg && apiCfg.apiKey),
      pointsPerUsd: referral ? referral.pointsPerUsd : 100,
      afnPerUsd,
      starsPerUsd,
      payInfo: payInfo || '',
      methods: {
        hesabpay: Boolean(hesabPayApiKey),
        stars: true,
        binance: Boolean(addresses.binance),
        usdt_bep20: Boolean(addresses.usdt_bep20),
        usdc_bep20: Boolean(addresses.usdc_bep20),
      },
    },
  };
}
