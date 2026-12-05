import type { CurrencyCode, LangCode } from '../types';

export const LANGUAGES: Array<{ code: LangCode; badge: string; native: string; rtl: boolean }> = [
  { code: 'fa', badge: 'فا', native: 'فارسی', rtl: true },
  { code: 'en', badge: 'EN', native: 'English', rtl: false },
];

export const DICT: Record<LangCode, Record<string, string>> = {
  fa: {
    brand: 'گلیم',
    brand_sub: 'پنل خدمات دیجیتال',
    tagline: 'راحت باش، گلیم خودت است',
    slogan_wide: 'گلیمی به وسعت دنیای دیجیتال',
    open_panel: 'ورود به پنل',
    services_nav: 'خدمات',
    how_nav: 'چطور کار می‌کند',
    faq_nav: 'پرسش‌های متداول',
    hero_eyebrow: 'پایت را به اندازهٔ گلیمت دراز کن',
    hero_h1: 'حالا گلیمت، به وسعت دنیای دیجیتال است.',
    hero_p: 'کد تأیید هر اپ را در چند ثانیه بگیر، صفحه‌ات را در تلگرام و اینستاگرام رشد بده و اشتراک چت‌جی‌پی‌تی پلاس و دیگر حساب‌های ویژه را بخر؛ همه از یک کیف پول. با حساب‌پی یا ارز دیجیتال شارژ کن و قیمت‌ها را به افغانی یا دلار ببین.',
    hero_cta_primary: 'ورود به پنل وب',
    hero_cta_secondary: 'ساخت حساب رایگان',
    discover_more: 'خدمات گلیم را ببین',
    showcase_eyebrow: 'خدمات',
    showcase_h2: 'پنج خدمت، یک کیف پول.',
    showcase_sub: 'سه خدمت همین حالا فعال است؛ اشتراک‌های ویژه و کریدیت سیم‌کارت هم به‌زودی اضافه می‌شوند.',
    view_service: 'مشاهده سرویس',
    soon: 'به‌زودی',
    live_now: 'فعال',
    nav_home: 'خانه',
    nav_services: 'خدمات',
    nav_orders: 'سفارش‌ها',
    nav_wallet: 'کیف پول',
    nav_profile: 'پروفایل',
    search_ph: 'جست‌وجوی خدمات، مثلاً ممبر تلگرام…',
    greeting: 'سلام، {name}',
    home_sub: 'امروز چه چیزی لازم داری؟',
    topup_balance: 'افزایش موجودی',
    invite_earn: 'دعوت از دوستان · {pts} امتیاز',
    recent_orders: 'سفارش‌های اخیر',
    view_all: 'مشاهده همه',
    no_orders_yet: 'هنوز سفارشی ثبت نکرده‌ای. اولین خریدت اینجا نمایش داده می‌شود.',
    copy_code: 'کپی کد',
    redeem_now: 'فعال‌سازی کد',
    promo_placeholder: 'کد هدیه یا تخفیف',
    social_title: 'شبکه‌های اجتماعی',
    social_sub: 'ممبر، فالوور، بازدید و لایک — با پیگیری لحظه‌ای و جبران ریزش.',
    vn_title: 'شماره مجازی',
    vn_sub: 'کد تأیید هر اپ را در چند ثانیه بگیر؛ قیمت و موجودی زنده در ۱۹۸ کشور.',
    digital_title: 'حساب‌های دیجیتال',
    digital_sub: 'اشتراک هوش مصنوعی، وی‌پی‌ان، ابزار طراحی، استریم و نرم‌افزارهای کاری — با تحویل فوری.',
    tab_order: 'سفارش جدید',
    tab_orders: 'سفارش‌های من',
    tab_manual: 'خرید دستی',
    tab_smart: 'خرید هوشمند',
    all_categories: 'همه دسته‌بندی‌ها',
    per_1k: 'هر ۱٬۰۰۰ عدد',
    btn_order: 'ثبت سفارش',
    pay_wallet: 'پرداخت از کیف پول',
    pay_points: 'پرداخت با امتیاز دعوت',
    pts: 'امتیاز',
    balance: 'موجودی',
    logout: 'خروج از حساب',
    sign_in: 'ورود',
    auth_cta: 'ورود یا ثبت‌نام',
    sign_up: 'ثبت‌نام',
    save: 'ذخیره تغییرات',
    refresh: 'به‌روزرسانی',
  },
  en: {
    brand: 'Gelim',
    brand_sub: 'Digital Services Panel',
    tagline: 'Make yourself at home — it’s your Gelim',
    slogan_wide: 'A Gelim as wide as the digital world',
    open_panel: 'Open Panel',
    services_nav: 'Services',
    how_nav: 'How It Works',
    faq_nav: 'FAQ',
    hero_eyebrow: 'Cut your coat according to your cloth',
    hero_h1: 'Your Gelim, now as wide as the digital world.',
    hero_p: 'Get verification codes in seconds, grow your Telegram or Instagram, and buy ChatGPT Plus and other premium accounts — all from one wallet. Top up with HesabPay or crypto and see every price in afghani or US dollars.',
    hero_cta_primary: 'Open Web Panel',
    hero_cta_secondary: 'Create Free Account',
    discover_more: 'Explore Gelim services',
    showcase_eyebrow: 'Services',
    showcase_h2: 'Five services. One wallet.',
    showcase_sub: 'Three are live today. Premium subscriptions and SIM top-ups are on the way.',
    view_service: 'View Service',
    soon: 'Soon',
    live_now: 'Live',
    nav_home: 'Home',
    nav_services: 'Services',
    nav_orders: 'Orders',
    nav_wallet: 'Wallet',
    nav_profile: 'Profile',
    search_ph: 'Search services, e.g. Telegram members…',
    greeting: 'Hi, {name}',
    home_sub: 'What do you need today?',
    topup_balance: 'Top Up',
    invite_earn: 'Invite friends · {pts} pts',
    recent_orders: 'Recent Orders',
    view_all: 'View All',
    no_orders_yet: 'No orders yet. Your first purchase will show up here.',
    copy_code: 'Copy Code',
    redeem_now: 'Redeem',
    promo_placeholder: 'Gift or promo code',
    social_title: 'Social Media',
    social_sub: 'Followers, members, views and likes — with live tracking and refill.',
    vn_title: 'Virtual Numbers',
    vn_sub: 'Verify any app in seconds — live prices and stock across 198 countries.',
    digital_title: 'Digital Accounts',
    digital_sub: 'AI, VPN, design, streaming and productivity accounts — delivered instantly.',
    tab_order: 'New Order',
    tab_orders: 'My Orders',
    tab_manual: 'Manual Buy',
    tab_smart: 'Smart Buy',
    all_categories: 'All Categories',
    per_1k: 'per 1,000',
    btn_order: 'Place Order',
    pay_wallet: 'Pay from Wallet',
    pay_points: 'Pay with Points',
    pts: 'pts',
    balance: 'Balance',
    logout: 'Sign Out',
    sign_in: 'Sign In',
    auth_cta: 'Sign in / Sign up',
    sign_up: 'Create Account',
    save: 'Save Changes',
    refresh: 'Refresh',
  },
};

export function tr(lang: LangCode, key: string, vars?: Record<string, string | number>): string {
  const dict = DICT[lang] || DICT.en;
  let str = dict[key] ?? DICT.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v ?? ''));
    }
  }
  return str;
}

export function isRtl(lang: LangCode): boolean {
  return lang === 'fa';
}

/**
 * Maps any language tag (Telegram `language_code`, saved prefs) to a supported LangCode.
 * Only Persian and English are supported: Dari/Pashto map to Persian, everything else to English.
 */
export function normalizeLang(raw: string | null | undefined): LangCode {
  const v = String(raw || '').trim().toLowerCase();
  if (v.startsWith('fa') || v.startsWith('ps') || v === 'prs' || v === 'dari') return 'fa';
  return 'en';
}

/** Both UI languages, required — the type system enforces full coverage of one-off strings. */
export type Localized = { fa: string; en: string };

/** Inline translation for one-off UI strings: L(lang, { fa, en }). */
export function L(lang: LangCode, strings: Localized): string {
  return strings[lang] ?? strings.en;
}

/**
 * Picks the right variant of catalog data that the backend only ships in Persian and English
 * (e.g. `nameFa` / `nameEn`): Persian for `fa`, English for every other language.
 * Use this instead of `lang === 'fa' ? a : b` for data (not UI copy).
 */
/** Catalog text in the user's language from a per-locale map; falls back to en, then `fallback`. */
export function pickI18n(lang: LangCode, map: Partial<Record<string, string>> | null | undefined, fallback: string): string {
  return (map && (map[lang] || map.en)) || fallback;
}

export function pickFaEn<T>(lang: LangCode, fa: T, en: T): T {
  return lang === 'fa' ? (fa || en) : (en || fa);
}

/**
 * Number formatting with a fixed numbering system: amounts render identically on every device
 * (independent of the phone's locale) and stay readable next to `dir="ltr"` currency codes.
 */
export function fmtNum(n: number, maxFractionDigits = 0): string {
  const num = Number(n);
  if (!Number.isFinite(num)) return '—';
  return num.toLocaleString('en-US', { maximumFractionDigits: maxFractionDigits });
}

export function formatMoneyUsd(usd: number, currency: CurrencyCode, afnPerUsd: number, lang: LangCode): string {
  const num = Number(usd);
  if (!Number.isFinite(num)) return '—';
  if (currency === 'AFN') {
    const rate = afnPerUsd > 0 ? afnPerUsd : 70;
    const afn = num * rate;
    const unit = lang === 'fa' ? 'افغانی' : 'AFG';
    if (afn === 0) return `0 ${unit}`;
    if (afn < 10) return `${afn.toFixed(1)} ${unit}`;
    return `${fmtNum(Math.round(afn))} ${unit}`;
  }
  if (num > 0 && num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatMoneyCents(cents: number, currency: CurrencyCode, afnPerUsd: number, lang: LangCode): string {
  return formatMoneyUsd(Number(cents || 0) / 100, currency, afnPerUsd, lang);
}

export interface LocalizedFeedback {
  message: string;
  action?: { label: string; path: string };
}

type Msg = { fa: string; en: string };
type ErrRule = { codes: string[]; match?: string[]; msg: Msg; action?: { label: Msg; path: string } };

const TOP_UP: { label: Msg; path: string } = {
  label: { fa: 'افزایش موجودی', en: 'Top Up Wallet' },
  path: '/panel/wallet',
};

// Backend EndpointError codes (tgcloud/endpoints/*) → user-facing text in every language.
const ERROR_RULES: ErrRule[] = [
  { codes: ['INSUFFICIENT_BALANCE'], match: ['insufficient wallet balance'], action: TOP_UP,
    msg: { fa: 'موجودی کیف پولت برای این سفارش کافی نیست. موجودی را افزایش بده و دوباره امتحان کن.', en: 'Not enough balance for this order. Top up your wallet and try again.' } },
  { codes: ['INSUFFICIENT_POINTS'], match: ['insufficient referral points', 'insufficient points'],
    action: { label: { fa: 'کسب امتیاز', en: 'Earn Points' }, path: '/panel/wallet' },
    msg: { fa: 'امتیاز دعوتت برای این سفارش کافی نیست. دوستانت را دعوت کن تا امتیاز بیشتری بگیری.', en: 'Not enough referral points for this order. Invite friends to earn more.' } },
  { codes: ['OUT_OF_STOCK', 'NO_NUMBERS'], match: ['out of stock', 'no numbers currently available'],
    msg: { fa: 'این مورد فعلاً موجود نیست. کمی بعد دوباره سر بزن یا گزینه دیگری انتخاب کن.', en: 'This item is out of stock right now. Check back soon or pick another option.' } },
  { codes: ['INVALID_EMAIL'], match: ['valid email'],
    msg: { fa: 'آدرس ایمیل درست نیست. آن را بررسی کن و دوباره وارد کن.', en: 'That email doesn’t look right. Check it and try again.' } },
  { codes: ['NOT_CONFIGURED', 'NO_GATEWAY'], match: ['not configured'],
    msg: { fa: 'این گزینه هنوز فعال نشده است. روش دیگری را امتحان کن یا به پشتیبانی پیام بده.', en: 'This option isn’t available yet. Try another method or contact support.' } },
  { codes: ['RESTRICTED'],
    msg: { fa: 'حسابت محدود شده است. برای بررسی به پشتیبانی پیام بده.', en: 'Your account is restricted. Contact support to sort this out.' } },
  { codes: ['BUSY'],
    msg: { fa: 'درخواست قبلی‌ات هنوز در حال انجام است. چند ثانیه صبر کن و دوباره امتحان کن.', en: 'Your previous request is still processing. Wait a few seconds and try again.' } },
  { codes: ['BAD_QUANTITY'],
    msg: { fa: 'این تعداد مجاز نیست. عددی بین حداقل و حداکثر این سرویس وارد کن.', en: 'Enter a quantity between this service’s minimum and maximum.' } },
  { codes: ['DUPLICATE_TX'],
    msg: { fa: 'این شناسه تراکنش قبلاً ثبت شده است. اگر فکر می‌کنی اشتباهی رخ داده، به پشتیبانی پیام بده.', en: 'This transaction ID has already been used. If you think that’s a mistake, contact support.' } },
  { codes: ['UNDERPAID'],
    msg: { fa: 'مبلغ پرداخت‌شده کمتر از مبلغ سفارش است. برای تکمیل آن به پشتیبانی پیام بده.', en: 'You paid less than the order total. Contact support to complete it.' } },
  { codes: ['UNDER_REVIEW'],
    msg: { fa: 'پرداختت دریافت شد و در حال بررسی است. پس از تایید، مبلغ به کیف پولت اضافه می‌شود.', en: 'Payment received and under review. Your wallet will be credited once it’s confirmed.' } },
  { codes: ['VERIFY_FAILED', 'RETRY'],
    msg: { fa: 'تراکنش هنوز تایید نشده است. شناسه را بررسی کن و چند دقیقه بعد دوباره امتحان کن.', en: 'We couldn’t verify this payment yet. Double-check the ID and try again in a few minutes.' } },
  { codes: ['ALREADY_RESOLVED'],
    msg: { fa: 'این پرداخت قبلاً پردازش شده است. نتیجه را در کیف پولت ببین.', en: 'This payment has already been processed. Check your wallet for the result.' } },
  { codes: ['TOO_MANY_OPEN_ORDERS'],
    msg: { fa: 'چند درخواست پرداخت باز داری. یکی را پرداخت کن یا حداکثر ۱۵ دقیقه صبر کن تا خودکار منقضی شوند.', en: 'You have too many unpaid payment requests. Pay one, or wait up to 15 minutes for them to expire.' } },
  { codes: ['CODE_RECEIVED'],
    msg: { fa: 'کد تایید این شماره رسیده است، بنابراین دیگر قابل لغو نیست.', en: 'The verification code has already arrived, so this number can no longer be cancelled.' } },
  { codes: ['ALREADY_REDEEMED', 'INVALID_PROMO', 'PROMO_EXHAUSTED'], match: ['already redeemed', 'invalid or inactive promo', 'promo code'],
    msg: { fa: 'این کد نامعتبر است، منقضی شده یا قبلاً استفاده شده است.', en: 'This code is invalid, expired or already used.' } },
  { codes: ['GATEWAY_ERROR', 'PROVIDER_ERROR'],
    msg: { fa: 'ارائه‌دهنده سرویس نتوانست درخواست را انجام دهد. اگر مبلغی کسر شده بود، بازگردانده شد. کمی بعد دوباره امتحان کن.', en: 'The provider couldn’t complete this request. Any charge has been refunded — please try again shortly.' } },
  { codes: ['NETWORK_ERROR'], match: ['network error', 'failed to fetch'],
    msg: { fa: 'اتصال برقرار نشد. اینترنتت را بررسی کن و دوباره امتحان کن.', en: 'Connection problem. Check your internet and try again.' } },
  { codes: ['NOT_AVAILABLE_IN_TELEGRAM'],
    msg: { fa: 'این گزینه داخل تلگرام در دسترس نیست. از پنل وب گلیم استفاده کن.', en: 'This option isn’t available inside Telegram. Use the Gelim web panel instead.' } },
  { codes: [], match: ['invalid credentials'],
    msg: { fa: 'ایمیل/شماره یا رمز عبور درست نیست.', en: 'Incorrect email/phone or password.' } },
];

const GENERIC_ERROR: Msg = {
  fa: 'مشکلی پیش آمد. لطفاً دوباره امتحان کن.',
  en: 'Something went wrong. Please try again.',
};

export function localizeError(err: unknown, lang: LangCode): LocalizedFeedback {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code = String((err as { code?: string } | null)?.code || '').toUpperCase();
  const low = raw.toLowerCase();

  const rule =
    (code && ERROR_RULES.find((r) => r.codes.includes(code))) ||
    ERROR_RULES.find((r) => (r.match || []).some((m) => low.includes(m)));
  if (rule) {
    return {
      message: rule.msg[lang] ?? rule.msg.en,
      ...(rule.action ? { action: { label: rule.action.label[lang] ?? rule.action.label.en, path: rule.action.path } } : {}),
    };
  }
  // Unknown codes: server text is English and safe to show for en; otherwise a localized generic.
  if (raw && (lang === 'en' || !code)) return { message: raw };
  return { message: GENERIC_ERROR[lang] ?? GENERIC_ERROR.en };
}

/** Country name in the UI language, derived from the flag emoji (🇺🇸 → "US"); falls back to the provider's name. */
const regionNameCache = new Map<string, Intl.DisplayNames | null>();
export function countryName(flag: string | undefined, fallback: string, lang: LangCode): string {
  const cps = [...String(flag || '')].map((c) => c.codePointAt(0) || 0);
  if (cps.length !== 2 || cps.some((c) => c < 0x1f1e6 || c > 0x1f1ff)) return fallback;
  const iso = String.fromCharCode(...cps.map((c) => c - 0x1f1e6 + 65));
  if (!regionNameCache.has(lang)) {
    try {
      regionNameCache.set(lang, new Intl.DisplayNames([lang], { type: 'region' }));
    } catch {
      regionNameCache.set(lang, null);
    }
  }
  const name = regionNameCache.get(lang)?.of(iso);
  return name && name !== iso ? name : fallback;
}

/** Persian names for the most-used apps; every other app keeps its brand spelling. */
const APP_NAMES: Record<string, { fa: string }> = {
  telegram: { fa: 'تلگرام' },
  whatsapp: { fa: 'واتساپ' },
  google: { fa: 'گوگل' },
  chatgpt: { fa: 'چت‌جی‌پی‌تی' },
  openai: { fa: 'اوپن‌ای‌آی' },
  instagram: { fa: 'اینستاگرام' },
  'x (twitter)': { fa: 'ایکس (توییتر)' },
  twitter: { fa: 'توییتر' },
  facebook: { fa: 'فیسبوک' },
  discord: { fa: 'دیسکورد' },
  microsoft: { fa: 'مایکروسافت' },
  tiktok: { fa: 'تیک‌تاک' },
  amazon: { fa: 'آمازون' },
  paypal: { fa: 'پی‌پال' },
  snapchat: { fa: 'اسنپ‌چت' },
  youtube: { fa: 'یوتیوب' },
  viber: { fa: 'وایبر' },
  imo: { fa: 'ایمو' },
  signal: { fa: 'سیگنال' },
  apple: { fa: 'اپل' },
  netflix: { fa: 'نتفلیکس' },
  linkedin: { fa: 'لینکدین' },
  binance: { fa: 'بایننس' },
};
export function appName(name: string, lang: LangCode): string {
  if (lang !== 'fa') return name;
  return APP_NAMES[name.trim().toLowerCase()]?.[lang] ?? name;
}
