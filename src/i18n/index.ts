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
    nav_admin: 'مدیریت',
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
    admin_title: 'پنل مدیریت گلیم',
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
    nav_admin: 'Admin',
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
    admin_title: 'Gelim Admin Console',
    save: 'Save Changes',
    refresh: 'Refresh',
  },
  ar: {
    brand: 'گلیم',
    brand_sub: 'لوحة الخدمات الرقمية',
    tagline: 'خذ راحتك، گلیم بيتك',
    slogan_wide: 'گلیم بسعة العالم الرقمي',
    open_panel: 'افتح اللوحة',
    services_nav: 'الخدمات',
    how_nav: 'كيف يعمل',
    faq_nav: 'الأسئلة الشائعة',
    hero_eyebrow: 'على قدّ لحافك مدّ رجليك',
    hero_h1: 'مع گلیم، صار لحافك بسعة العالم الرقمي.',
    hero_p: 'احصل على رموز التحقق خلال ثوانٍ، ونمِّ حساباتك على تيليجرام وإنستغرام، واشترك في تشات جي بي تي بلس وغيره من الحسابات المميزة — كل ذلك من محفظة واحدة. اشحن عبر حساب باي أو العملات الرقمية، وشاهد الأسعار بالأفغاني أو بالدولار.',
    hero_cta_primary: 'افتح لوحة الويب',
    hero_cta_secondary: 'أنشئ حساباً مجاناً',
    discover_more: 'استكشف خدمات گلیم',
    showcase_eyebrow: 'الخدمات',
    showcase_h2: 'خمس خدمات، محفظة واحدة.',
    showcase_sub: 'ثلاث منها متاحة الآن، والاشتراكات المميزة وشحن الشرائح قادمة قريباً.',
    view_service: 'عرض الخدمة',
    soon: 'قريباً',
    live_now: 'متاح الآن',
    nav_home: 'الرئيسية',
    nav_services: 'الخدمات',
    nav_orders: 'الطلبات',
    nav_wallet: 'المحفظة',
    nav_profile: 'حسابي',
    nav_admin: 'الإدارة',
    search_ph: 'ابحث عن خدمة، مثل أعضاء تيليجرام…',
    greeting: 'أهلاً، {name}',
    home_sub: 'ماذا تحتاج اليوم؟',
    topup_balance: 'شحن الرصيد',
    invite_earn: 'ادعُ أصدقاءك · {pts} نقطة',
    recent_orders: 'أحدث الطلبات',
    view_all: 'عرض الكل',
    no_orders_yet: 'لا توجد طلبات بعد. ستظهر أول عملية شراء لك هنا.',
    copy_code: 'نسخ الرمز',
    redeem_now: 'تفعيل الرمز',
    promo_placeholder: 'رمز الهدية أو الخصم',
    social_title: 'الشبكات الاجتماعية',
    social_sub: 'متابعون وأعضاء ومشاهدات وإعجابات — مع تتبّع لحظي وتعويض النقص.',
    vn_title: 'أرقام افتراضية',
    vn_sub: 'فعِّل أي تطبيق خلال ثوانٍ — أسعار ومخزون محدّث في 198 دولة.',
    digital_title: 'الحسابات الرقمية',
    digital_sub: 'حسابات الذكاء الاصطناعي وخدمات في بي إن والتصميم والبث والإنتاجية — تسليم فوري.',
    tab_order: 'طلب جديد',
    tab_orders: 'طلباتي',
    tab_manual: 'شراء يدوي',
    tab_smart: 'شراء ذكي',
    all_categories: 'كل الفئات',
    per_1k: 'لكل 1,000',
    btn_order: 'اطلب الآن',
    pay_wallet: 'ادفع من المحفظة',
    pay_points: 'ادفع بنقاط الدعوة',
    pts: 'نقطة',
    balance: 'الرصيد',
    logout: 'تسجيل الخروج',
    sign_in: 'تسجيل الدخول',
    auth_cta: 'الدخول أو التسجيل',
    sign_up: 'إنشاء حساب',
    admin_title: 'لوحة إدارة گلیم',
    save: 'حفظ التغييرات',
    refresh: 'تحديث',
  },
  ru: {
    brand: 'Gelim',
    brand_sub: 'Панель цифровых сервисов',
    tagline: 'Располагайтесь — это ваш Gelim',
    slogan_wide: 'Gelim размером с цифровой мир',
    open_panel: 'Открыть панель',
    services_nav: 'Сервисы',
    how_nav: 'Как это работает',
    faq_nav: 'Частые вопросы',
    hero_eyebrow: 'По одёжке протягивай ножки',
    hero_h1: 'Теперь ваш Gelim — размером с цифровой мир.',
    hero_p: 'Коды подтверждения за секунды, продвижение в Telegram и Instagram, ChatGPT Plus и другие премиум-аккаунты — всё из одного кошелька. Пополняйте через HesabPay или криптовалютой и смотрите цены в афгани или долларах.',
    hero_cta_primary: 'Открыть веб-панель',
    hero_cta_secondary: 'Создать аккаунт бесплатно',
    discover_more: 'Смотреть сервисы Gelim',
    showcase_eyebrow: 'Сервисы',
    showcase_h2: 'Пять сервисов. Один кошелёк.',
    showcase_sub: 'Три уже работают. Премиум-подписки и пополнение сим-карт — на подходе.',
    view_service: 'Открыть сервис',
    soon: 'Скоро',
    live_now: 'Доступно',
    nav_home: 'Главная',
    nav_services: 'Сервисы',
    nav_orders: 'Заказы',
    nav_wallet: 'Кошелёк',
    nav_profile: 'Профиль',
    nav_admin: 'Админка',
    search_ph: 'Поиск: например, участники Telegram…',
    greeting: 'Привет, {name}',
    home_sub: 'Что вам нужно сегодня?',
    topup_balance: 'Пополнить',
    invite_earn: 'Пригласите друзей · баллов: {pts}',
    recent_orders: 'Последние заказы',
    view_all: 'Смотреть все',
    no_orders_yet: 'Заказов пока нет. Здесь появится ваша первая покупка.',
    copy_code: 'Скопировать код',
    redeem_now: 'Активировать',
    promo_placeholder: 'Подарочный код или промокод',
    social_title: 'Соцсети',
    social_sub: 'Подписчики, участники, просмотры и лайки — с отслеживанием и докруткой.',
    vn_title: 'Виртуальные номера',
    vn_sub: 'Подтверждайте любые приложения за секунды — актуальные цены и наличие в 198 странах.',
    digital_title: 'Цифровые аккаунты',
    digital_sub: 'ИИ, VPN, дизайн, стриминг и рабочие сервисы — мгновенная выдача.',
    tab_order: 'Новый заказ',
    tab_orders: 'Мои заказы',
    tab_manual: 'Вручную',
    tab_smart: 'Умный подбор',
    all_categories: 'Все категории',
    per_1k: 'за 1 000',
    btn_order: 'Заказать',
    pay_wallet: 'Оплатить с баланса',
    pay_points: 'Оплатить баллами',
    pts: 'баллов',
    balance: 'Баланс',
    logout: 'Выйти',
    sign_in: 'Войти',
    auth_cta: 'Вход / Регистрация',
    sign_up: 'Создать аккаунт',
    admin_title: 'Админ-панель Gelim',
    save: 'Сохранить',
    refresh: 'Обновить',
  },
  tr: {
    brand: 'Gelim',
    brand_sub: 'Dijital Hizmet Paneli',
    tagline: 'Rahatına bak, Gelim senin',
    slogan_wide: 'Dijital dünya kadar geniş bir Gelim',
    open_panel: 'Paneli Aç',
    services_nav: 'Hizmetler',
    how_nav: 'Nasıl Çalışır',
    faq_nav: 'SSS',
    hero_eyebrow: 'Ayağını yorganına göre uzat',
    hero_h1: 'Artık Gelim’in, dijital dünya kadar geniş.',
    hero_p: 'Doğrulama kodlarını saniyeler içinde al, Telegram ve Instagram hesaplarını büyüt, ChatGPT Plus ve diğer premium hesapları satın al — hepsi tek cüzdandan. HesabPay ya da kriptoyla bakiye yükle; fiyatları afgani veya dolar olarak gör.',
    hero_cta_primary: 'Web Panelini Aç',
    hero_cta_secondary: 'Ücretsiz Hesap Oluştur',
    discover_more: 'Gelim hizmetlerini keşfet',
    showcase_eyebrow: 'Hizmetler',
    showcase_h2: 'Beş hizmet. Tek cüzdan.',
    showcase_sub: 'Üçü şu an aktif. Premium abonelikler ve SIM yükleme yolda.',
    view_service: 'Hizmeti Gör',
    soon: 'Yakında',
    live_now: 'Aktif',
    nav_home: 'Ana Sayfa',
    nav_services: 'Hizmetler',
    nav_orders: 'Siparişler',
    nav_wallet: 'Cüzdan',
    nav_profile: 'Profil',
    nav_admin: 'Yönetim',
    search_ph: 'Hizmet ara, ör. Telegram üyesi…',
    greeting: 'Merhaba, {name}',
    home_sub: 'Bugün neye ihtiyacın var?',
    topup_balance: 'Bakiye Yükle',
    invite_earn: 'Arkadaşlarını davet et · {pts} puan',
    recent_orders: 'Son Siparişler',
    view_all: 'Tümünü Gör',
    no_orders_yet: 'Henüz siparişin yok. İlk alışverişin burada görünecek.',
    copy_code: 'Kodu Kopyala',
    redeem_now: 'Kodu Kullan',
    promo_placeholder: 'Hediye veya indirim kodu',
    social_title: 'Sosyal Medya',
    social_sub: 'Takipçi, üye, izlenme ve beğeni — canlı takip ve telafi desteğiyle.',
    vn_title: 'Sanal Numaralar',
    vn_sub: 'Her uygulamayı saniyeler içinde doğrula — 198 ülkede canlı fiyat ve stok.',
    digital_title: 'Dijital Hesaplar',
    digital_sub: 'Yapay zekâ, VPN, tasarım, yayın ve verimlilik hesapları — anında teslim.',
    tab_order: 'Yeni Sipariş',
    tab_orders: 'Siparişlerim',
    tab_manual: 'Manuel Alım',
    tab_smart: 'Akıllı Alım',
    all_categories: 'Tüm Kategoriler',
    per_1k: '1.000 başına',
    btn_order: 'Sipariş Ver',
    pay_wallet: 'Cüzdanla Öde',
    pay_points: 'Puanla Öde',
    pts: 'puan',
    balance: 'Bakiye',
    logout: 'Çıkış Yap',
    sign_in: 'Giriş Yap',
    auth_cta: 'Giriş / Kayıt',
    sign_up: 'Hesap Oluştur',
    admin_title: 'Gelim Yönetim Paneli',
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

/** All five UI languages, required — the type system enforces full coverage of one-off strings. */
export type Localized = { fa: string; en: string; ar: string; ru: string; tr: string };

/** Inline translation for one-off UI strings: L(lang, { fa, en, ar, ru, tr }). */
export function L(lang: LangCode, strings: Localized): string {
  return strings[lang] ?? strings.en;
}

/**
 * Picks the right variant of catalog data that the backend only ships in Persian and English
 * (e.g. `nameFa` / `nameEn`): Persian for `fa`, English for every other language.
 * Use this instead of `lang === 'fa' ? a : b` for data (not UI copy).
 */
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
  label: { fa: 'افزایش موجودی', en: 'Top Up Wallet', ar: 'اشحن المحفظة', ru: 'Пополнить', tr: 'Bakiye Yükle' },
  path: '/panel/wallet',
};

// Backend EndpointError codes (tgcloud/endpoints/*) → user-facing text in every language.
const ERROR_RULES: ErrRule[] = [
  { codes: ['INSUFFICIENT_BALANCE'], match: ['insufficient wallet balance'], action: TOP_UP,
    msg: { fa: 'موجودی کیف پولت برای این سفارش کافی نیست. موجودی را افزایش بده و دوباره امتحان کن.', en: 'Not enough balance for this order. Top up your wallet and try again.', ar: 'رصيد محفظتك لا يكفي لهذا الطلب. اشحن المحفظة ثم حاول مجدداً.', ru: 'Недостаточно средств для этого заказа. Пополните кошелёк и повторите попытку.', tr: 'Bu sipariş için bakiyen yetersiz. Cüzdanına bakiye yükleyip tekrar dene.' } },
  { codes: ['INSUFFICIENT_POINTS'], match: ['insufficient referral points', 'insufficient points'],
    action: { label: { fa: 'کسب امتیاز', en: 'Earn Points', ar: 'اكسب النقاط', ru: 'Заработать баллы', tr: 'Puan Kazan' }, path: '/panel/wallet' },
    msg: { fa: 'امتیاز دعوتت برای این سفارش کافی نیست. دوستانت را دعوت کن تا امتیاز بیشتری بگیری.', en: 'Not enough referral points for this order. Invite friends to earn more.', ar: 'نقاط الدعوة لا تكفي لهذا الطلب. ادعُ أصدقاءك لتكسب المزيد.', ru: 'Недостаточно реферальных баллов. Пригласите друзей, чтобы получить больше.', tr: 'Bu sipariş için davet puanın yetersiz. Daha fazla kazanmak için arkadaşlarını davet et.' } },
  { codes: ['OUT_OF_STOCK', 'NO_NUMBERS'], match: ['out of stock', 'no numbers currently available'],
    msg: { fa: 'این مورد فعلاً موجود نیست. کمی بعد دوباره سر بزن یا گزینه دیگری انتخاب کن.', en: 'This item is out of stock right now. Check back soon or pick another option.', ar: 'هذا المنتج غير متوفر حالياً. عُد لاحقاً أو اختر خياراً آخر.', ru: 'Сейчас нет в наличии. Загляните позже или выберите другой вариант.', tr: 'Bu ürün şu an stokta yok. Biraz sonra tekrar bak ya da başka bir seçenek seç.' } },
  { codes: ['INVALID_EMAIL'], match: ['valid email'],
    msg: { fa: 'آدرس ایمیل درست نیست. آن را بررسی کن و دوباره وارد کن.', en: 'That email doesn’t look right. Check it and try again.', ar: 'عنوان البريد الإلكتروني غير صحيح. تحقّق منه وحاول مجدداً.', ru: 'Похоже, email указан с ошибкой. Проверьте адрес.', tr: 'E-posta adresi geçersiz görünüyor. Kontrol edip tekrar dene.' } },
  { codes: ['NOT_CONFIGURED', 'NO_GATEWAY'], match: ['not configured'],
    msg: { fa: 'این گزینه هنوز فعال نشده است. روش دیگری را امتحان کن یا به پشتیبانی پیام بده.', en: 'This option isn’t available yet. Try another method or contact support.', ar: 'هذا الخيار غير متاح بعد. جرّب طريقة أخرى أو تواصل مع الدعم.', ru: 'Эта опция пока недоступна. Выберите другой способ или напишите в поддержку.', tr: 'Bu seçenek henüz kullanılamıyor. Başka bir yöntem dene veya destekle iletişime geç.' } },
  { codes: ['RESTRICTED'],
    msg: { fa: 'حسابت محدود شده است. برای بررسی به پشتیبانی پیام بده.', en: 'Your account is restricted. Contact support to sort this out.', ar: 'حسابك مقيّد حالياً. تواصل مع الدعم لحل المشكلة.', ru: 'Ваш аккаунт ограничен. Напишите в поддержку, чтобы разобраться.', tr: 'Hesabın kısıtlandı. Çözüm için destekle iletişime geç.' } },
  { codes: ['BUSY'],
    msg: { fa: 'درخواست قبلی‌ات هنوز در حال انجام است. چند ثانیه صبر کن و دوباره امتحان کن.', en: 'Your previous request is still processing. Wait a few seconds and try again.', ar: 'طلبك السابق ما زال قيد المعالجة. انتظر بضع ثوانٍ ثم حاول مجدداً.', ru: 'Предыдущий запрос ещё обрабатывается. Подождите пару секунд и повторите.', tr: 'Önceki isteğin hâlâ işleniyor. Birkaç saniye bekleyip tekrar dene.' } },
  { codes: ['BAD_QUANTITY'],
    msg: { fa: 'این تعداد مجاز نیست. عددی بین حداقل و حداکثر این سرویس وارد کن.', en: 'Enter a quantity between this service’s minimum and maximum.', ar: 'أدخل كمية بين الحد الأدنى والحد الأقصى لهذه الخدمة.', ru: 'Укажите количество в пределах минимума и максимума для этой услуги.', tr: 'Bu hizmetin minimum ve maksimum değerleri arasında bir miktar gir.' } },
  { codes: ['DUPLICATE_TX'],
    msg: { fa: 'این شناسه تراکنش قبلاً ثبت شده است. اگر فکر می‌کنی اشتباهی رخ داده، به پشتیبانی پیام بده.', en: 'This transaction ID has already been used. If you think that’s a mistake, contact support.', ar: 'معرّف المعاملة هذا مستخدم مسبقاً. إن كنت تعتقد أن هناك خطأ، تواصل مع الدعم.', ru: 'Этот ID транзакции уже использован. Если это ошибка, напишите в поддержку.', tr: 'Bu işlem kimliği daha önce kullanılmış. Bir hata olduğunu düşünüyorsan destekle iletişime geç.' } },
  { codes: ['UNDERPAID'],
    msg: { fa: 'مبلغ پرداخت‌شده کمتر از مبلغ سفارش است. برای تکمیل آن به پشتیبانی پیام بده.', en: 'You paid less than the order total. Contact support to complete it.', ar: 'المبلغ المدفوع أقل من قيمة الطلب. تواصل مع الدعم لإكماله.', ru: 'Оплаченная сумма меньше суммы заказа. Напишите в поддержку, чтобы завершить оплату.', tr: 'Ödediğin tutar sipariş tutarından az. Tamamlamak için destekle iletişime geç.' } },
  { codes: ['UNDER_REVIEW'],
    msg: { fa: 'پرداختت دریافت شد و در حال بررسی است. پس از تایید، مبلغ به کیف پولت اضافه می‌شود.', en: 'Payment received and under review. Your wallet will be credited once it’s confirmed.', ar: 'استلمنا دفعتك وهي قيد المراجعة. سيُضاف المبلغ إلى محفظتك فور التأكيد.', ru: 'Платёж получен и проверяется. Средства поступят на баланс после подтверждения.', tr: 'Ödemen alındı ve inceleniyor. Onaylanınca tutar cüzdanına eklenecek.' } },
  { codes: ['VERIFY_FAILED', 'RETRY'],
    msg: { fa: 'تراکنش هنوز تایید نشده است. شناسه را بررسی کن و چند دقیقه بعد دوباره امتحان کن.', en: 'We couldn’t verify this payment yet. Double-check the ID and try again in a few minutes.', ar: 'لم نتمكن من التحقق من الدفعة بعد. راجع المعرّف وحاول مجدداً بعد دقائق.', ru: 'Платёж пока не подтверждён. Проверьте ID и повторите через несколько минут.', tr: 'Ödeme henüz doğrulanamadı. Kimliği kontrol edip birkaç dakika sonra tekrar dene.' } },
  { codes: ['ALREADY_RESOLVED'],
    msg: { fa: 'این پرداخت قبلاً پردازش شده است. نتیجه را در کیف پولت ببین.', en: 'This payment has already been processed. Check your wallet for the result.', ar: 'تمت معالجة هذه الدفعة مسبقاً. راجع محفظتك لمعرفة النتيجة.', ru: 'Этот платёж уже обработан. Результат — в вашем кошельке.', tr: 'Bu ödeme zaten işlendi. Sonucu cüzdanında görebilirsin.' } },
  { codes: ['TOO_MANY_OPEN_ORDERS'],
    msg: { fa: 'چند درخواست پرداخت باز داری. یکی را پرداخت کن یا حداکثر ۱۵ دقیقه صبر کن تا خودکار منقضی شوند.', en: 'You have too many unpaid payment requests. Pay one, or wait up to 15 minutes for them to expire.', ar: 'لديك طلبات دفع غير مدفوعة كثيرة. ادفع أحدها أو انتظر حتى 15 دقيقة لتنتهي صلاحيتها تلقائياً.', ru: 'Слишком много неоплаченных счетов. Оплатите один или подождите до 15 минут — они истекут автоматически.', tr: 'Çok fazla ödenmemiş ödeme talebin var. Birini öde ya da süresinin dolması için en fazla 15 dakika bekle.' } },
  { codes: ['CODE_RECEIVED'],
    msg: { fa: 'کد تایید این شماره رسیده است، بنابراین دیگر قابل لغو نیست.', en: 'The verification code has already arrived, so this number can no longer be cancelled.', ar: 'وصل رمز التحقق بالفعل، لذا لم يعد بالإمكان إلغاء هذا الرقم.', ru: 'Код уже получен, поэтому номер больше нельзя отменить.', tr: 'Doğrulama kodu zaten geldi; bu numara artık iptal edilemez.' } },
  { codes: ['ALREADY_REDEEMED', 'INVALID_PROMO', 'PROMO_EXHAUSTED'], match: ['already redeemed', 'invalid or inactive promo', 'promo code'],
    msg: { fa: 'این کد نامعتبر است، منقضی شده یا قبلاً استفاده شده است.', en: 'This code is invalid, expired or already used.', ar: 'هذا الرمز غير صالح أو منتهي الصلاحية أو مستخدم مسبقاً.', ru: 'Код недействителен, истёк или уже использован.', tr: 'Bu kod geçersiz, süresi dolmuş ya da zaten kullanılmış.' } },
  { codes: ['GATEWAY_ERROR', 'PROVIDER_ERROR'],
    msg: { fa: 'ارائه‌دهنده سرویس نتوانست درخواست را انجام دهد. اگر مبلغی کسر شده بود، بازگردانده شد. کمی بعد دوباره امتحان کن.', en: 'The provider couldn’t complete this request. Any charge has been refunded — please try again shortly.', ar: 'تعذّر على مزوّد الخدمة إتمام الطلب. أُعيد أي مبلغ مخصوم — حاول مجدداً بعد قليل.', ru: 'Поставщик не смог выполнить запрос. Списанные средства возвращены — попробуйте чуть позже.', tr: 'Sağlayıcı isteği tamamlayamadı. Kesilen tutar iade edildi — biraz sonra tekrar dene.' } },
  { codes: ['NETWORK_ERROR'], match: ['network error', 'failed to fetch'],
    msg: { fa: 'اتصال برقرار نشد. اینترنتت را بررسی کن و دوباره امتحان کن.', en: 'Connection problem. Check your internet and try again.', ar: 'تعذّر الاتصال. تحقّق من الإنترنت وحاول مجدداً.', ru: 'Нет соединения. Проверьте интернет и повторите попытку.', tr: 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.' } },
  { codes: ['NOT_AVAILABLE_IN_TELEGRAM'],
    msg: { fa: 'این گزینه داخل تلگرام در دسترس نیست. از پنل وب گلیم استفاده کن.', en: 'This option isn’t available inside Telegram. Use the Gelim web panel instead.', ar: 'هذا الخيار غير متاح داخل تيليجرام. استخدم لوحة گلیم على الويب.', ru: 'Эта функция недоступна в Telegram. Воспользуйтесь веб-панелью Gelim.', tr: 'Bu seçenek Telegram içinde kullanılamaz. Bunun yerine Gelim web panelini kullan.' } },
  { codes: [], match: ['invalid credentials'],
    msg: { fa: 'ایمیل/شماره یا رمز عبور درست نیست.', en: 'Incorrect email/phone or password.', ar: 'البريد الإلكتروني/رقم الهاتف أو كلمة المرور غير صحيحة.', ru: 'Неверный email/телефон или пароль.', tr: 'E-posta/telefon veya şifre hatalı.' } },
];

const GENERIC_ERROR: Msg = {
  fa: 'مشکلی پیش آمد. لطفاً دوباره امتحان کن.',
  en: 'Something went wrong. Please try again.',
  ar: 'حدث خطأ ما. حاول مجدداً.',
  ru: 'Что-то пошло не так. Попробуйте ещё раз.',
  tr: 'Bir şeyler ters gitti. Lütfen tekrar dene.',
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

/** Persian/Arabic names for the most-used apps; every other app keeps its brand spelling. */
const APP_NAMES: Record<string, { fa: string; ar: string }> = {
  telegram: { fa: 'تلگرام', ar: 'تيليجرام' },
  whatsapp: { fa: 'واتساپ', ar: 'واتساب' },
  google: { fa: 'گوگل', ar: 'جوجل' },
  chatgpt: { fa: 'چت‌جی‌پی‌تی', ar: 'تشات جي بي تي' },
  openai: { fa: 'اوپن‌ای‌آی', ar: 'أوبن إيه آي' },
  instagram: { fa: 'اینستاگرام', ar: 'إنستغرام' },
  'x (twitter)': { fa: 'ایکس (توییتر)', ar: 'إكس (تويتر)' },
  twitter: { fa: 'توییتر', ar: 'تويتر' },
  facebook: { fa: 'فیسبوک', ar: 'فيسبوك' },
  discord: { fa: 'دیسکورد', ar: 'ديسكورد' },
  microsoft: { fa: 'مایکروسافت', ar: 'مايكروسوفت' },
  tiktok: { fa: 'تیک‌تاک', ar: 'تيك توك' },
  amazon: { fa: 'آمازون', ar: 'أمازون' },
  paypal: { fa: 'پی‌پال', ar: 'باي بال' },
  snapchat: { fa: 'اسنپ‌چت', ar: 'سناب شات' },
  youtube: { fa: 'یوتیوب', ar: 'يوتيوب' },
  viber: { fa: 'وایبر', ar: 'فايبر' },
  imo: { fa: 'ایمو', ar: 'إيمو' },
  signal: { fa: 'سیگنال', ar: 'سيجنال' },
  apple: { fa: 'اپل', ar: 'آبل' },
  netflix: { fa: 'نتفلیکس', ar: 'نتفليكس' },
  linkedin: { fa: 'لینکدین', ar: 'لينكدإن' },
  binance: { fa: 'بایننس', ar: 'باينانس' },
};
export function appName(name: string, lang: LangCode): string {
  if (lang !== 'fa' && lang !== 'ar') return name;
  return APP_NAMES[name.trim().toLowerCase()]?.[lang] ?? name;
}
