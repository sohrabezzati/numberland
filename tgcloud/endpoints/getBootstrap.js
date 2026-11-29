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
} from '../lib/store.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  findService,
  findCountry,
} from '../lib/catalog.js';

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

  const enrichedOrders = orders.map((o) => {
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
    wallet,
    referral,
    orders: enrichedOrders,
    smmOrders,
    digitalOrders,
    transactions,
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
