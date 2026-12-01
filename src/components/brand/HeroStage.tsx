import { useId } from 'preact/hooks';
import type { LangCode } from '../../types';
import { L, formatMoneyUsd } from '../../i18n';
import { BrandMark } from './BrandMark';
import { ServiceArt } from './ServiceArt';
import { PlatformIcon, CheckIcon, ShieldIcon } from '../Icons';

/**
 * Landing hero composition — the product story in one frame:
 * a unified wallet (AFN ⇄ USD, cross-fading on a loop), an SMS code arriving,
 * a digital account delivered, social growth, and the refund guarantee, all
 * sitting on the woven micro-grid. Built from live HTML/SVG micro-components so it
 * stays crisp, translatable, theme-aware and mirrors for RTL via logical properties.
 * Purely illustrative: aria-hidden, no focusable elements.
 */
export function HeroStage({ lang, num }: { lang: LangCode; num: (v: string) => string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gid = (k: string) => `hs-${uid}-${k}`;
  const t = (o: Record<LangCode, string>) => L(lang, o);
  // Amounts use the app's own formatter in both currencies; the CSS loop cross-fades AFG → USD.
  const RATE = 70.75;
  // The signed number is its own LTR isolate so "−42" never flips around the unit in RTL.
  const money = (usd: number, sign = '') => {
    const afn = formatMoneyUsd(usd, 'AFN', RATE, lang);
    const cut = afn.lastIndexOf(' ');
    return (
      <span class="hs-money">
        <bdi class="hs-cur is-afn">
          <bdi dir="ltr">{sign}{afn.slice(0, cut)}</bdi> {afn.slice(cut + 1)}
        </bdi>
        <bdi class="hs-cur is-usd" dir="ltr">{sign}{formatMoneyUsd(usd, 'USD', RATE, lang)}</bdi>
      </span>
    );
  };

  return (
    <div class="hs" aria-hidden="true">
      {/* Woven field: micro-grid + two interlocking strands (the mark's warp & weft, at stage scale). */}
      <svg class="hs-field" viewBox="0 0 1040 420" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id={gid('grid')} width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" class="hs-gridline" />
          </pattern>
          <pattern id={gid('nodes')} width="96" height="96" patternUnits="userSpaceOnUse">
            <path d="M-3 0h6M0-3v6M93 0h6M96-3v6M-3 96h6M0 93v6M93 96h6M96 93v6" class="hs-node" />
          </pattern>
          <radialGradient id={gid('fade')} cx="0.5" cy="0.45" r="0.6">
            <stop offset="0" stop-color="#fff" />
            <stop offset="1" stop-color="#fff" stop-opacity="0" />
          </radialGradient>
          <mask id={gid('mask')} maskUnits="userSpaceOnUse" x="0" y="0" width="1040" height="420">
            <rect width="1040" height="420" fill={`url(#${gid('fade')})`} />
          </mask>
          <linearGradient id={gid('warp')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" class="hs-strand-stop" stop-opacity="0" />
            <stop offset="0.5" class="hs-strand-stop" stop-opacity="0.55" />
            <stop offset="1" class="hs-strand-stop" stop-opacity="0" />
          </linearGradient>
        </defs>
        <g mask={`url(#${gid('mask')})`}>
          <rect width="1040" height="420" fill={`url(#${gid('grid')})`} />
          <rect width="1040" height="420" fill={`url(#${gid('nodes')})`} />
          <path d="M40 96H336l48 48V420" class="hs-strand" stroke={`url(#${gid('warp')})`} />
          <path d="M0 324H648l48-48V168H560" class="hs-strand is-weft" stroke={`url(#${gid('warp')})`} />
          <path d="M1000 72H744l-48 48v60" class="hs-strand is-thin" stroke={`url(#${gid('warp')})`} />
        </g>
      </svg>

      {/* ---------- Wallet (centre) ---------- */}
      <div class="hs-card hs-wallet">
        <div class="hs-wallet-head">
          <span class="hs-wallet-id">
            <BrandMark size={26} />
            <span>
              <strong>{t({ fa: 'کیف پول گلیم', en: 'Gelim Wallet', ar: 'محفظة گلیم', ru: 'Кошелёк Gelim', tr: 'Gelim Cüzdan' })}</strong>
              <small>{t({ fa: 'یک موجودی برای همه‌چیز', en: 'One balance for everything', ar: 'رصيد واحد لكل شيء', ru: 'Один баланс для всего', tr: 'Her şey için tek bakiye' })}</small>
            </span>
          </span>
          <span class="hs-toggle">
            <span class="hs-toggle-pill" />
            <span class="hs-toggle-opt is-afn">{t({ fa: 'افغانی', en: 'AFG', ar: 'أفغاني', ru: 'AFG', tr: 'AFG' })}</span>
            <span class="hs-toggle-opt is-usd">{t({ fa: 'دلار', en: 'USD', ar: 'دولار', ru: 'USD', tr: 'USD' })}</span>
          </span>
        </div>

        <div class="hs-balance">
          <small>{t({ fa: 'موجودی قابل استفاده', en: 'Available balance', ar: 'الرصيد المتاح', ru: 'Доступный баланс', tr: 'Kullanılabilir bakiye' })}</small>
          <div class="hs-balance-row">
            {money(176.4)}
            <span class="hs-rate">
              <span class="hs-live" />
              <bdi>{t({ fa: `هر دلار ${num(String(RATE))} افغانی`, en: `$1 = ${RATE} AFG`, ar: `الدولار = ${num(String(RATE))} أفغاني`, ru: `$1 = ${RATE} AFG`, tr: `$1 = ${RATE} AFG` })}</bdi>
            </span>
          </div>
          <svg class="hs-spark" viewBox="0 0 300 44" preserveAspectRatio="none">
            <defs>
              <linearGradient id={gid('area')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" class="hs-spark-stop" stop-opacity="0.28" />
                <stop offset="1" class="hs-spark-stop" stop-opacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 34 30 30 60 32 90 24 120 27 150 20 180 22 210 14 240 17 270 8 300 6V44H0Z" fill={`url(#${gid('area')})`} />
            <path d="M0 34 30 30 60 32 90 24 120 27 150 20 180 22 210 14 240 17 270 8 300 6" class="hs-spark-line" />
          </svg>
        </div>

        <ul class="hs-ledger">
          <li>
            <span class="hs-ledger-ico accent-emerald"><ServiceArt id="wallet" size={20} /></span>
            <span class="hs-ledger-txt">
              <strong>{t({ fa: 'شارژ با حساب‌پی', en: 'HesabPay top-up', ar: 'شحن عبر حساب باي', ru: 'Пополнение HesabPay', tr: 'HesabPay yükleme' })}</strong>
              <small>{t({ fa: 'تأیید خودکار', en: 'Auto-confirmed', ar: 'تأكيد تلقائي', ru: 'Зачислено автоматически', tr: 'Otomatik onaylandı' })}</small>
            </span>
            <span class="hs-amt is-in">{money(49.47, '+')}</span>
          </li>
          <li>
            <span class="hs-ledger-ico accent-sky"><ServiceArt id="numbers" size={20} /></span>
            <span class="hs-ledger-txt">
              <strong>{t({ fa: 'شماره مجازی تلگرام', en: 'Telegram number', ar: 'رقم تيليجرام', ru: 'Номер для Telegram', tr: 'Telegram numarası' })}</strong>
              <small>{t({ fa: 'آلمان · کد دریافت شد', en: 'Germany · code received', ar: 'ألمانيا · وصل الرمز', ru: 'Германия · код получен', tr: 'Almanya · kod alındı' })}</small>
            </span>
            <span class="hs-amt">{money(0.6, '−')}</span>
          </li>
          <li>
            <span class="hs-ledger-ico accent-violet"><ServiceArt id="social" size={20} /></span>
            <span class="hs-ledger-txt">
              <strong>{t({ fa: '۱٬۰۰۰ دنبال‌کنندهٔ اینستاگرام', en: '1,000 Instagram followers', ar: '١٬٠٠٠ متابع إنستغرام', ru: '1 000 подписчиков Instagram', tr: '1.000 Instagram takipçisi' })}</strong>
              <small>{t({ fa: 'در حال اجرا · ۶۸٪', en: 'In progress · 68%', ar: 'قيد التنفيذ · ٦٨٪', ru: 'Выполняется · 68%', tr: 'Sürüyor · %68' })}</small>
            </span>
            <span class="hs-amt">{money(4.4, '−')}</span>
          </li>
        </ul>
      </div>

      {/* ---------- SMS code arriving ---------- */}
      <div class="hs-card hs-otp">
        <div class="hs-otp-head">
          <span class="hs-otp-app"><PlatformIcon id="telegram" size={14} /></span>
          <span class="hs-otp-title">
            <strong>{t({ fa: 'تلگرام', en: 'Telegram', ar: 'تيليجرام', ru: 'Telegram', tr: 'Telegram' })}</strong>
            <small><bdi dir="ltr">+49 151 ••• 2047</bdi></small>
          </span>
          <span class="hs-now">{t({ fa: 'همین حالا', en: 'now', ar: 'الآن', ru: 'сейчас', tr: 'şimdi' })}</span>
        </div>
        <div class="hs-otp-code" dir="ltr">
          {['4', '8', '2', '1', '3'].map((d, i) => (
            <span key={i} class="hs-digit" style={{ '--i': i } as Record<string, number>}>{d}</span>
          ))}
        </div>
        <div class="hs-otp-foot">
          <CheckIcon size={13} />
          <span>{t({ fa: 'کد در ۴ ثانیه رسید', en: 'Code arrived in 4s', ar: 'وصل الرمز خلال ٤ ثوانٍ', ru: 'Код пришёл за 4 с', tr: 'Kod 4 sn’de geldi' })}</span>
        </div>
      </div>

      {/* ---------- Digital account delivered ---------- */}
      <div class="hs-card hs-deliver">
        <span class="hs-deliver-ico accent-emerald"><ServiceArt id="digital_accounts" size={26} /></span>
        <span class="hs-deliver-txt">
          <strong>{t({ fa: 'چت‌جی‌پی‌تی پلاس', en: 'ChatGPT Plus', ar: 'تشات جي بي تي بلس', ru: 'ChatGPT Plus', tr: 'ChatGPT Plus' })}</strong>
          <small>{t({ fa: 'تحویل فوری', en: 'Delivered instantly', ar: 'تم التسليم فورًا', ru: 'Выдан мгновенно', tr: 'Anında teslim' })}</small>
          <code dir="ltr">••••  ••••  4821</code>
        </span>
        <span class="hs-tick"><CheckIcon size={12} /></span>
      </div>

      {/* ---------- Social growth ---------- */}
      <div class="hs-card hs-growth">
        <div class="hs-growth-head">
          <span class="hs-growth-ico"><PlatformIcon id="instagram" size={14} /></span>
          <small>{t({ fa: 'دنبال‌کننده', en: 'Followers', ar: 'المتابعون', ru: 'Подписчики', tr: 'Takipçi' })}</small>
        </div>
        <strong><bdi>{t({ fa: '+۲٫۴ هزار', en: '+2.4k', ar: '+٢٫٤ ألف', ru: '+2,4 тыс.', tr: '+2,4 B' })}</bdi></strong>
        <div class="hs-bars">
          {[28, 36, 32, 48, 44, 62, 58, 78, 100].map((h, i) => (
            <span key={i} style={{ '--h': `${h}%`, '--i': i } as Record<string, string | number>} />
          ))}
        </div>
      </div>

      {/* ---------- Guarantee chip ---------- */}
      <div class="hs-chip">
        <ShieldIcon size={14} />
        <span>{t({ fa: 'سفارش ناموفق = بازگشت خودکار پول', en: 'Failed order = automatic refund', ar: 'طلب فاشل = استرداد تلقائي', ru: 'Не выполнен — деньги вернутся', tr: 'Başarısız sipariş = otomatik iade' })}</span>
      </div>
    </div>
  );
}
