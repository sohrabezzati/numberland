import type { CurrencyCode, LangCode } from '../types';

export const LANGUAGES: Array<{ code: LangCode; badge: string; native: string; rtl: boolean }> = [
  { code: 'fa', badge: 'فا', native: 'فارسی', rtl: true },
  { code: 'en', badge: 'EN', native: 'English', rtl: false },
  { code: 'ar', badge: 'عر', native: 'العربية', rtl: true },
  { code: 'ru', badge: 'RU', native: 'Русский', rtl: false },
  { code: 'tr', badge: 'TR', native: 'Türkçe', rtl: false },
];

export const DICT: Record<LangCode, Record<string, string>> = {
  fa: {
    brand: 'یک‌تپ',
    brand_sub: 'پنل خدمات دیجیتال',
    tagline: 'دنیای دیجیتال تو، یک‌جا',
    open_panel: 'ورود به پنل',
    services_nav: 'خدمات یک‌تپ',
    how_nav: 'نحوه کار',
    faq_nav: 'سوالات متداول',
    hero_eyebrow: 'یک پلتفرم. دنیایی از خدمات.',
    hero_h1: 'دنیای دیجیتال تو، یک‌جا در یک‌تپ.',
    hero_p: 'از خدمات شبکه‌های اجتماعی و شماره مجازی تا اشتراک‌های پریمیوم، حساب‌های دیجیتال و کریدیت سیم‌کارت — سریع، شفاف و با قیمت زنده به افغانی و دلار.',
    hero_cta_primary: 'ورود به پنل وب',
    hero_cta_secondary: 'ساخت حساب رایگان',
    discover_more: 'دنیای یک‌تپ را کشف کن',
    showcase_eyebrow: 'انتخاب‌های بیشتر، در یک‌جا',
    showcase_h2: 'یک یک‌تپ. دنیایی از امکانات.',
    showcase_sub: 'از رشد شبکه‌های اجتماعی تا شماره مجازی و اشتراک‌های دیجیتال؛ همه‌چیز در کنار هم.',
    view_service: 'مشاهده سرویس',
    soon: 'به‌زودی',
    live_now: 'فعال',
    nav_home: 'خانه',
    nav_services: 'خدمات',
    nav_orders: 'سفارش‌ها',
    nav_wallet: 'کیف پول',
    nav_profile: 'پروفایل',
    nav_admin: 'پنل مدیریت',
    search_ph: 'جستجو در خدمات یک‌تپ…',
    greeting: 'سلام، {name}',
    home_sub: 'خانه · همه خدمات یک‌تپ در یک‌جا',
    topup_balance: 'افزایش موجودی',
    invite_earn: 'دعوت از دوستان · {pts} امتیاز',
    recent_orders: 'سفارش‌های اخیر',
    view_all: 'مشاهده همه',
    no_orders_yet: 'هنوز سفارشی نداری — سفارش‌هایت پس از خرید اینجا نشان داده می‌شوند.',
    copy_code: 'کپی کد',
    redeem_now: 'اعمال کد هدیه',
    promo_placeholder: 'کد هدیه یا تخفیف را وارد کنید…',
    social_title: 'شبکه‌های اجتماعی',
    social_sub: 'به حضورت جان بده؛ سفارش، پیگیری و جبران در یک‌جا.',
    vn_title: 'شماره مجازی',
    vn_sub: 'یک شماره، برای نیاز تو؛ دریافت OTP سریع، قیمت و موجودی زنده.',
    digital_title: 'حساب‌های دیجیتال',
    digital_sub: 'اکانت‌های هوش مصنوعی، VPN، طراحی، استریم و ابزارهای حرفه‌ای با تحویل آنی.',
    tab_order: 'سفارش',
    tab_orders: 'سفارش‌ها',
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
    sign_in: 'ورود به حساب',
    sign_up: 'ساخت حساب جدید',
    admin_title: 'پنل مدیریت یک‌تپ',
    save: 'ذخیره تغییرات',
    refresh: 'بروزرسانی',
  },
  en: {
    brand: 'YekTap',
    brand_sub: 'Digital Services Panel',
    tagline: 'Your digital world, together',
    open_panel: 'Open Panel',
    services_nav: 'Services',
    how_nav: 'How It Works',
    faq_nav: 'FAQ',
    hero_eyebrow: 'One platform. A world of services.',
    hero_h1: 'Your digital world, together in YekTap.',
    hero_p: 'From Social Media growth and Virtual Numbers to Premium Subscriptions, Digital Accounts, and SIM Credit — instant delivery with live AFG & USD pricing.',
    hero_cta_primary: 'Open Web Panel',
    hero_cta_secondary: 'Create Free Account',
    discover_more: 'Explore YekTap services',
    showcase_eyebrow: 'More choices, in one place',
    showcase_h2: 'One YekTap. A world of possibilities.',
    showcase_sub: 'Everything digital in one clean dashboard — pay from your Wallet or with Referral Points.',
    view_service: 'Explore service',
    soon: 'Soon',
    live_now: 'Live',
    nav_home: 'Home',
    nav_services: 'Services',
    nav_orders: 'Orders',
    nav_wallet: 'Wallet',
    nav_profile: 'Profile',
    nav_admin: 'Admin',
    search_ph: 'Search YekTap services…',
    greeting: 'Hello, {name}',
    home_sub: 'Home · All YekTap services in one place',
    topup_balance: 'Top Up Balance',
    invite_earn: 'Invite & Earn · {pts} pts',
    recent_orders: 'Recent Orders',
    view_all: 'View All',
    no_orders_yet: 'No orders yet — your purchases will appear right here.',
    copy_code: 'Copy Code',
    redeem_now: 'Redeem Code',
    promo_placeholder: 'Enter gift or promo code…',
    social_title: 'Social Media',
    social_sub: 'Grow your presence; order, track & refill in one place.',
    vn_title: 'Virtual Numbers',
    vn_sub: 'One number, for your need; instant OTP delivery, live pricing & stock.',
    digital_title: 'Digital Accounts',
    digital_sub: 'AI subscriptions, VPNs, design tools, streaming & productivity with instant delivery.',
    tab_order: 'Order',
    tab_orders: 'Orders',
    tab_manual: 'Manual Buy',
    tab_smart: 'Smart Buy',
    all_categories: 'All Categories',
    per_1k: 'per 1,000',
    btn_order: 'Order',
    pay_wallet: 'Pay from Wallet',
    pay_points: 'Pay with Referral Points',
    pts: 'pts',
    balance: 'Balance',
    logout: 'Sign Out',
    sign_in: 'Sign In',
    sign_up: 'Create Account',
    admin_title: 'YekTap Admin Console',
    save: 'Save Changes',
    refresh: 'Refresh',
  },
  ar: {
    brand: 'YekTap',
    brand_sub: 'لوحة الخدمات الرقمية',
    tagline: 'عالمك الرقمي في مكان واحد',
    open_panel: 'دخول اللوحة',
    soon: 'قريباً',
    live_now: 'متاح',
    nav_home: 'الرئيسية',
    nav_services: 'الخدمات',
    nav_orders: 'الطلبات',
    nav_wallet: 'المحفظة',
    nav_profile: 'حسابي',
    nav_admin: 'الإدارة',
    social_title: 'الشبكات الاجتماعية',
    vn_title: 'أرقام افتراضية',
    pts: 'نقطة',
    balance: 'الرصيد',
  },
  ru: {
    brand: 'YekTap',
    brand_sub: 'Панель цифровых сервисов',
    tagline: 'Ваш цифровой мир в одном месте',
    open_panel: 'Открыть панель',
    soon: 'Скоро',
    live_now: 'Активно',
    nav_home: 'Главная',
    nav_services: 'Сервисы',
    nav_orders: 'Заказы',
    nav_wallet: 'Кошелёк',
    nav_profile: 'Профиль',
    nav_admin: 'Админ',
    social_title: 'Социальные сети',
    vn_title: 'Виртуальные номера',
    pts: 'баллов',
    balance: 'Баланс',
  },
  tr: {
    brand: 'YekTap',
    brand_sub: 'Dijital Hizmet Paneli',
    tagline: 'Dijital dünyan tek yerde',
    open_panel: 'Panele Gir',
    soon: 'Yakında',
    live_now: 'Aktif',
    nav_home: 'Ana Sayfa',
    nav_services: 'Hizmetler',
    nav_orders: 'Siparişler',
    nav_wallet: 'Cüzdan',
    nav_profile: 'Profil',
    nav_admin: 'Yönetim',
    social_title: 'Sosyal Medya',
    vn_title: 'Sanal Numaralar',
    pts: 'puan',
    balance: 'Bakiye',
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
  return lang === 'fa' || lang === 'ar';
}

export function formatMoneyUsd(usd: number, currency: CurrencyCode, afnPerUsd: number, lang: LangCode): string {
  const num = Number(usd);
  if (!Number.isFinite(num)) return '—';
  if (currency === 'AFN') {
    const rate = afnPerUsd > 0 ? afnPerUsd : 70;
    const afn = num * rate;
    const unit = lang === 'fa' || lang === 'ar' ? 'افغانی' : 'AFG';
    if (afn === 0) return `0 ${unit}`;
    if (afn < 10) return `${afn.toFixed(1)} ${unit}`;
    return `${Math.round(afn).toLocaleString()} ${unit}`;
  }
  if (num > 0 && num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

export function formatMoneyCents(cents: number, currency: CurrencyCode, afnPerUsd: number, lang: LangCode): string {
  return formatMoneyUsd(Number(cents || 0) / 100, currency, afnPerUsd, lang);
}

export interface LocalizedFeedback {
  message: string;
  action?: { label: string; path: string };
}

export function localizeError(err: unknown, lang: LangCode): LocalizedFeedback {
  const raw = err instanceof Error ? err.message : String(err || '');
  const code = (err as { code?: string } | null)?.code || '';
  const low = raw.toLowerCase();

  const pick = (fa: string, en: string, ar?: string, ru?: string, trStr?: string) =>
    lang === 'fa' ? fa : lang === 'ar' ? ar || en : lang === 'ru' ? ru || en : lang === 'tr' ? trStr || en : en;

  if (code === 'INSUFFICIENT_BALANCE' || low.includes('insufficient wallet balance')) {
    return {
      message: pick(
        'موجودی کیف پول شما کافی نیست.',
        'Your wallet balance is insufficient.',
        'رصيد محفظتك غير كافٍ.',
        'Недостаточно средств на балансе.',
        'Cüzdan bakiyeniz yetersiz.'
      ),
      action: { label: pick('افزایش موجودی', 'Top Up', 'شحن المحفظة', 'Пополнить', 'Bakiye Yükle'), path: '/panel/wallet' },
    };
  }

  if (code === 'INSUFFICIENT_POINTS' || low.includes('insufficient referral points') || low.includes('insufficient points')) {
    return {
      message: pick(
        'امتیاز دعوت شما برای این سفارش کافی نیست.',
        'You do not have enough referral points.',
        'نقاط الدعوة لديك غير كافية.',
        'Недостаточно реферальных баллов.',
        'Davet puanınız yetersiz.'
      ),
      action: { label: pick('کسب امتیاز', 'Earn Points', 'اكسب نقاط', 'Получить баллы', 'Puan Kazan'), path: '/panel/wallet' },
    };
  }

  if (code === 'OUT_OF_STOCK' || low.includes('out of stock') || low.includes('no numbers currently available')) {
    return {
      message: pick(
        'این محصول در حال حاضر موجود نیست.',
        'This item is currently out of stock.',
        'هذا المنتج غير متوفر حالياً.',
        'Товар временно отсутствует.',
        'Bu ürün şu anda stokta yok.'
      ),
    };
  }

  if (code === 'INVALID_EMAIL' || low.includes('valid email')) {
    return {
      message: pick(
        'لطفاً یک آدرس ایمیل معتبر وارد کنید.',
        'Please enter a valid email address.',
        'يرجى إدخال بريد إلكتروني صالح.',
        'Введите корректный email.',
        'Lütfen geçerli bir e-posta girin.'
      ),
    };
  }

  if (code === 'NOT_CONFIGURED' || low.includes('not configured')) {
    return {
      message: pick(
        'این درگاه هنوز توسط مدیر تنظیم نشده است.',
        'This gateway is not configured yet.',
        'هذه البوابة غير مهيأة بعد.',
        'Шлюз ещё не настроен.',
        'Bu ağ geçidi henüz yapılandırılmadı.'
      ),
    };
  }

  if (low.includes('invalid credentials')) {
    return {
      message: pick(
        'ایمیل/شماره یا رمز عبور اشتباه است.',
        'Invalid email/phone or password.',
        'بيانات الدخول غير صحيحة.',
        'Неверные учетные данные.',
        'Geçersiz giriş bilgileri.'
      ),
    };
  }

  if (low.includes('already redeemed') || low.includes('invalid or inactive promo') || low.includes('promo code')) {
    return {
      message: pick(
        'کد هدیه نامعتبر است یا قبلاً استفاده شده.',
        'This gift code is invalid or already used.',
        'رمز الهدية غير صالح أو مستخدم مسبقاً.',
        'Промокод недействителен или уже использован.',
        'Hediye kodu geçersiz veya zaten kullanılmış.'
      ),
    };
  }

  if (low.includes('network error') || low.includes('failed to fetch')) {
    return {
      message: pick(
        'خطای اتصال به سرور. لطفاً دوباره تلاش کنید.',
        'Connection error. Please try again.',
        'خطأ في الاتصال. حاول مرة أخرى.',
        'Ошибка сети. Попробуйте снова.',
        'Bağlantı hatası. Tekrar deneyin.'
      ),
    };
  }

  return {
    message: raw || pick('خطایی رخ داد. دوباره تلاش کنید.', 'Something went wrong. Please try again.'),
  };
}

