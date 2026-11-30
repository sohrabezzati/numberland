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
    services_nav: 'خدمات YekTap',
    how_nav: 'كيف يعمل',
    faq_nav: 'الأسئلة الشائعة',
    hero_eyebrow: 'منصة واحدة. عالم من الخدمات.',
    hero_h1: 'عالمك الرقمي، مجتمعاً في YekTap.',
    hero_p: 'من نمو الشبكات الاجتماعية والأرقام الافتراضية إلى الاشتراكات المميزة والحسابات الرقمية ورصيد الشرائح — تسليم فوري بأسعار مباشرة بالأفغاني والدولار.',
    hero_cta_primary: 'فتح لوحة الويب',
    hero_cta_secondary: 'إنشاء حساب مجاني',
    discover_more: 'اكتشف خدمات YekTap',
    showcase_eyebrow: 'خيارات أكثر في مكان واحد',
    showcase_h2: 'YekTap واحد. عالم من الإمكانيات.',
    showcase_sub: 'كل ما هو رقمي في لوحة واحدة — ادفع من محفظتك أو بنقاط الدعوة.',
    view_service: 'استكشف الخدمة',
    search_ph: 'ابحث في خدمات YekTap…',
    greeting: 'مرحباً، {name}',
    home_sub: 'الرئيسية · كل خدمات YekTap في مكان واحد',
    topup_balance: 'شحن الرصيد',
    invite_earn: 'ادعُ واربح · {pts} نقطة',
    recent_orders: 'الطلبات الأخيرة',
    view_all: 'عرض الكل',
    no_orders_yet: 'لا توجد طلبات بعد — ستظهر مشترياتك هنا.',
    copy_code: 'نسخ الرمز',
    redeem_now: 'استخدام الرمز',
    promo_placeholder: 'أدخل رمز الهدية أو الخصم…',
    social_sub: 'نمِّ حضورك؛ اطلب وتابع وأعد التعبئة في مكان واحد.',
    vn_sub: 'رقم واحد لحاجتك؛ رموز OTP فورية وأسعار ومخزون مباشر.',
    digital_title: 'الحسابات الرقمية',
    digital_sub: 'اشتراكات الذكاء الاصطناعي وVPN وأدوات التصميم والبث مع تسليم فوري.',
    tab_order: 'طلب',
    tab_orders: 'الطلبات',
    tab_manual: 'شراء يدوي',
    tab_smart: 'شراء ذكي',
    all_categories: 'كل الفئات',
    per_1k: 'لكل 1,000',
    btn_order: 'اطلب',
    pay_wallet: 'الدفع من المحفظة',
    pay_points: 'الدفع بنقاط الدعوة',
    logout: 'تسجيل الخروج',
    sign_in: 'تسجيل الدخول',
    sign_up: 'إنشاء حساب',
    admin_title: 'لوحة إدارة YekTap',
    save: 'حفظ التغييرات',
    refresh: 'تحديث',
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
    services_nav: 'Сервисы',
    how_nav: 'Как это работает',
    faq_nav: 'Вопросы',
    hero_eyebrow: 'Одна платформа. Мир сервисов.',
    hero_h1: 'Ваш цифровой мир — вместе в YekTap.',
    hero_p: 'От продвижения в соцсетях и виртуальных номеров до премиум-подписок, цифровых аккаунтов и пополнения SIM — мгновенная выдача и актуальные цены в AFG и USD.',
    hero_cta_primary: 'Открыть веб-панель',
    hero_cta_secondary: 'Создать аккаунт',
    discover_more: 'Сервисы YekTap',
    showcase_eyebrow: 'Больше выбора в одном месте',
    showcase_h2: 'Один YekTap. Мир возможностей.',
    showcase_sub: 'Всё цифровое в одной панели — оплата из кошелька или реферальными баллами.',
    view_service: 'Открыть сервис',
    search_ph: 'Поиск по сервисам YekTap…',
    greeting: 'Здравствуйте, {name}',
    home_sub: 'Главная · все сервисы YekTap в одном месте',
    topup_balance: 'Пополнить баланс',
    invite_earn: 'Приглашайте и получайте · {pts} баллов',
    recent_orders: 'Последние заказы',
    view_all: 'Все',
    no_orders_yet: 'Заказов пока нет — ваши покупки появятся здесь.',
    copy_code: 'Копировать код',
    redeem_now: 'Активировать код',
    promo_placeholder: 'Введите подарочный или промокод…',
    social_sub: 'Развивайте присутствие: заказ, отслеживание и докрутка в одном месте.',
    vn_sub: 'Номер под вашу задачу: мгновенные OTP, актуальные цены и наличие.',
    digital_title: 'Цифровые аккаунты',
    digital_sub: 'ИИ-подписки, VPN, дизайн, стриминг и инструменты с мгновенной выдачей.',
    tab_order: 'Заказ',
    tab_orders: 'Заказы',
    tab_manual: 'Вручную',
    tab_smart: 'Умная покупка',
    all_categories: 'Все категории',
    per_1k: 'за 1 000',
    btn_order: 'Заказать',
    pay_wallet: 'Оплатить из кошелька',
    pay_points: 'Оплатить баллами',
    logout: 'Выйти',
    sign_in: 'Войти',
    sign_up: 'Создать аккаунт',
    admin_title: 'Админ-панель YekTap',
    save: 'Сохранить',
    refresh: 'Обновить',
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
    services_nav: 'Hizmetler',
    how_nav: 'Nasıl Çalışır',
    faq_nav: 'SSS',
    hero_eyebrow: 'Tek platform. Bir dünya hizmet.',
    hero_h1: 'Dijital dünyan, YekTap’te bir arada.',
    hero_p: 'Sosyal medya büyümesi ve sanal numaralardan premium aboneliklere, dijital hesaplara ve SIM kontörüne — AFG ve USD canlı fiyatlarla anında teslimat.',
    hero_cta_primary: 'Web Panelini Aç',
    hero_cta_secondary: 'Ücretsiz Hesap Oluştur',
    discover_more: 'YekTap hizmetlerini keşfet',
    showcase_eyebrow: 'Daha fazla seçenek, tek yerde',
    showcase_h2: 'Tek YekTap. Sınırsız olanak.',
    showcase_sub: 'Tüm dijital ihtiyaçlar tek panelde — cüzdanından veya davet puanlarıyla öde.',
    view_service: 'Hizmeti incele',
    search_ph: 'YekTap hizmetlerinde ara…',
    greeting: 'Merhaba, {name}',
    home_sub: 'Ana Sayfa · Tüm YekTap hizmetleri tek yerde',
    topup_balance: 'Bakiye Yükle',
    invite_earn: 'Davet Et & Kazan · {pts} puan',
    recent_orders: 'Son Siparişler',
    view_all: 'Tümünü Gör',
    no_orders_yet: 'Henüz sipariş yok — satın aldıkların burada görünecek.',
    copy_code: 'Kodu Kopyala',
    redeem_now: 'Kodu Kullan',
    promo_placeholder: 'Hediye veya promosyon kodu girin…',
    social_sub: 'Varlığını büyüt; sipariş, takip ve yenileme tek yerde.',
    vn_sub: 'İhtiyacına özel numara; anında OTP, canlı fiyat ve stok.',
    digital_title: 'Dijital Hesaplar',
    digital_sub: 'Yapay zekâ abonelikleri, VPN, tasarım, yayın ve verimlilik araçları anında teslim.',
    tab_order: 'Sipariş',
    tab_orders: 'Siparişler',
    tab_manual: 'Manuel Alım',
    tab_smart: 'Akıllı Alım',
    all_categories: 'Tüm Kategoriler',
    per_1k: '1.000 başına',
    btn_order: 'Sipariş Ver',
    pay_wallet: 'Cüzdandan Öde',
    pay_points: 'Davet Puanıyla Öde',
    logout: 'Çıkış Yap',
    sign_in: 'Giriş Yap',
    sign_up: 'Hesap Oluştur',
    admin_title: 'YekTap Yönetim Paneli',
    save: 'Değişiklikleri Kaydet',
    refresh: 'Yenile',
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

/** Maps any language tag (Telegram `language_code`, saved prefs) to a supported LangCode. */
export function normalizeLang(raw: string | null | undefined): LangCode {
  const v = String(raw || '').trim().toLowerCase();
  if (v.startsWith('fa') || v.startsWith('ps') || v === 'prs' || v === 'dari') return 'fa';
  if (v.startsWith('ar')) return 'ar';
  if (v.startsWith('ru')) return 'ru';
  if (v.startsWith('tr')) return 'tr';
  return 'en';
}

/**
 * Inline translation for one-off UI strings: L(lang, { fa, en, ar?, ru?, tr? }).
 * Missing languages fall back to English (Persian only for 'fa').
 */
export function L(lang: LangCode, strings: { fa: string; en: string; ar?: string; ru?: string; tr?: string }): string {
  return strings[lang] ?? strings.en;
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
    const unit = lang === 'fa' || lang === 'ar' ? 'افغانی' : 'AFG';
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

type Msg = { fa: string; en: string; ar: string; ru: string; tr: string };
type ErrRule = { codes: string[]; match?: string[]; msg: Msg; action?: { label: Msg; path: string } };

const TOP_UP: { label: Msg; path: string } = {
  label: { fa: 'افزایش موجودی', en: 'Top Up', ar: 'شحن المحفظة', ru: 'Пополнить', tr: 'Bakiye Yükle' },
  path: '/panel/wallet',
};

// Backend EndpointError codes (tgcloud/endpoints/*) → user-facing text in every language.
const ERROR_RULES: ErrRule[] = [
  { codes: ['INSUFFICIENT_BALANCE'], match: ['insufficient wallet balance'], action: TOP_UP,
    msg: { fa: 'موجودی کیف پول شما کافی نیست.', en: 'Your wallet balance is insufficient.', ar: 'رصيد محفظتك غير كافٍ.', ru: 'Недостаточно средств на балансе.', tr: 'Cüzdan bakiyeniz yetersiz.' } },
  { codes: ['INSUFFICIENT_POINTS'], match: ['insufficient referral points', 'insufficient points'],
    action: { label: { fa: 'کسب امتیاز', en: 'Earn Points', ar: 'اكسب نقاط', ru: 'Получить баллы', tr: 'Puan Kazan' }, path: '/panel/wallet' },
    msg: { fa: 'امتیاز دعوت شما برای این سفارش کافی نیست.', en: 'You do not have enough referral points.', ar: 'نقاط الدعوة لديك غير كافية.', ru: 'Недостаточно реферальных баллов.', tr: 'Davet puanınız yetersiz.' } },
  { codes: ['OUT_OF_STOCK', 'NO_NUMBERS'], match: ['out of stock', 'no numbers currently available'],
    msg: { fa: 'این محصول در حال حاضر موجود نیست.', en: 'This item is currently out of stock.', ar: 'هذا المنتج غير متوفر حالياً.', ru: 'Товар временно отсутствует.', tr: 'Bu ürün şu anda stokta yok.' } },
  { codes: ['INVALID_EMAIL'], match: ['valid email'],
    msg: { fa: 'لطفاً یک آدرس ایمیل معتبر وارد کنید.', en: 'Please enter a valid email address.', ar: 'يرجى إدخال بريد إلكتروني صالح.', ru: 'Введите корректный email.', tr: 'Lütfen geçerli bir e-posta girin.' } },
  { codes: ['NOT_CONFIGURED', 'NO_GATEWAY'], match: ['not configured'],
    msg: { fa: 'این درگاه هنوز توسط مدیر تنظیم نشده است.', en: 'This service is not configured yet.', ar: 'هذه الخدمة غير مهيأة بعد.', ru: 'Сервис ещё не настроен.', tr: 'Bu hizmet henüz yapılandırılmadı.' } },
  { codes: ['RESTRICTED'],
    msg: { fa: 'حساب شما محدود شده است. با پشتیبانی تماس بگیرید.', en: 'Your account is restricted. Please contact support.', ar: 'حسابك مقيّد. تواصل مع الدعم.', ru: 'Ваш аккаунт ограничен. Обратитесь в поддержку.', tr: 'Hesabınız kısıtlandı. Destek ile iletişime geçin.' } },
  { codes: ['BUSY'],
    msg: { fa: 'یک عملیات دیگر در حال انجام است. چند لحظه صبر کنید.', en: 'Another request is in progress. Please wait a moment.', ar: 'هناك طلب آخر قيد التنفيذ. انتظر لحظة.', ru: 'Выполняется другой запрос. Подождите немного.', tr: 'Başka bir işlem sürüyor. Lütfen biraz bekleyin.' } },
  { codes: ['BAD_QUANTITY'],
    msg: { fa: 'تعداد وارد شده خارج از محدوده مجاز است.', en: 'The quantity is outside the allowed range.', ar: 'الكمية خارج النطاق المسموح.', ru: 'Количество вне допустимого диапазона.', tr: 'Miktar izin verilen aralığın dışında.' } },
  { codes: ['DUPLICATE_TX'],
    msg: { fa: 'این شناسه تراکنش قبلاً استفاده شده است.', en: 'This transaction ID has already been used.', ar: 'معرّف المعاملة هذا مستخدم مسبقاً.', ru: 'Этот ID транзакции уже использован.', tr: 'Bu işlem kimliği zaten kullanılmış.' } },
  { codes: ['UNDERPAID'],
    msg: { fa: 'مبلغ پرداختی کمتر از مبلغ سفارش است. با پشتیبانی تماس بگیرید.', en: 'The amount paid is less than the order amount. Please contact support.', ar: 'المبلغ المدفوع أقل من مبلغ الطلب. تواصل مع الدعم.', ru: 'Оплаченная сумма меньше суммы заказа. Обратитесь в поддержку.', tr: 'Ödenen tutar sipariş tutarından az. Destek ile iletişime geçin.' } },
  { codes: ['UNDER_REVIEW'],
    msg: { fa: 'پرداخت دریافت شد و برای بررسی به پشتیبانی ارسال گردید. پس از تایید، کیف پول شارژ می‌شود.', en: 'Payment received and sent for review. Your wallet will be credited once confirmed.', ar: 'تم استلام الدفعة وإرسالها للمراجعة. ستُضاف إلى محفظتك بعد التأكيد.', ru: 'Платёж получен и отправлен на проверку. Баланс пополнится после подтверждения.', tr: 'Ödeme alındı ve incelemeye gönderildi. Onaylandığında cüzdanınıza eklenecek.' } },
  { codes: ['VERIFY_FAILED', 'RETRY'],
    msg: { fa: 'تراکنش هنوز تایید نشد. شناسه را بررسی کنید و کمی بعد دوباره تلاش کنید.', en: 'The payment could not be verified yet. Check the ID and try again shortly.', ar: 'تعذّر التحقق من الدفع بعد. تحقق من المعرّف وحاول لاحقاً.', ru: 'Платёж пока не подтверждён. Проверьте ID и повторите позже.', tr: 'Ödeme henüz doğrulanamadı. Kimliği kontrol edip biraz sonra tekrar deneyin.' } },
  { codes: ['ALREADY_RESOLVED'],
    msg: { fa: 'این سفارش پرداخت قبلاً پردازش شده است.', en: 'This payment order has already been processed.', ar: 'تمت معالجة طلب الدفع هذا مسبقاً.', ru: 'Этот платёжный заказ уже обработан.', tr: 'Bu ödeme siparişi zaten işlendi.' } },
  { codes: ['TOO_MANY_OPEN_ORDERS'],
    msg: { fa: 'سفارش‌های پرداخت‌نشده زیادی دارید. یکی را پرداخت کنید یا حداکثر ۱۵ دقیقه صبر کنید تا سفارش‌های پرداخت‌نشده منقضی شوند.', en: 'You have too many unpaid payment orders. Pay one of them, or wait up to 15 minutes for unpaid orders to expire.', ar: 'لديك طلبات دفع غير مدفوعة كثيرة. ادفع أحدها أو انتظر حتى 15 دقيقة لتنتهي صلاحيتها.', ru: 'Слишком много неоплаченных заказов. Оплатите один или подождите до 15 минут, пока они истекут.', tr: 'Çok fazla ödenmemiş ödeme siparişiniz var. Birini ödeyin veya süresi dolması için en fazla 15 dakika bekleyin.' } },
  { codes: ['CODE_RECEIVED'],
    msg: { fa: 'کد پیامک دریافت شده؛ این شماره دیگر قابل لغو نیست.', en: 'The SMS code was already received; this number can no longer be cancelled.', ar: 'تم استلام رمز SMS؛ لا يمكن إلغاء هذا الرقم.', ru: 'SMS-код уже получен; номер больше нельзя отменить.', tr: 'SMS kodu zaten alındı; bu numara artık iptal edilemez.' } },
  { codes: ['ALREADY_REDEEMED', 'INVALID_PROMO', 'PROMO_EXHAUSTED'], match: ['already redeemed', 'invalid or inactive promo', 'promo code'],
    msg: { fa: 'کد هدیه نامعتبر است یا قبلاً استفاده شده.', en: 'This gift code is invalid or already used.', ar: 'رمز الهدية غير صالح أو مستخدم مسبقاً.', ru: 'Промокод недействителен или уже использован.', tr: 'Hediye kodu geçersiz veya zaten kullanılmış.' } },
  { codes: ['GATEWAY_ERROR', 'PROVIDER_ERROR'],
    msg: { fa: 'ارائه‌دهنده سرویس پاسخ نداد. اگر مبلغی کسر شده بود، بازگردانده شد.', en: 'The service provider could not complete this. Any charge has been refunded.', ar: 'تعذّر على مزوّد الخدمة إتمام الطلب. تم ردّ أي مبلغ مخصوم.', ru: 'Поставщик не смог выполнить запрос. Списанные средства возвращены.', tr: 'Hizmet sağlayıcı işlemi tamamlayamadı. Kesilen tutar iade edildi.' } },
  { codes: ['NETWORK_ERROR'], match: ['network error', 'failed to fetch'],
    msg: { fa: 'خطای اتصال. لطفاً دوباره تلاش کنید.', en: 'Connection error. Please try again.', ar: 'خطأ في الاتصال. حاول مرة أخرى.', ru: 'Ошибка сети. Попробуйте снова.', tr: 'Bağlantı hatası. Tekrar deneyin.' } },
  { codes: ['NOT_AVAILABLE_IN_TELEGRAM'],
    msg: { fa: 'این گزینه داخل تلگرام در دسترس نیست.', en: 'This option is not available inside Telegram.', ar: 'هذا الخيار غير متاح داخل تيليجرام.', ru: 'Эта функция недоступна в Telegram.', tr: 'Bu seçenek Telegram içinde kullanılamaz.' } },
  { codes: [], match: ['invalid credentials'],
    msg: { fa: 'ایمیل/شماره یا رمز عبور اشتباه است.', en: 'Invalid email/phone or password.', ar: 'بيانات الدخول غير صحيحة.', ru: 'Неверные учетные данные.', tr: 'Geçersiz giriş bilgileri.' } },
];

const GENERIC_ERROR: Msg = {
  fa: 'خطایی رخ داد. دوباره تلاش کنید.',
  en: 'Something went wrong. Please try again.',
  ar: 'حدث خطأ. حاول مرة أخرى.',
  ru: 'Что-то пошло не так. Попробуйте снова.',
  tr: 'Bir hata oluştu. Lütfen tekrar deneyin.',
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
