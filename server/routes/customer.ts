import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, requireAuth, rateLimit } from '../lib/auth.js';
import {
  ensureWallet,
  getAllConfig,
  getUserNotifications,
  markNotificationsRead,
  getFeaturedPromoForUser,
  redeemPromoCode,
} from '../lib/store.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  findService,
  findCountry,
} from '../lib/catalog.js';
import { getBotToken } from '../lib/telegram.js';

/** Purchase-time title snapshot in every locale (null for orders placed before the catalog). */
function parseTitle(v: unknown): Record<string, string> | null {
  if (!v) return null;
  try {
    const o = JSON.parse(String(v));
    return o && typeof o === 'object' ? (o as Record<string, string>) : null;
  } catch {
    return null;
  }
}

type Env = { Variables: { user: AuthUser; authChannel: AuthChannel } };
export const customerRoutes = new Hono<Env>();

customerRoutes.get('/bootstrap', requireAuth, (c) => {
  const user = c.get('user');
  const wallet = ensureWallet(user.id);
  const cfg = getAllConfig();

  const ordersRows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id) as Record<string, unknown>[];

  const smmRows = db
    .prepare('SELECT * FROM smm_orders WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id) as Record<string, unknown>[];

  const digitalRows = db
    .prepare('SELECT * FROM digital_orders WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id) as Record<string, unknown>[];

  const txRows = db
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id) as Record<string, unknown>[];

  const ptTxRows = db
    .prepare('SELECT * FROM point_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id) as Record<string, unknown>[];

  const refAgg = db
    .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(points_awarded), 0) AS pts FROM referrals WHERE referrer_user_id = ?')
    .get(user.id) as { cnt: number; pts: number };

  const orders = ordersRows.map((o) => {
    const svc = findService(String(o.service_code));
    const ctry = findCountry(String(o.country_id));
    return {
      id: Number(o.id),
      activationId: String(o.activation_id),
      phoneNumber: String(o.phone_number),
      serviceCode: String(o.service_code),
      serviceName: svc ? svc.name : String(o.service_code),
      countryId: String(o.country_id),
      countryName: ctry ? ctry.name : `Country #${o.country_id}`,
      countryFlag: ctry ? ctry.flag : '',
      status: String(o.status),
      smsCode: o.sms_code ? String(o.sms_code) : null,
      retailCents: Number(o.retail_cents || 0),
      paymentMethod: String(o.payment_method || 'wallet'),
      pointsSpent: Number(o.points_spent || 0),
      refunded: Boolean(o.refunded),
      createdAt: Number(o.created_at || 0),
    };
  });

  const smmOrders = smmRows.map((o) => ({
    id: Number(o.id),
    providerOrderId: String(o.provider_order_id),
    serviceId: Number(o.service_id),
    serviceNameEn: String(o.service_name_en),
    serviceNameFa: o.service_name_fa ? String(o.service_name_fa) : String(o.service_name_en),
    title: parseTitle(o.title_i18n_json),
    categoryEn: o.category_en ? String(o.category_en) : '',
    categoryFa: o.category_fa ? String(o.category_fa) : '',
    link: String(o.link),
    quantity: Number(o.quantity),
    status: String(o.status),
    startCount: o.start_count ? String(o.start_count) : null,
    remains: o.remains ? String(o.remains) : null,
    retailCents: Number(o.retail_cents || 0),
    paymentMethod: String(o.payment_method || 'wallet'),
    pointsSpent: Number(o.points_spent || 0),
    refillAllowed: Boolean(o.refill_allowed),
    cancelAllowed: Boolean(o.cancel_allowed),
    createdAt: Number(o.created_at || 0),
  }));

  const parseArr = (v: unknown): string[] => {
    if (!v) return [];
    try {
      const a = JSON.parse(String(v));
      return Array.isArray(a) ? a.map(String) : [];
    } catch {
      return [];
    }
  };

  const digitalOrders = digitalRows.map((o) => ({
    id: Number(o.id),
    providerOrderId: String(o.provider_order_id),
    productId: String(o.product_id),
    productName: String(o.product_name),
    title: parseTitle(o.title_i18n_json),
    productImage: o.product_image ? String(o.product_image) : null,
    quantity: Number(o.quantity || 1),
    status: String(o.status),
    deliveryType: String(o.delivery_type || 'instant'),
    requiresEmailActivation: Boolean(o.requires_email_activation),
    activationEmails: parseArr(o.activation_emails),
    deliveredKeys: parseArr(o.delivered_keys),
    activationInstructions: parseArr(o.activation_instructions),
    retailCents: Number(o.retail_cents || 0),
    paymentMethod: String(o.payment_method || 'wallet'),
    pointsSpent: Number(o.points_spent || 0),
    createdAt: Number(o.created_at || 0),
  }));

  const transactions = txRows.map((t) => ({
    id: Number(t.id),
    type: String(t.type),
    amountCents: Number(t.amount_cents),
    balanceAfterCents: Number(t.balance_after_cents),
    note: t.note ? String(t.note) : '',
    createdAt: Number(t.created_at || 0),
  }));

  const pointTransactions = ptTxRows.map((t) => ({
    id: Number(t.id),
    type: String(t.type),
    amountPoints: Number(t.amount_points),
    balanceAfterPoints: Number(t.balance_after_points),
    note: t.note ? String(t.note) : '',
    createdAt: Number(t.created_at || 0),
  }));

  return c.json({
    user,
    wallet,
    orders,
    smmOrders,
    digitalOrders,
    transactions,
    notifications: getUserNotifications(user.id),
    featuredPromo: getFeaturedPromoForUser(user.id),
    referral: {
      code: user.referralCode,
      referralCount: Number(refAgg?.cnt || 0),
      totalEarnedFromReferrals: Number(refAgg?.pts || 0),
      pointsBalance: wallet.pointsBalance,
      rewardPoints: cfg.referralRewardPoints,
      welcomePoints: cfg.referralWelcomePoints,
      pointsPerUsd: cfg.pointsPerUsd,
      pointTransactions,
    },
    // The bot keeps its own static catalog; skip the large lists for bot calls.
    ...(c.get('authChannel') === 'bot'
      ? {}
      : { popularServices: POPULAR_SERVICES, popularCountries: POPULAR_COUNTRIES, services: ALL_SERVICES, countries: ALL_COUNTRIES }),
    catalogStats: {
      servicesCount: ALL_SERVICES.length,
      countriesCount: ALL_COUNTRIES.length,
    },
    config: {
      markupPercent: cfg.markupPercent,
      smmMarkupPercent: cfg.smmMarkupPercent,
      digitalMarkupPercent: cfg.digitalMarkupPercent,
      afnPerUsd: cfg.afnPerUsd,
      pointsPerUsd: cfg.pointsPerUsd,
      smmConfigured: Boolean(cfg.prosmmApiKey),
      vnConfigured: Boolean(cfg.providerApiKey),
      digitalConfigured: Boolean(cfg.prodsellerApiKey),
      methods: {
        hesabpay: Boolean(cfg.hesabpayApiKey),
        binance: Boolean(cfg.binanceUid),
        usdt_bep20: Boolean(cfg.usdtBep20),
        usdc_bep20: Boolean(cfg.usdcBep20),
        // Stars only make sense inside Telegram (Mini App / bot) and need the bot token.
        stars: c.get('authChannel') !== 'web' && Boolean(getBotToken()),
      },
      starsPerUsd: cfg.starsPerUsd,
    },
  });
});

customerRoutes.post('/prefs', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const lang = ['en', 'fa', 'ar', 'ru', 'tr'].includes(String(body.lang || '')) ? String(body.lang) : user.lang;
  const currency = body.currency === 'USD' ? 'USD' : body.currency === 'AFN' || body.currency === 'AFG' ? 'AFN' : user.currency;

  db.prepare('UPDATE users SET lang = ?, currency = ? WHERE id = ?').run(lang, currency, user.id);
  return c.json({ ok: true, lang, currency });
});

customerRoutes.post('/notifications/read', requireAuth, (c) => {
  markNotificationsRead(c.get('user').id);
  return c.json({ ok: true });
});

customerRoutes.post('/promos/redeem', requireAuth, rateLimit('promo', 15, 10 * 60 * 1000), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const res = redeemPromoCode(user.id, String(body.code || ''));
  if (!res.ok) return c.json({ error: res.error }, 400);
  return c.json(res);
});

