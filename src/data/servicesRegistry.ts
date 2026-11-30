import type { LangCode } from '../types';

export interface PlatformServiceDef {
  id: 'social' | 'numbers' | 'premium' | 'digital_accounts' | 'sim_credit';
  accent: 'violet' | 'sky' | 'amber' | 'emerald' | 'rose';
  soon: boolean;
  route: string;
  title: (lang: LangCode) => string;
  shortDesc: (lang: LangCode) => string;
  soonNote?: (lang: LangCode) => string;
  previewItems: (lang: LangCode) => string[];
  metaTag: (lang: LangCode) => string;
}

type I18n<T> = Record<LangCode, T>;
const pick =
  <T,>(table: I18n<T>) =>
  (l: LangCode): T =>
    table[l] ?? table.en;

export const SERVICE_REGISTRY: PlatformServiceDef[] = [
  {
    id: 'social',
    accent: 'violet',
    soon: false,
    route: '/panel/social',
    title: pick({ fa: 'شبکه‌های اجتماعی', en: 'Social Media', ar: 'الشبكات الاجتماعية', ru: 'Социальные сети', tr: 'Sosyal Medya' }),
    shortDesc: pick({
      fa: 'عضو، دنبال‌کننده، بازدید و پسند برای شبکه‌های پرطرفدار — با پیگیری لحظه‌ای و جبران ریزش.',
      en: 'Followers, members, views and likes for every major platform — with live tracking and refill.',
      ar: 'متابعون وأعضاء ومشاهدات وإعجابات لكل المنصات الكبرى — مع تتبّع لحظي وتعويض النقص.',
      ru: 'Подписчики, участники, просмотры и лайки для всех популярных платформ — с отслеживанием и докруткой.',
      tr: 'Tüm büyük platformlar için takipçi, üye, izlenme ve beğeni — canlı takip ve telafi desteğiyle.',
    }),
    previewItems: pick({
      fa: ['عضو تلگرام بدون ریزش', 'دنبال‌کنندهٔ اینستاگرام', 'بازدید تیک‌تاک', 'مشترک یوتیوب', 'واکنش و پسند'],
      en: ['Telegram Non-Drop Members', 'Instagram Followers', 'TikTok Views', 'YouTube Subscribers', 'Reactions & Likes'],
      ar: ['أعضاء تيليجرام ثابتون', 'متابعو إنستغرام', 'مشاهدات تيك توك', 'مشتركو يوتيوب', 'تفاعلات وإعجابات'],
      ru: ['Участники Telegram без списаний', 'Подписчики Instagram', 'Просмотры TikTok', 'Подписчики YouTube', 'Реакции и лайки'],
      tr: ['Düşmeyen Telegram Üyeleri', 'Instagram Takipçileri', 'TikTok İzlenmeleri', 'YouTube Aboneleri', 'Tepkiler ve Beğeniler'],
    }),
    metaTag: pick({
      fa: '+۳٬۰۰۰ خدمت · قیمت لحظه‌ای',
      en: '3,000+ Services · Live Pricing',
      ar: '+٣٬٠٠٠ خدمة · أسعار محدّثة',
      ru: '3 000+ услуг · актуальные цены',
      tr: '3.000+ Hizmet · Canlı Fiyat',
    }),
  },
  {
    id: 'numbers',
    accent: 'sky',
    soon: false,
    route: '/panel/numbers',
    title: pick({ fa: 'شماره مجازی', en: 'Virtual Numbers', ar: 'أرقام افتراضية', ru: 'Виртуальные номера', tr: 'Sanal Numaralar' }),
    shortDesc: pick({
      fa: 'کد تأیید هر برنامه را در چند ثانیه بگیر؛ ۱۹۸ کشور، بیش از ۶۰۰ برنامه، با قیمت و موجودی لحظه‌ای.',
      en: 'Get verification codes in seconds — 198 countries, 600+ apps, live prices and stock.',
      ar: 'استلم رموز التحقق خلال ثوانٍ — ١٩٨ دولة وأكثر من ٦٠٠ تطبيق، بأسعار ومخزون محدّث.',
      ru: 'Коды подтверждения за секунды — 198 стран, 600+ приложений, актуальные цены и наличие.',
      tr: 'Doğrulama kodları saniyeler içinde — 198 ülke, 600+ uygulama, canlı fiyat ve stok.',
    }),
    previewItems: pick({
      fa: ['تلگرام', 'واتساپ', 'گوگل و جیمیل', 'چت‌جی‌پی‌تی', 'اینستاگرام', 'دیسکورد', 'تیک‌تاک'],
      en: ['Telegram', 'WhatsApp', 'Google / Gmail', 'OpenAI / ChatGPT', 'Instagram', 'Discord', 'TikTok'],
      ar: ['تيليجرام', 'واتساب', 'جوجل وجيميل', 'تشات جي بي تي', 'إنستغرام', 'ديسكورد', 'تيك توك'],
      ru: ['Telegram', 'WhatsApp', 'Google / Gmail', 'OpenAI / ChatGPT', 'Instagram', 'Discord', 'TikTok'],
      tr: ['Telegram', 'WhatsApp', 'Google / Gmail', 'OpenAI / ChatGPT', 'Instagram', 'Discord', 'TikTok'],
    }),
    metaTag: pick({
      fa: '۱۹۸ کشور · +۶۰۰ برنامه',
      en: '198 Countries · 600+ Apps',
      ar: '١٩٨ دولة · +٦٠٠ تطبيق',
      ru: '198 стран · 600+ приложений',
      tr: '198 Ülke · 600+ Uygulama',
    }),
  },
  {
    id: 'premium',
    accent: 'amber',
    soon: true,
    route: '/panel',
    title: pick({ fa: 'اشتراک‌های ویژه', en: 'Premium Subscriptions', ar: 'الاشتراكات المميزة', ru: 'Премиум-подписки', tr: 'Premium Abonelikler' }),
    shortDesc: pick({
      fa: 'تلگرام پریمیوم، استارز تلگرام، اسنپ‌چت پلاس و سکهٔ تیک‌تاک — با فعال‌سازی فوری.',
      en: 'Telegram Premium, Telegram Stars, Snapchat+ and TikTok Coins — activated instantly.',
      ar: 'تيليجرام بريميوم ونجوم تيليجرام وسناب شات+ وعملات تيك توك — بتفعيل فوري.',
      ru: 'Telegram Premium, Telegram Stars, Snapchat+ и монеты TikTok — с мгновенной активацией.',
      tr: 'Telegram Premium, Telegram Stars, Snapchat+ ve TikTok Jetonları — anında aktivasyon.',
    }),
    soonNote: pick({
      fa: 'اشتراک‌های ویژه به‌زودی اضافه می‌شوند؛ با فعال‌سازی فوری و پرداخت از کیف پول یا با امتیاز دعوت.',
      en: 'Premium subscriptions are coming soon — instant activation, paid from your wallet or with referral points.',
      ar: 'الاشتراكات المميزة قادمة قريباً — تفعيل فوري والدفع من محفظتك أو بنقاط الدعوة.',
      ru: 'Премиум-подписки скоро появятся — мгновенная активация, оплата из кошелька или баллами.',
      tr: 'Premium abonelikler yakında geliyor — anında aktivasyon, cüzdanla ya da davet puanıyla ödeme.',
    }),
    previewItems: pick({
      fa: ['تلگرام پریمیوم', 'استارز تلگرام', 'اسنپ‌چت پلاس', 'سکهٔ تیک‌تاک'],
      en: ['Telegram Premium', 'Telegram Stars', 'Snapchat+', 'TikTok Coins'],
      ar: ['تيليجرام بريميوم', 'نجوم تيليجرام', 'سناب شات+', 'عملات تيك توك'],
      ru: ['Telegram Premium', 'Telegram Stars', 'Snapchat+', 'Монеты TikTok'],
      tr: ['Telegram Premium', 'Telegram Stars', 'Snapchat+', 'TikTok Jetonları'],
    }),
    metaTag: pick({
      fa: 'تلگرام · اسنپ‌چت · تیک‌تاک',
      en: 'Telegram · Snapchat · TikTok',
      ar: 'تيليجرام · سناب شات · تيك توك',
      ru: 'Telegram · Snapchat · TikTok',
      tr: 'Telegram · Snapchat · TikTok',
    }),
  },
  {
    id: 'digital_accounts',
    accent: 'emerald',
    soon: false,
    route: '/panel/digital',
    title: pick({ fa: 'حساب‌های دیجیتال', en: 'Digital Accounts', ar: 'الحسابات الرقمية', ru: 'Цифровые аккаунты', tr: 'Dijital Hesaplar' }),
    shortDesc: pick({
      fa: 'چت‌جی‌پی‌تی پلاس، کلود، وی‌پی‌ان، کپ‌کات پرو، کانوا پرو، اسپاتیفای، آفیس ۳۶۵ و بیشتر — با تحویل فوری.',
      en: 'ChatGPT Plus, Claude API, VPNs, CapCut Pro, Canva Pro, Spotify, Office 365 and more — delivered instantly.',
      ar: 'تشات جي بي تي بلس وكلود وشبكات في بي إن وكاب كات برو وكانفا برو وسبوتيفاي وأوفيس ٣٦٥ والمزيد — تسليم فوري.',
      ru: 'ChatGPT Plus, Claude API, VPN, CapCut Pro, Canva Pro, Spotify, Office 365 и другое — мгновенная выдача.',
      tr: 'ChatGPT Plus, Claude API, VPN, CapCut Pro, Canva Pro, Spotify, Office 365 ve daha fazlası — anında teslim.',
    }),
    previewItems: pick({
      fa: ['چت‌جی‌پی‌تی پلاس', 'دسترسی برنامه‌نویسی کلود و کدکس', 'کپ‌کات پرو', 'کانوا پرو', 'وی‌پی‌ان اکسپرس و سرف‌شارک', 'اسپاتیفای پریمیوم', 'آفیس ۳۶۵', 'فیگما و نوشن'],
      en: ['ChatGPT Plus', 'Claude & Codex API', 'CapCut Pro', 'Canva Pro', 'Express & Surfshark VPN', 'Spotify Premium', 'Office 365', 'Figma & Notion'],
      ar: ['تشات جي بي تي بلس', 'واجهة برمجة كلود وكودكس', 'كاب كات برو', 'كانفا برو', 'إكسبريس وسيرفشارك في بي إن', 'سبوتيفاي بريميوم', 'أوفيس ٣٦٥', 'فيجما ونوشن'],
      ru: ['ChatGPT Plus', 'Claude и Codex API', 'CapCut Pro', 'Canva Pro', 'Express и Surfshark VPN', 'Spotify Premium', 'Office 365', 'Figma и Notion'],
      tr: ['ChatGPT Plus', 'Claude ve Codex API', 'CapCut Pro', 'Canva Pro', 'Express ve Surfshark VPN', 'Spotify Premium', 'Office 365', 'Figma ve Notion'],
    }),
    metaTag: pick({
      fa: '+۶۸ محصول · تحویل فوری',
      en: '68+ Products · Instant Delivery',
      ar: '+٦٨ منتجاً · تسليم فوري',
      ru: '68+ товаров · мгновенная выдача',
      tr: '68+ Ürün · Anında Teslim',
    }),
  },
  {
    id: 'sim_credit',
    accent: 'rose',
    soon: true,
    route: '/panel',
    title: pick({ fa: 'کریدیت سیم‌کارت', en: 'SIM Credit Top-Up', ar: 'شحن رصيد الشريحة', ru: 'Пополнение сим-карт', tr: 'SIM Kontör Yükleme' }),
    shortDesc: pick({
      fa: 'کریدیت هر سیم‌کارت افغانستان را در چند ثانیه شارژ کن؛ روشن، اتصالات، افغان‌بی‌سیم، اتوما و سلام.',
      en: 'Recharge any Afghan SIM in seconds — Roshan, Etisalat, AWCC, ATOMA and Salaam.',
      ar: 'اشحن رصيد أي شريحة أفغانية خلال ثوانٍ — روشن واتصالات وأفغان وايرلس وأتوما وسلام.',
      ru: 'Пополняйте любую афганскую сим-карту за секунды — Roshan, Etisalat, AWCC, ATOMA и Salaam.',
      tr: 'Her Afgan SIM kartına saniyeler içinde kontör yükle — Roshan, Etisalat, AWCC, ATOMA ve Salaam.',
    }),
    soonNote: pick({
      fa: 'به‌محض اتصال رسمی به اپراتورهای مخابراتی فعال می‌شود؛ شارژ از کیف پول با یک تپ.',
      en: 'Goes live as soon as we connect to the carriers officially — recharge from your wallet in one tap.',
      ar: 'تُفعَّل فور ربطنا الرسمي بشركات الاتصالات — اشحن من محفظتك بلمسة واحدة.',
      ru: 'Заработает сразу после официального подключения к операторам — пополнение с баланса в одно касание.',
      tr: 'Operatörlerle resmi bağlantı kurulur kurulmaz açılacak — cüzdanından tek dokunuşla yükle.',
    }),
    previewItems: pick({
      fa: ['روشن', 'اتصالات', 'افغان‌بی‌سیم', 'اتوما', 'سلام'],
      en: ['Roshan', 'Etisalat', 'AWCC', 'ATOMA', 'Salaam'],
      ar: ['روشن', 'اتصالات', 'أفغان وايرلس', 'أتوما', 'سلام'],
      ru: ['Roshan', 'Etisalat', 'AWCC', 'ATOMA', 'Salaam'],
      tr: ['Roshan', 'Etisalat', 'AWCC', 'ATOMA', 'Salaam'],
    }),
    metaTag: pick({
      fa: '۵ اپراتور افغانستان',
      en: '5 Afghan Carriers',
      ar: '٥ مشغّلين أفغان',
      ru: '5 операторов Афганистана',
      tr: '5 Afgan Operatörü',
    }),
  },
];
