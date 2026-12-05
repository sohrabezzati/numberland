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
    title: pick({ fa: 'شبکه‌های اجتماعی', en: 'Social Media' }),
    shortDesc: pick({
      fa: 'عضو، دنبال‌کننده، بازدید و پسند برای شبکه‌های پرطرفدار — با پیگیری لحظه‌ای و جبران ریزش.',
      en: 'Followers, members, views and likes for every major platform — with live tracking and refill.',
    }),
    previewItems: pick({
      fa: ['عضو تلگرام بدون ریزش', 'دنبال‌کنندهٔ اینستاگرام', 'بازدید تیک‌تاک', 'مشترک یوتیوب', 'واکنش و پسند'],
      en: ['Telegram Non-Drop Members', 'Instagram Followers', 'TikTok Views', 'YouTube Subscribers', 'Reactions & Likes'],
    }),
    metaTag: pick({
      fa: '+۳٬۰۰۰ خدمت · قیمت لحظه‌ای',
      en: '3,000+ Services · Live Pricing',
    }),
  },
  {
    id: 'numbers',
    accent: 'sky',
    soon: false,
    route: '/panel/numbers',
    title: pick({ fa: 'شماره مجازی', en: 'Virtual Numbers' }),
    shortDesc: pick({
      fa: 'کد تأیید هر برنامه را در چند ثانیه بگیر؛ ۱۹۸ کشور، بیش از ۶۰۰ برنامه، با قیمت و موجودی لحظه‌ای.',
      en: 'Get verification codes in seconds — 198 countries, 600+ apps, live prices and stock.',
    }),
    previewItems: pick({
      fa: ['تلگرام', 'واتساپ', 'گوگل و جیمیل', 'چت‌جی‌پی‌تی', 'اینستاگرام', 'دیسکورد', 'تیک‌تاک'],
      en: ['Telegram', 'WhatsApp', 'Google / Gmail', 'OpenAI / ChatGPT', 'Instagram', 'Discord', 'TikTok'],
    }),
    metaTag: pick({
      fa: '۱۹۸ کشور · +۶۰۰ برنامه',
      en: '198 Countries · 600+ Apps',
    }),
  },
  {
    id: 'premium',
    accent: 'amber',
    soon: true,
    route: '/panel',
    title: pick({ fa: 'اشتراک‌های ویژه', en: 'Premium Subscriptions' }),
    shortDesc: pick({
      fa: 'تلگرام پریمیوم، استارز تلگرام، اسنپ‌چت پلاس و سکهٔ تیک‌تاک — با فعال‌سازی فوری.',
      en: 'Telegram Premium, Telegram Stars, Snapchat+ and TikTok Coins — activated instantly.',
    }),
    soonNote: pick({
      fa: 'اشتراک‌های ویژه به‌زودی اضافه می‌شوند؛ با فعال‌سازی فوری و پرداخت از کیف پول یا با امتیاز دعوت.',
      en: 'Premium subscriptions are coming soon — instant activation, paid from your wallet or with referral points.',
    }),
    previewItems: pick({
      fa: ['تلگرام پریمیوم', 'استارز تلگرام', 'اسنپ‌چت پلاس', 'سکهٔ تیک‌تاک'],
      en: ['Telegram Premium', 'Telegram Stars', 'Snapchat+', 'TikTok Coins'],
    }),
    metaTag: pick({
      fa: 'تلگرام · اسنپ‌چت · تیک‌تاک',
      en: 'Telegram · Snapchat · TikTok',
    }),
  },
  {
    id: 'digital_accounts',
    accent: 'emerald',
    soon: false,
    route: '/panel/digital',
    title: pick({ fa: 'حساب‌های دیجیتال', en: 'Digital Accounts' }),
    shortDesc: pick({
      fa: 'چت‌جی‌پی‌تی پلاس، کلود، وی‌پی‌ان، کپ‌کات پرو، کانوا پرو، اسپاتیفای، آفیس ۳۶۵ و بیشتر — با تحویل فوری.',
      en: 'ChatGPT Plus, Claude API, VPNs, CapCut Pro, Canva Pro, Spotify, Office 365 and more — delivered instantly.',
    }),
    previewItems: pick({
      fa: ['چت‌جی‌پی‌تی پلاس', 'دسترسی برنامه‌نویسی کلود و کدکس', 'کپ‌کات پرو', 'کانوا پرو', 'وی‌پی‌ان اکسپرس و سرف‌شارک', 'اسپاتیفای پریمیوم', 'آفیس ۳۶۵', 'فیگما و نوشن'],
      en: ['ChatGPT Plus', 'Claude & Codex API', 'CapCut Pro', 'Canva Pro', 'Express & Surfshark VPN', 'Spotify Premium', 'Office 365', 'Figma & Notion'],
    }),
    metaTag: pick({
      fa: '+۶۸ محصول · تحویل فوری',
      en: '68+ Products · Instant Delivery',
    }),
  },
  {
    id: 'sim_credit',
    accent: 'rose',
    soon: true,
    route: '/panel',
    title: pick({ fa: 'کریدیت سیم‌کارت', en: 'SIM Credit Top-Up' }),
    shortDesc: pick({
      fa: 'کریدیت هر سیم‌کارت افغانستان را در چند ثانیه شارژ کن؛ روشن، اتصالات، افغان‌بی‌سیم، اتوما و سلام.',
      en: 'Recharge any Afghan SIM in seconds — Roshan, Etisalat, AWCC, ATOMA and Salaam.',
    }),
    soonNote: pick({
      fa: 'به‌محض اتصال رسمی به اپراتورهای مخابراتی فعال می‌شود؛ شارژ از کیف پول با یک تپ.',
      en: 'Goes live as soon as we connect to the carriers officially — recharge from your wallet in one tap.',
    }),
    previewItems: pick({
      fa: ['روشن', 'اتصالات', 'افغان‌بی‌سیم', 'اتوما', 'سلام'],
      en: ['Roshan', 'Etisalat', 'AWCC', 'ATOMA', 'Salaam'],
    }),
    metaTag: pick({
      fa: '۵ اپراتور افغانستان',
      en: '5 Afghan Carriers',
    }),
  },
];
