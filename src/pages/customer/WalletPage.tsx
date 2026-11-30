import type { ComponentChildren } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { tr, L, fmtNum, formatMoneyCents, formatMoneyUsd } from '../../i18n';
import { haptic, openExternalLink, openInvoice, setClosingConfirmation, subscribe, tgApp } from '../../telegram';
import { PaymentSheet, type DepositOrderData } from '../../components/PaymentSheet';
import type { LangCode } from '../../types';
import { GiftIcon, PlusIcon, ArrowUpRightIcon, CloseIcon, StarIcon, WalletIcon } from '../../components/Icons';
import { CopyButton, EmptyState, fmtDateTime, useCopy } from './commerceUi';

interface HesabSessionData {
  orderId: number;
  sessionId: string;
  checkoutUrl: string;
  amountCents: number;
  amountAfn: number;
  expiresAt?: string | null;
}

/** Human labels for ledger entry types (wallet & points). Unknown types fall back to the raw value. */
function txTypeLabel(type: string, lang: LangCode): string {
  switch (type) {
    case 'deposit':
      return L(lang, { fa: 'افزایش موجودی', en: 'Top-up', ar: 'شحن الرصيد', ru: 'Пополнение', tr: 'Bakiye yükleme' });
    case 'purchase':
      return L(lang, { fa: 'خرید', en: 'Purchase', ar: 'شراء', ru: 'Покупка', tr: 'Satın alma' });
    case 'refund':
      return L(lang, { fa: 'بازگشت وجه', en: 'Refund', ar: 'استرداد', ru: 'Возврат', tr: 'İade' });
    case 'admin_credit':
      return L(lang, { fa: 'واریز توسط پشتیبانی', en: 'Credit from support', ar: 'إضافة من الدعم', ru: 'Зачисление от поддержки', tr: 'Destek tarafından eklendi' });
    case 'admin_debit':
      return L(lang, { fa: 'کسر توسط پشتیبانی', en: 'Debit by support', ar: 'خصم من الدعم', ru: 'Списание поддержкой', tr: 'Destek tarafından düşüldü' });
    case 'referral_reward':
      return L(lang, { fa: 'پاداش دعوت', en: 'Referral reward', ar: 'مكافأة الإحالة', ru: 'Бонус за приглашение', tr: 'Davet ödülü' });
    case 'referral_welcome':
      return L(lang, { fa: 'هدیه خوش‌آمدگویی', en: 'Welcome bonus', ar: 'مكافأة الترحيب', ru: 'Приветственный бонус', tr: 'Hoş geldin bonusu' });
    case 'promo':
    case 'promo_code':
    case 'gift':
      return L(lang, { fa: 'کد هدیه', en: 'Gift code', ar: 'رمز هدية', ru: 'Подарочный код', tr: 'Hediye kodu' });
    default:
      return type;
  }
}

export function WalletPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();

  const [amountUsd, setAmountUsd] = useState(5);
  const [creating, setCreating] = useState(false);
  const [activeDeposit, setActiveDeposit] = useState<DepositOrderData | null>(null);
  const [hesabSession, setHesabSession] = useState<HesabSessionData | null>(null);
  const [hesabTxId, setHesabTxId] = useState('');
  const [verifyingHesab, setVerifyingHesab] = useState(false);

  const [promoCode, setPromoCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const [starsBusy, setStarsBusy] = useState(false);
  const paymentSectionRef = useRef<HTMLDivElement>(null);
  const topupRef = useRef<HTMLElement>(null);
  const inviteRef = useRef<HTMLElement>(null);
  const { copiedId, copy } = useCopy();

  const wallet = bootstrap?.wallet;
  const referral = bootstrap?.referral;
  const methods = bootstrap?.config?.methods || { hesabpay: false, binance: false, usdt_bep20: false, usdc_bep20: false, stars: false };
  const starsPerUsd = bootstrap?.config?.starsPerUsd || 50;
  // The bot's deep link (t.me/<bot>?start=ref_<id>) is what actually attributes referrals.
  const inviteLink = referral?.inviteLink || '';
  const previewStars = Math.max(1, Math.round(Math.max(0, Number(amountUsd) || 0) * starsPerUsd));
  const inTg = isTelegramMiniApp();

  // Ask before closing the Mini App while a payment order is open.
  useEffect(() => {
    const open = Boolean(activeDeposit || hesabSession);
    setClosingConfirmation(open);
    return () => setClosingConfirmation(false);
  }, [activeDeposit, hesabSession]);

  // Bring a newly opened payment panel into view (it renders below the top-up card).
  useEffect(() => {
    if (activeDeposit || hesabSession) {
      requestAnimationFrame(() => paymentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, [activeDeposit, hesabSession]);

  // Coming back from the external HesabPay checkout: refresh balance (the bot deep link credits it).
  useEffect(() => {
    if (!hesabSession) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshBootstrap();
    };
    document.addEventListener('visibilitychange', onVisible);
    const off = subscribe('activated', () => refreshBootstrap());
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      off();
    };
  }, [hesabSession, refreshBootstrap]);

  // Auto-verify HesabPay redirect return (?hesab=success&orderId=...&data=...)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const status = sp.get('hesab');
    if (!status) return;
    const orderIdParam = Number(sp.get('orderId') || 0);
    const rawData = sp.get('data');

    // Clean query string immediately so refresh doesn't replay
    window.history.replaceState({}, '', '/panel/wallet');

    if (status === 'failure') {
      showToast(L(lang, { fa: 'پرداخت حساب‌پی لغو یا ناموفق بود.', en: 'HesabPay payment was cancelled or failed.', ar: 'تم إلغاء دفعة حساب باي أو فشلت.', ru: 'Платёж HesabPay отменён или не прошёл.', tr: 'HesabPay ödemesi iptal edildi veya başarısız oldu.' }), 'warning');
      return;
    }

    if (status === 'success' && rawData) {
      try {
        const parsed = JSON.parse(rawData) as { transaction_id?: string; user_id?: string };
        const txId = String(parsed.transaction_id || '').trim();
        const refMatch = /^dep_(\d+)$/.exec(String(parsed.user_id || ''));
        const resolvedOrderId = orderIdParam || (refMatch ? Number(refMatch[1]) : 0);
        if (txId && resolvedOrderId) {
          setVerifyingHesab(true);
          api
            .post<{ creditedCents: number }>('/api/wallet/hesab-verify', { orderId: resolvedOrderId, transactionId: txId })
            .then(async (res) => {
              await refreshBootstrap();
              showToast(
                L(lang, { fa: `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`, en: `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`, ar: `تم تأكيد إيداع حساب باي (+$${(res.creditedCents / 100).toFixed(2)})`, ru: `Пополнение через HesabPay подтверждено (+$${(res.creditedCents / 100).toFixed(2)})`, tr: `HesabPay yatırımı onaylandı (+$${(res.creditedCents / 100).toFixed(2)})` }),
                'success'
              );
            })
            .catch((err) => showError(err))
            .finally(() => setVerifyingHesab(false));
        }
      } catch {
        showToast(L(lang, { fa: 'در حال بررسی پرداخت حساب‌پی…', en: 'Checking HesabPay payment…', ar: 'جارٍ التحقق من دفعة حساب باي…', ru: 'Проверяем платёж HesabPay…', tr: 'HesabPay ödemesi kontrol ediliyor…' }), 'info');
      }
    }
  }, [lang, refreshBootstrap, showError, showToast]);

  const createDeposit = async (method: 'binance' | 'usdt_bep20' | 'usdc_bep20') => {
    const cents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      showToast(L(lang, { fa: 'حداقل مبلغ شارژ ۱ دلار است', en: 'Minimum deposit is $1.00', ar: 'الحد الأدنى للإيداع هو 1.00 دولار', ru: 'Минимальная сумма пополнения — $1.00', tr: 'Minimum yatırım tutarı 1,00 $' }), 'warning');
      return;
    }
    setCreating(true);
    setHesabSession(null);
    try {
      const order = await api.post<DepositOrderData>('/api/wallet/deposit-order', { method, amountCents: cents });
      setActiveDeposit(order);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setCreating(false);
    }
  };

  const startHesabPay = async () => {
    const cents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      showToast(L(lang, { fa: 'حداقل مبلغ شارژ ۱ دلار است', en: 'Minimum deposit is $1.00', ar: 'الحد الأدنى للإيداع هو 1.00 دولار', ru: 'Минимальная сумма пополнения — $1.00', tr: 'Minimum yatırım tutarı 1,00 $' }), 'warning');
      return;
    }
    setCreating(true);
    setActiveDeposit(null);
    try {
      const session = await api.post<HesabSessionData>('/api/wallet/hesab-session', {
        amountCents: cents,
        origin: window.location.origin,
      });
      setHesabSession(session);
      setHesabTxId('');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setCreating(false);
    }
  };

  const openHesabCheckout = (url: string) => {
    if (inTg) openExternalLink(url);
    else window.location.href = url;
  };

  const startStars = async () => {
    const cents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(cents) || cents < 100 || cents > 50000) {
      showToast(
        L(lang, {
          fa: 'مبلغ شارژ با استارز باید بین ۱ تا ۵۰۰ دلار باشد.',
          en: 'Stars top-ups must be between $1 and $500.',
          ar: 'يجب أن يكون الشحن بالنجوم بين 1 و500 دولار.',
          ru: 'Пополнение звёздами: от $1 до $500.',
          tr: 'Stars ile yükleme 1 $ ile 500 $ arasında olmalı.',
        }),
        'warning'
      );
      return;
    }
    setStarsBusy(true);
    try {
      const res = await api.post<{ invoiceUrl: string; starAmount: number }>('/api/wallet/stars-invoice', { amountCents: cents });
      const status = await openInvoice(res.invoiceUrl);
      if (status === 'paid') {
        showToast(
          L(lang, {
            fa: 'پرداخت با استارز انجام شد. کیف پول شما شارژ می‌شود…',
            en: 'Stars payment received. Crediting your wallet…',
            ar: 'تم استلام الدفع بالنجوم. جارٍ شحن محفظتك…',
            ru: 'Оплата звёздами получена. Зачисляем на баланс…',
            tr: 'Stars ödemesi alındı. Cüzdanınıza ekleniyor…',
          }),
          'success'
        );
        // The credit is applied by the bot's successful_payment webhook; poll briefly for it.
        const before = wallet?.balanceCents ?? 0;
        for (let i = 0; i < 6; i++) {
          await new Promise((r) => setTimeout(r, 1500));
          const fresh = await refreshBootstrap();
          if ((fresh?.wallet?.balanceCents ?? 0) > before) break;
        }
      } else if (status === 'failed') {
        showToast(
          L(lang, { fa: 'پرداخت با استارز ناموفق بود.', en: 'Stars payment failed.', ar: 'فشل الدفع بالنجوم.', ru: 'Оплата звёздами не прошла.', tr: 'Stars ödemesi başarısız oldu.' }),
          'error'
        );
      }
    } catch (err: unknown) {
      showError(err);
    } finally {
      setStarsBusy(false);
    }
  };

  const verifyHesabManual = async (e: Event) => {
    e.preventDefault();
    if (!hesabSession || !hesabTxId.trim()) return;
    setVerifyingHesab(true);
    try {
      const res = await api.post<{ creditedCents: number }>('/api/wallet/hesab-verify', {
        orderId: hesabSession.orderId,
        transactionId: hesabTxId.trim(),
      });
      await refreshBootstrap();
      setHesabSession(null);
      setHesabTxId('');
      showToast(
        L(lang, { fa: `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`, en: `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`, ar: `تم تأكيد إيداع حساب باي (+$${(res.creditedCents / 100).toFixed(2)})`, ru: `Пополнение через HesabPay подтверждено (+$${(res.creditedCents / 100).toFixed(2)})`, tr: `HesabPay yatırımı onaylandı (+$${(res.creditedCents / 100).toFixed(2)})` }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setVerifyingHesab(false);
    }
  };

  const redeemPromo = async (e: Event) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setRedeeming(true);
    try {
      const res = await api.post<{ code: string; rewardType?: 'wallet' | 'points'; rewardValue?: number }>('/api/promos/redeem', {
        code: promoCode.trim(),
      });
      setPromoCode('');
      await refreshBootstrap();
      const reward =
        res.rewardType === 'wallet'
          ? `+${formatMoneyCents(res.rewardValue || 0, currency, afnPerUsd, lang)}`
          : res.rewardValue
            ? `+${fmtNum(res.rewardValue)} ${tr(lang, 'pts')}`
            : '';
      showToast(
        `${L(lang, { fa: `کد هدیه ${res.code} اعمال شد!`, en: `Gift code ${res.code} applied!`, ar: `تم تطبيق رمز الهدية ${res.code}!`, ru: `Подарочный код ${res.code} активирован!`, tr: `${res.code} hediye kodu uygulandı!` })} ${reward}`.trim(),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setRedeeming(false);
    }
  };

  const copyInvite = async () => {
    if (!inviteLink) return;
    const ok = await copy(inviteLink, 'invite');
    if (!ok) showToast(inviteLink, 'info');
  };

  const shareInvite = () => {
    if (!inviteLink) return;
    const text = L(lang, {
      fa: 'با این لینک در یک‌تپ عضو شو و امتیاز هدیه بگیر:',
      en: 'Join YekTap with my link and get bonus points:',
      ar: 'انضم إلى YekTap عبر رابطي واحصل على نقاط مجانية:',
      ru: 'Присоединяйтесь к YekTap по моей ссылке и получите бонусные баллы:',
      tr: 'Bağlantımla YekTap’e katıl ve bonus puan kazan:',
    });
    const url = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(text)}`;
    const tg = tgApp();
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener');
  };

  const pts = tr(lang, 'pts');
  const notConfigured = L(lang, { fa: 'غیرفعال', en: 'Unavailable', ar: 'غير متاح', ru: 'Недоступно', tr: 'Kullanılamıyor' });
  const amountNum = Number(amountUsd) || 0;
  const amountTooLow = amountNum < 1;
  const afnPreview = formatMoneyUsd(amountNum, 'AFN', afnPerUsd, lang);
  const afnUnit = L(lang, { fa: 'افغانی', en: 'AFN', ar: 'أفغاني', ru: 'AFN', tr: 'AFN' });
  const walletTx = bootstrap?.transactions || [];
  const pointTx = referral?.pointTransactions || [];
  const scrollTo = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  type MethodCard = {
    key: string;
    show: boolean;
    enabled: boolean;
    disabled: boolean;
    onClick: () => void;
    icon: ComponentChildren;
    accent: string;
    title: string;
    sub: string;
    meta?: string;
  };
  const methodCards: MethodCard[] = [
    {
      key: 'hesabpay',
      show: true,
      enabled: Boolean(methods.hesabpay),
      disabled: creating || !methods.hesabpay,
      onClick: startHesabPay,
      icon: <WalletIcon size={19} />,
      accent: 'is-emerald',
      title: L(lang, { fa: 'حساب‌پی', en: 'HesabPay', ar: 'حساب باي', ru: 'HesabPay', tr: 'HesabPay' }),
      sub: L(lang, { fa: 'کیف پول حساب‌پی، اف‌پی و کارت بانکی', en: 'HesabPay wallet, AfPay & bank cards', ar: 'محفظة حساب باي وأفباي والبطاقات البنكية', ru: 'Кошелёк HesabPay, AfPay и банковские карты', tr: 'HesabPay cüzdanı, AfPay ve banka kartları' }),
      meta: afnPreview,
    },
    {
      key: 'stars',
      show: inTg && methods.stars !== false,
      enabled: true,
      disabled: creating || starsBusy,
      onClick: startStars,
      icon: <StarIcon size={18} />,
      accent: 'is-amber',
      title: L(lang, { fa: 'استارز تلگرام', en: 'Telegram Stars', ar: 'نجوم تيليجرام', ru: 'Telegram Stars', tr: 'Telegram Yıldızları' }),
      sub: L(lang, { fa: 'پرداخت سریع داخل تلگرام · ۱ تا ۵۰۰ دلار', en: 'Pay right inside Telegram · $1–$500', ar: 'ادفع داخل تيليجرام مباشرة · من 1 إلى 500 دولار', ru: 'Оплата прямо в Telegram · $1–$500', tr: 'Doğrudan Telegram içinde öde · 1–500 $' }),
      meta: `⭐ ${fmtNum(previewStars)}`,
    },
    {
      key: 'binance',
      show: true,
      enabled: Boolean(methods.binance),
      disabled: creating || !methods.binance,
      onClick: () => createDeposit('binance'),
      icon: <span class="cm-method-glyph">B</span>,
      accent: 'is-amber',
      title: L(lang, { fa: 'بایننس‌پی', en: 'Binance Pay', ar: 'باينانس باي', ru: 'Binance Pay', tr: 'Binance Pay' }),
      sub: L(lang, { fa: 'پرداخت از حساب بایننس شما', en: 'Pay from your Binance account', ar: 'ادفع من حسابك في باينانس', ru: 'Оплата с вашего аккаунта Binance', tr: 'Binance hesabından öde' }),
    },
    {
      key: 'usdt_bep20',
      show: true,
      enabled: Boolean(methods.usdt_bep20),
      disabled: creating || !methods.usdt_bep20,
      onClick: () => createDeposit('usdt_bep20'),
      icon: <span class="cm-method-glyph">₮</span>,
      accent: 'is-emerald',
      title: L(lang, { fa: 'تتر · BEP20', en: 'USDT · BEP20', ar: 'تيثر · BEP20', ru: 'USDT · BEP20', tr: 'USDT · BEP20' }),
      sub: L(lang, { fa: 'انتقال در شبکه BNB Smart Chain', en: 'Transfer on BNB Smart Chain', ar: 'تحويل عبر شبكة BNB Smart Chain', ru: 'Перевод в сети BNB Smart Chain', tr: 'BNB Smart Chain ağında transfer' }),
    },
    {
      key: 'usdc_bep20',
      show: true,
      enabled: Boolean(methods.usdc_bep20),
      disabled: creating || !methods.usdc_bep20,
      onClick: () => createDeposit('usdc_bep20'),
      icon: <span class="cm-method-glyph">$</span>,
      accent: 'is-sky',
      title: L(lang, { fa: 'یواس‌دی‌سی · BEP20', en: 'USDC · BEP20', ar: 'يو إس دي سي · BEP20', ru: 'USDC · BEP20', tr: 'USDC · BEP20' }),
      sub: L(lang, { fa: 'انتقال در شبکه BNB Smart Chain', en: 'Transfer on BNB Smart Chain', ar: 'تحويل عبر شبكة BNB Smart Chain', ru: 'Перевод в сети BNB Smart Chain', tr: 'BNB Smart Chain ağında transfer' }),
    },
  ];

  return (
    <div class="wallet-page">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_wallet')}</h1>
          <p>
            {L(lang, {
              fa: 'افزایش موجودی، اعمال کد هدیه و کسب امتیاز با دعوت از دوستان',
              en: 'Top up, redeem gift codes and earn points by inviting friends',
              ar: 'اشحن رصيدك، واستخدم رموز الهدايا، واكسب نقاطًا بدعوة أصدقائك',
              ru: 'Пополняйте баланс, активируйте коды и получайте баллы за друзей',
              tr: 'Bakiye yükle, hediye kodu kullan, arkadaşlarını davet ederek puan kazan',
            })}
          </p>
        </div>
      </div>

      <div class="cm-hero-grid">
        <section class="balance-hero cm-hero-card" aria-labelledby="wallet-balance-label">
          <div id="wallet-balance-label" class="cm-hero-label">
            <WalletIcon size={15} />
            <span>{L(lang, { fa: 'موجودی کیف پول', en: 'Wallet balance', ar: 'رصيد المحفظة', ru: 'Баланс', tr: 'Cüzdan bakiyesi' })}</span>
          </div>
          <div class="cm-hero-value cm-num" dir="auto">
            {formatMoneyCents(wallet?.balanceCents ?? 0, currency, afnPerUsd, lang)}
          </div>
          <div class="cm-hero-sub cm-num" dir={lang === 'fa' || lang === 'ar' ? 'rtl' : 'ltr'}>
            {L(lang, {
              fa: `${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} دلار · هر دلار = ${fmtNum(afnPerUsd)} افغانی`,
              en: `$${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} USD · 1 USD = ${fmtNum(afnPerUsd)} AFN`,
              ar: `${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} دولار · الدولار = ${fmtNum(afnPerUsd)} أفغاني`,
              ru: `$${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} · 1 USD = ${fmtNum(afnPerUsd)} AFN`,
              tr: `$${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} · 1 USD = ${fmtNum(afnPerUsd)} AFN`,
            })}
          </div>
          <button type="button" class="btn cm-hero-btn" onClick={() => scrollTo(topupRef.current)}>
            <PlusIcon size={15} />
            <span>{tr(lang, 'topup_balance')}</span>
          </button>
        </section>

        <section class="card cm-hero-card is-points" aria-labelledby="wallet-points-label">
          <div id="wallet-points-label" class="cm-hero-label">
            <GiftIcon size={15} />
            <span>{L(lang, { fa: 'امتیاز دعوت', en: 'Referral points', ar: 'نقاط الإحالة', ru: 'Реферальные баллы', tr: 'Davet puanları' })}</span>
          </div>
          <div class="cm-hero-value cm-num" dir="auto">
            {fmtNum(wallet?.pointsBalance ?? 0)} {pts}
          </div>
          <div class="cm-hero-sub">
            <bdi class="cm-num" dir="ltr">
              {fmtNum(referral?.pointsPerUsd ?? 100)} {pts} = $1.00
            </bdi>{' '}
            ·{' '}
            {L(lang, { fa: 'قابل خرج برای همه خدمات', en: 'spend on any service', ar: 'تُستخدم لأي خدمة', ru: 'на любые услуги', tr: 'tüm hizmetlerde geçerli' })}
          </div>
          <button type="button" class="btn btn-soft cm-hero-btn" onClick={() => scrollTo(inviteRef.current)}>
            <ArrowUpRightIcon size={15} />
            <span>{L(lang, { fa: 'دعوت از دوستان', en: 'Invite friends', ar: 'ادعُ أصدقاءك', ru: 'Пригласить друзей', tr: 'Arkadaşlarını davet et' })}</span>
          </button>
        </section>
      </div>

      <div class="two-col cm-wallet-grid">
        <section class="card cm-scroll-target" ref={topupRef} aria-labelledby="wallet-topup-title">
          <h2 id="wallet-topup-title" class="cm-card-title">{tr(lang, 'topup_balance')}</h2>

          <div class="field cm-field">
            <label for="wallet-amount">{L(lang, { fa: 'مبلغ (دلار)', en: 'Amount (USD)', ar: 'المبلغ (بالدولار)', ru: 'Сумма (USD)', tr: 'Tutar (USD)' })}</label>
            <div class="cm-presets" role="group" aria-label={L(lang, { fa: 'مبلغ‌های پیشنهادی', en: 'Quick amounts', ar: 'مبالغ سريعة', ru: 'Быстрый выбор', tr: 'Hızlı tutarlar' })}>
              {[2, 5, 10, 25, 50].map((v) => (
                <button
                  key={v}
                  type="button"
                  class={`chip-btn cm-num ${amountUsd === v ? 'active' : ''}`}
                  aria-pressed={amountUsd === v}
                  dir="ltr"
                  onClick={() => {
                    haptic('selection');
                    setAmountUsd(v);
                  }}
                >
                  ${v}
                </button>
              ))}
            </div>
            <div class="cm-amount-input" dir="ltr">
              <span class="cm-amount-prefix" aria-hidden="true">$</span>
              <input
                id="wallet-amount"
                class={`input cm-num ${amountTooLow ? 'is-invalid' : ''}`}
                type="number"
                dir="ltr"
                inputMode="decimal"
                min={1}
                step="0.5"
                value={amountUsd}
                aria-invalid={amountTooLow}
                aria-describedby="wallet-amount-msg"
                onInput={(e) => setAmountUsd(Number((e.target as HTMLInputElement).value) || 0)}
              />
            </div>
            <div id="wallet-amount-msg" class={`cm-field-msg ${amountTooLow ? 'is-error' : ''}`}>
              {amountTooLow ? (
                L(lang, { fa: 'حداقل مبلغ ۱ دلار است.', en: 'The minimum is $1.00.', ar: 'الحد الأدنى 1.00 دولار.', ru: 'Минимум — $1.00.', tr: 'En az 1,00 $ olmalı.' })
              ) : (
                <>
                  ≈ <bdi class="cm-num" dir="auto">{afnPreview}</bdi>
                </>
              )}
            </div>
          </div>

          <div class="cm-method-head">{L(lang, { fa: 'روش پرداخت را انتخاب کنید', en: 'Choose a payment method', ar: 'اختر طريقة الدفع', ru: 'Выберите способ оплаты', tr: 'Ödeme yöntemini seç' })}</div>
          <div class="cm-methods" aria-busy={creating || starsBusy}>
            {methodCards
              .filter((m) => m.show)
              .map((m) => (
                <button
                  key={m.key}
                  type="button"
                  class={`cm-method ${m.enabled ? '' : 'is-off'}`}
                  disabled={m.disabled}
                  onClick={() => {
                    haptic('light');
                    m.onClick();
                  }}
                >
                  <span class={`cm-method-icon ${m.accent}`} aria-hidden="true">
                    {m.icon}
                  </span>
                  <span class="cm-method-text">
                    <span class="cm-method-title" dir="auto">{m.title}</span>
                    <span class="cm-method-sub">{m.sub}</span>
                  </span>
                  {m.enabled ? (
                    m.meta ? (
                      <span class="cm-method-meta cm-num" dir="auto">
                        {m.meta}
                      </span>
                    ) : (
                      <span class="cm-method-chevron icon-dir" aria-hidden="true">
                        ›
                      </span>
                    )
                  ) : (
                    <span class="badge badge-muted">{notConfigured}</span>
                  )}
                </button>
              ))}
          </div>
        </section>

        <div class="cm-side-stack">
          <section class="card" aria-labelledby="wallet-promo-title">
            <h2 id="wallet-promo-title" class="cm-card-title has-icon">
              <GiftIcon size={18} />
              <span>{L(lang, { fa: 'کد هدیه دارید؟', en: 'Have a gift code?', ar: 'لديك رمز هدية؟', ru: 'Есть подарочный код?', tr: 'Hediye kodun mu var?' })}</span>
            </h2>
            <form class="cm-inline-form" onSubmit={redeemPromo}>
              <input
                class="input cm-code-input"
                dir="ltr"
                autoCapitalize="characters"
                autoComplete="off"
                spellcheck={false}
                aria-label={tr(lang, 'redeem_now')}
                placeholder={tr(lang, 'promo_placeholder')}
                value={promoCode}
                onInput={(e) => setPromoCode((e.target as HTMLInputElement).value.toUpperCase())}
              />
              <button type="submit" class="btn btn-navy" disabled={redeeming || !promoCode.trim()}>
                {redeeming
                  ? L(lang, { fa: 'در حال اعمال…', en: 'Applying…', ar: 'جارٍ التطبيق…', ru: 'Применяем…', tr: 'Uygulanıyor…' })
                  : L(lang, { fa: 'اعمال', en: 'Apply', ar: 'تطبيق', ru: 'Применить', tr: 'Uygula' })}
              </button>
            </form>
          </section>

          <section class="card cm-scroll-target" ref={inviteRef} aria-labelledby="wallet-invite-title">
            <h2 id="wallet-invite-title" class="cm-card-title">
              {L(lang, { fa: 'دوستانت را دعوت کن، امتیاز بگیر', en: 'Invite friends, earn points', ar: 'ادعُ أصدقاءك واكسب النقاط', ru: 'Приглашайте друзей — получайте баллы', tr: 'Arkadaşlarını davet et, puan kazan' })}
            </h2>
            <p class="cm-hint">
              {L(lang, {
                fa: `برای هر دوست ${fmtNum(referral?.rewardPoints ?? 50)} امتیاز بگیر؛ دوستت هم ${fmtNum(referral?.welcomePoints ?? 25)} امتیاز هدیه می‌گیرد.`,
                en: `Get ${fmtNum(referral?.rewardPoints ?? 50)} pts for every friend who joins — they get ${fmtNum(referral?.welcomePoints ?? 25)} welcome pts too.`,
                ar: `احصل على ${fmtNum(referral?.rewardPoints ?? 50)} نقطة عن كل صديق ينضم، ويحصل هو على ${fmtNum(referral?.welcomePoints ?? 25)} نقطة ترحيبية.`,
                ru: `${fmtNum(referral?.rewardPoints ?? 50)} баллов за каждого друга, а он получит ${fmtNum(referral?.welcomePoints ?? 25)} приветственных баллов.`,
                tr: `Katılan her arkadaşın için ${fmtNum(referral?.rewardPoints ?? 50)} puan kazan; arkadaşın da ${fmtNum(referral?.welcomePoints ?? 25)} hoş geldin puanı alır.`,
              })}
            </p>
            <div class="cm-invite-row">
              <input
                class="input cm-ltr-input"
                dir="ltr"
                readOnly
                aria-label={L(lang, { fa: 'لینک دعوت شما', en: 'Your invite link', ar: 'رابط دعوتك', ru: 'Ваша ссылка-приглашение', tr: 'Davet bağlantın' })}
                value={inviteLink}
                onFocus={(e) => (e.target as HTMLInputElement).select()}
              />
              <CopyButton
                lang={lang}
                iconOnly
                copied={copiedId === 'invite'}
                ariaLabel={L(lang, { fa: 'کپی لینک دعوت', en: 'Copy invite link', ar: 'نسخ رابط الدعوة', ru: 'Копировать ссылку', tr: 'Davet bağlantısını kopyala' })}
                onCopy={copyInvite}
              />
              {inTg && (
                <button
                  type="button"
                  class="btn btn-navy cm-square-btn"
                  disabled={!inviteLink}
                  aria-label={L(lang, { fa: 'اشتراک‌گذاری در تلگرام', en: 'Share on Telegram', ar: 'مشاركة في تيليجرام', ru: 'Поделиться в Telegram', tr: 'Telegram’da paylaş' })}
                  onClick={shareInvite}
                >
                  <ArrowUpRightIcon size={16} />
                </button>
              )}
            </div>
            <dl class="cm-stats is-compact">
              <div class="cm-stat">
                <dt>{L(lang, { fa: 'دعوت‌ها', en: 'Friends joined', ar: 'الأصدقاء المنضمون', ru: 'Приглашено', tr: 'Katılan arkadaş' })}</dt>
                <dd class="cm-num" dir="ltr">{fmtNum(referral?.referralCount ?? 0)}</dd>
              </div>
              <div class="cm-stat">
                <dt>{L(lang, { fa: 'امتیاز کسب‌شده', en: 'Points earned', ar: 'النقاط المكتسبة', ru: 'Заработано баллов', tr: 'Kazanılan puan' })}</dt>
                <dd class="cm-num" dir="ltr">{fmtNum(referral?.totalEarnedFromReferrals ?? 0)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <div ref={paymentSectionRef} class="cm-scroll-target" />

      {hesabSession && (
        <section class="card cm-hesab" aria-labelledby="hesab-title">
          <div class="cm-hesab-head">
            <div>
              <h2 id="hesab-title" class="cm-card-title is-flush">
                {L(lang, { fa: 'پرداخت با حساب‌پی', en: 'HesabPay checkout', ar: 'الدفع عبر حساب باي', ru: 'Оплата через HesabPay', tr: 'HesabPay ile ödeme' })}{' '}
                <bdi class="cm-num cm-muted" dir="ltr">#{hesabSession.orderId}</bdi>
              </h2>
              <p class="cm-hint is-flush">
                {L(lang, { fa: 'با کیف پول حساب‌پی، اف‌پی یا کارت بانکی پرداخت کنید · اعتبار ۱۵ دقیقه', en: 'Pay with HesabPay wallet, AfPay or a bank card · valid for 15 minutes', ar: 'ادفع بمحفظة حساب باي أو أفباي أو بطاقة بنكية · صالح لمدة 15 دقيقة', ru: 'Оплатите кошельком HesabPay, AfPay или картой · действует 15 минут', tr: 'HesabPay cüzdanı, AfPay veya banka kartıyla öde · 15 dakika geçerli' })}
              </p>
            </div>
            <button type="button" class="icon-btn" aria-label={L(lang, { fa: 'بستن', en: 'Close', ar: 'إغلاق', ru: 'Закрыть', tr: 'Kapat' })} onClick={() => setHesabSession(null)}>
              <CloseIcon size={15} />
            </button>
          </div>

          <div class="cm-due">
            <div>
              <div class="cm-total-label">{L(lang, { fa: 'مبلغ قابل پرداخت', en: 'Amount due', ar: 'المبلغ المستحق', ru: 'К оплате', tr: 'Ödenecek tutar' })}</div>
              <div class="cm-due-value cm-num" dir="auto">
                {fmtNum(hesabSession.amountAfn)} {afnUnit}
              </div>
              <div class="cm-total-sub cm-num" dir="ltr">
                = ${(hesabSession.amountCents / 100).toFixed(2)} USD
              </div>
            </div>
            <button type="button" class="btn btn-navy cm-due-btn" onClick={() => openHesabCheckout(hesabSession.checkoutUrl)}>
              <span>{L(lang, { fa: 'رفتن به درگاه حساب‌پی', en: 'Continue to HesabPay', ar: 'المتابعة إلى حساب باي', ru: 'Перейти к оплате', tr: 'HesabPay’e devam et' })}</span>
              <ArrowUpRightIcon size={15} />
            </button>
          </div>

          <form class="cm-inline-form is-wrap" onSubmit={verifyHesabManual}>
            <label class="cm-field-label" for="hesab-tx">
              {L(lang, { fa: 'پرداخت کردید ولی موجودی شارژ نشد؟ شناسه تراکنش را وارد کنید', en: 'Paid but balance not updated? Enter the transaction ID', ar: 'دفعت ولم يُحدَّث رصيدك؟ أدخل رقم المعاملة', ru: 'Оплатили, а баланс не пополнился? Введите ID транзакции', tr: 'Ödedin ama bakiye güncellenmedi mi? İşlem kimliğini gir' })}
            </label>
            <input
              id="hesab-tx"
              class="input cm-ltr-input cm-num"
              dir="ltr"
              autoComplete="off"
              spellcheck={false}
              placeholder={L(lang, { fa: 'شناسه تراکنش حساب‌پی', en: 'HesabPay transaction ID', ar: 'رقم معاملة حساب باي', ru: 'ID транзакции HesabPay', tr: 'HesabPay işlem kimliği' })}
              value={hesabTxId}
              onInput={(e) => setHesabTxId((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="btn btn-primary" disabled={verifyingHesab || !hesabTxId.trim()}>
              {verifyingHesab
                ? L(lang, { fa: 'در حال بررسی…', en: 'Verifying…', ar: 'جارٍ التحقق…', ru: 'Проверяем…', tr: 'Doğrulanıyor…' })
                : L(lang, { fa: 'تایید پرداخت', en: 'Verify payment', ar: 'تأكيد الدفع', ru: 'Проверить платёж', tr: 'Ödemeyi doğrula' })}
            </button>
          </form>
        </section>
      )}

      <PaymentSheet key={activeDeposit?.orderId ?? 'none'} order={activeDeposit} onClose={() => setActiveDeposit(null)} />

      <div class="two-col cm-ledgers">
        <section class="card" aria-labelledby="ledger-wallet-title">
          <h3 id="ledger-wallet-title" class="cm-card-title is-sm">
            {L(lang, { fa: 'تراکنش‌های کیف پول', en: 'Wallet activity', ar: 'حركات المحفظة', ru: 'Операции по балансу', tr: 'Cüzdan hareketleri' })}
          </h3>
          {walletTx.length === 0 ? (
            <EmptyState
              compact
              icon={<WalletIcon size={20} />}
              title={L(lang, { fa: 'هنوز تراکنشی ندارید', en: 'No transactions yet', ar: 'لا توجد معاملات بعد', ru: 'Операций пока нет', tr: 'Henüz işlem yok' })}
              body={L(lang, { fa: 'پس از اولین شارژ، تراکنش‌ها اینجا نمایش داده می‌شوند.', en: 'Your top-ups and purchases will show up here.', ar: 'ستظهر عمليات الشحن والمشتريات هنا.', ru: 'Здесь появятся пополнения и покупки.', tr: 'Yüklemelerin ve satın alımların burada görünür.' })}
              action={{ label: tr(lang, 'topup_balance'), onClick: () => scrollTo(topupRef.current) }}
            />
          ) : (
            <ul class="cm-ledger">
              {walletTx.slice(0, 10).map((tx) => {
                const plus = tx.amountCents >= 0;
                const type = txTypeLabel(tx.type, lang);
                return (
                  <li key={tx.id} class="cm-ledger-row">
                    <span class={`cm-ledger-dot ${plus ? 'is-in' : 'is-out'}`} aria-hidden="true">
                      {plus ? '+' : '−'}
                    </span>
                    <div class="cm-ledger-text">
                      <div class="cm-ledger-title" dir="auto">{tx.note || type}</div>
                      <div class="cm-ledger-sub">
                        {tx.note ? <span>{type}</span> : null}
                        {tx.createdAt ? <span class="cm-num">{fmtDateTime(tx.createdAt, lang)}</span> : null}
                      </div>
                    </div>
                    <strong class={`cm-ledger-amount cm-num ${plus ? 'is-in' : 'is-out'}`} dir="auto">
                      {plus ? '+' : ''}
                      {formatMoneyCents(tx.amountCents, currency, afnPerUsd, lang)}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section class="card" aria-labelledby="ledger-points-title">
          <h3 id="ledger-points-title" class="cm-card-title is-sm">
            {L(lang, { fa: 'تاریخچه امتیازها', en: 'Points activity', ar: 'سجل النقاط', ru: 'История баллов', tr: 'Puan hareketleri' })}
          </h3>
          {pointTx.length === 0 ? (
            <EmptyState
              compact
              icon={<GiftIcon size={20} />}
              title={L(lang, { fa: 'هنوز امتیازی نگرفته‌اید', en: 'No points yet', ar: 'لا توجد نقاط بعد', ru: 'Баллов пока нет', tr: 'Henüz puan yok' })}
              body={L(lang, { fa: 'دوستانت را دعوت کن تا اولین امتیازت را بگیری.', en: 'Invite a friend to earn your first points.', ar: 'ادعُ صديقًا لتحصل على أولى نقاطك.', ru: 'Пригласите друга, чтобы получить первые баллы.', tr: 'İlk puanlarını kazanmak için bir arkadaşını davet et.' })}
              action={{ label: L(lang, { fa: 'دعوت از دوستان', en: 'Invite friends', ar: 'ادعُ أصدقاءك', ru: 'Пригласить друзей', tr: 'Arkadaşlarını davet et' }), onClick: () => scrollTo(inviteRef.current) }}
            />
          ) : (
            <ul class="cm-ledger">
              {pointTx.slice(0, 10).map((tx) => {
                const plus = tx.amountPoints >= 0;
                const type = txTypeLabel(tx.type, lang);
                return (
                  <li key={tx.id} class="cm-ledger-row">
                    <span class={`cm-ledger-dot ${plus ? 'is-in' : 'is-out'}`} aria-hidden="true">
                      {plus ? '+' : '−'}
                    </span>
                    <div class="cm-ledger-text">
                      <div class="cm-ledger-title" dir="auto">{tx.note || type}</div>
                      <div class="cm-ledger-sub">
                        {tx.note ? <span>{type}</span> : null}
                        {tx.createdAt ? <span class="cm-num">{fmtDateTime(tx.createdAt, lang)}</span> : null}
                      </div>
                    </div>
                    <strong class={`cm-ledger-amount cm-num ${plus ? 'is-in' : 'is-out'}`} dir="auto">
                      {plus ? '+' : ''}
                      {fmtNum(tx.amountPoints)} {pts}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
