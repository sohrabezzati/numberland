import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { tr, L, fmtNum, formatMoneyCents } from '../../i18n';
import { openExternalLink, openInvoice, setClosingConfirmation, subscribe, tgApp } from '../../telegram';
import { PaymentSheet, type DepositOrderData } from '../../components/PaymentSheet';
import { CopyIcon, GiftIcon, PlusIcon, ArrowUpRightIcon, CloseIcon } from '../../components/Icons';

interface HesabSessionData {
  orderId: number;
  sessionId: string;
  checkoutUrl: string;
  amountCents: number;
  amountAfn: number;
  expiresAt?: string | null;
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

  const wallet = bootstrap?.wallet;
  const referral = bootstrap?.referral;
  const methods = bootstrap?.config?.methods || { hesabpay: false, binance: false, usdt_bep20: false, usdc_bep20: false, stars: false };
  const starsPerUsd = bootstrap?.config?.starsPerUsd || 50;
  // The bot's deep link (t.me/<bot>?start=ref_<id>) is what actually attributes referrals.
  const inviteLink = referral?.inviteLink || '';
  const previewAfn = Math.round(Math.max(0, Number(amountUsd) || 0) * afnPerUsd);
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
      showToast(L(lang, { fa: 'پرداخت حساب‌پی لغو یا ناموفق بود.', en: 'HesabPay payment was cancelled or failed.', ar: 'تم إلغاء دفعة HesabPay أو فشلت.', ru: 'Платёж HesabPay отменён или не прошёл.', tr: 'HesabPay ödemesi iptal edildi veya başarısız oldu.' }), 'warning');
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
                L(lang, { fa: `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`, en: `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`, ar: `تم تأكيد إيداع HesabPay (+$${(res.creditedCents / 100).toFixed(2)})`, ru: `Пополнение через HesabPay подтверждено (+$${(res.creditedCents / 100).toFixed(2)})`, tr: `HesabPay yatırımı onaylandı (+$${(res.creditedCents / 100).toFixed(2)})` }),
                'success'
              );
            })
            .catch((err) => showError(err))
            .finally(() => setVerifyingHesab(false));
        }
      } catch {
        showToast(L(lang, { fa: 'در حال بررسی پرداخت حساب‌پی…', en: 'Checking HesabPay payment…', ar: 'جارٍ التحقق من دفعة HesabPay…', ru: 'Проверяем платёж HesabPay…', tr: 'HesabPay ödemesi kontrol ediliyor…' }), 'info');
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
        L(lang, { fa: `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`, en: `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`, ar: `تم تأكيد إيداع HesabPay (+$${(res.creditedCents / 100).toFixed(2)})`, ru: `Пополнение через HesabPay подтверждено (+$${(res.creditedCents / 100).toFixed(2)})`, tr: `HesabPay yatırımı onaylandı (+$${(res.creditedCents / 100).toFixed(2)})` }),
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
    try {
      await navigator.clipboard.writeText(inviteLink);
      showToast(L(lang, { fa: 'لینک دعوت کپی شد', en: 'Invite link copied', ar: 'تم نسخ رابط الدعوة', ru: 'Ссылка-приглашение скопирована', tr: 'Davet bağlantısı kopyalandı' }), 'success');
    } catch {
      showToast(inviteLink, 'info');
    }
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

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_wallet')}</h1>
          <p>{L(lang, { fa: 'شارژ آنی کیف پول با حساب‌پی و کریپتو، اعمال کد هدیه و کسب امتیاز رایگان', en: 'Top up with HesabPay or Crypto, redeem gift codes, and earn free Referral Points', ar: 'اشحن عبر HesabPay أو العملات الرقمية، واستخدم رموز الهدايا، واكسب نقاط إحالة مجانية', ru: 'Пополняйте через HesabPay или криптовалюту, активируйте подарочные коды и получайте бесплатные реферальные баллы', tr: 'HesabPay veya kripto ile bakiye yükleyin, hediye kodlarını kullanın ve ücretsiz referans puanı kazanın' })}</p>
        </div>
      </div>

      <div class="balance-hero">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '12.5px', opacity: 0.78, fontWeight: 600 }}>{L(lang, { fa: 'موجودی کیف پول', en: 'Wallet Balance', ar: 'رصيد المحفظة', ru: 'Баланс кошелька', tr: 'Cüzdan Bakiyesi' })}</div>
            <div style={{ fontSize: '30px', fontWeight: 900, marginTop: '4px' }}>
              {formatMoneyCents(wallet?.balanceCents ?? 0, currency, afnPerUsd, lang)}
            </div>
            <div style={{ fontSize: '12.5px', opacity: 0.78, marginTop: '4px' }} dir="ltr">
              ${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} USD · 1 USD = {afnPerUsd} AFG
            </div>
          </div>

          <div style={{ padding: '14px 18px', borderRadius: '14px', background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)' }}>
            <div style={{ fontSize: '12px', opacity: 0.8 }}>{L(lang, { fa: 'امتیاز دعوت', en: 'Referral Points', ar: 'نقاط الإحالة', ru: 'Реферальные баллы', tr: 'Referans Puanları' })}</div>
            <div style={{ fontSize: '22px', fontWeight: 900, marginTop: '2px' }}>
              {(wallet?.pointsBalance ?? 0).toLocaleString()} {tr(lang, 'pts')}
            </div>
            <div style={{ fontSize: '11.5px', opacity: 0.75 }}>
              {referral?.pointsPerUsd ?? 100} {tr(lang, 'pts')} = $1.00
            </div>
          </div>
        </div>
      </div>

      <div class="two-col" style={{ marginBottom: '16px' }}>
        <section class="card">
          <h2 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 800 }}>
            {tr(lang, 'topup_balance')}
          </h2>

          <div class="chip-strip">
            {[2, 5, 10, 25, 50].map((v) => (
              <button key={v} type="button" class={`chip-btn ${amountUsd === v ? 'active' : ''}`} onClick={() => setAmountUsd(v)}>
                ${v}
              </button>
            ))}
          </div>

          <div class="field">
            <label>
              {L(lang, { fa: `مبلغ دلخواه (دلار USD ≈ ${previewAfn.toLocaleString()} افغانی)`, en: `Custom Amount (USD ≈ ${previewAfn.toLocaleString()} AFG)`, ar: `مبلغ مخصص (USD ≈ ${previewAfn.toLocaleString()} AFG)`, ru: `Своя сумма (USD ≈ ${previewAfn.toLocaleString()} AFG)`, tr: `Özel Tutar (USD ≈ ${previewAfn.toLocaleString()} AFG)` })}
            </label>
            <input
              class="input"
              type="number"
              dir="ltr"
              min={1}
              step="0.5"
              value={amountUsd}
              onInput={(e) => setAmountUsd(Number((e.target as HTMLInputElement).value) || 0)}
            />
          </div>

          <div class="list-stack" style={{ gap: '8px' }}>
            <button
              type="button"
              class="btn btn-emerald"
              style={{ height: '44px' }}
              disabled={creating || !methods.hesabpay}
              onClick={startHesabPay}
            >
              <PlusIcon size={15} />
              <span>
                {L(lang, { fa: `حساب‌پی · اف‌پی و کارت بانکی (${previewAfn.toLocaleString()} افغانی)`, en: `HesabPay · AfPay & Cards (${previewAfn.toLocaleString()} AFN)`, ar: `HesabPay · AfPay والبطاقات (${previewAfn.toLocaleString()} AFN)`, ru: `HesabPay · AfPay и карты (${previewAfn.toLocaleString()} AFN)`, tr: `HesabPay · AfPay ve Kartlar (${previewAfn.toLocaleString()} AFN)` })}
                {methods.hesabpay ? '' : ` (${L(lang, { fa: 'تنظیم نشده', en: 'Not configured', ar: 'غير مُعد', ru: 'Не настроено', tr: 'Yapılandırılmadı' })})`}
              </span>
            </button>

            {inTg && methods.stars !== false && (
              <button type="button" class="btn btn-primary" style={{ height: '44px' }} disabled={creating || starsBusy} onClick={startStars}>
                <PlusIcon size={15} />
                <span dir="auto">
                  {L(lang, { fa: 'تلگرام استارز', en: 'Telegram Stars', ar: 'نجوم تيليجرام', ru: 'Telegram Stars', tr: 'Telegram Stars' })} · ⭐ {fmtNum(previewStars)}
                </span>
              </button>
            )}

            <button type="button" class="btn btn-navy" disabled={creating || !methods.binance} onClick={() => createDeposit('binance')}>
              <PlusIcon size={15} />
              <span>Binance Pay {methods.binance ? '' : `(${L(lang, { fa: 'تنظیم نشده', en: 'Not configured', ar: 'غير مُعد', ru: 'Не настроено', tr: 'Yapılandırılmadı' })})`}</span>
            </button>
            <button type="button" class="btn btn-primary" disabled={creating || !methods.usdt_bep20} onClick={() => createDeposit('usdt_bep20')}>
              <PlusIcon size={15} />
              <span>USDT (BEP20) {methods.usdt_bep20 ? '' : `(${L(lang, { fa: 'تنظیم نشده', en: 'Not configured', ar: 'غير مُعد', ru: 'Не настроено', tr: 'Yapılandırılmadı' })})`}</span>
            </button>
            <button type="button" class="btn btn-soft" disabled={creating || !methods.usdc_bep20} onClick={() => createDeposit('usdc_bep20')}>
              <PlusIcon size={15} />
              <span>USDC (BEP20) {methods.usdc_bep20 ? '' : `(${L(lang, { fa: 'تنظیم نشده', en: 'Not configured', ar: 'غير مُعد', ru: 'Не настроено', tr: 'Yapılandırılmadı' })})`}</span>
            </button>
          </div>
        </section>

        <div class="list-stack" style={{ gap: '16px' }}>
          <section class="card">
            <h2 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <GiftIcon size={18} />
              <span>{tr(lang, 'redeem_now')}</span>
            </h2>
            <form onSubmit={redeemPromo} style={{ display: 'flex', gap: '8px' }}>
              <input
                class="input"
                dir="ltr"
                placeholder={tr(lang, 'promo_placeholder')}
                value={promoCode}
                onInput={(e) => setPromoCode((e.target as HTMLInputElement).value.toUpperCase())}
              />
              <button type="submit" class="btn btn-navy" disabled={redeeming}>
                {L(lang, { fa: 'اعمال', en: 'Apply', ar: 'تطبيق', ru: 'Применить', tr: 'Uygula' })}
              </button>
            </form>
          </section>

          <section class="card">
            <h2 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>
              {L(lang, { fa: 'دعوت از دوستان و کسب امتیاز', en: 'Invite & Earn Free Points', ar: 'ادعُ أصدقاءك واكسب نقاطًا مجانية', ru: 'Приглашайте друзей и получайте баллы', tr: 'Davet Et ve Ücretsiz Puan Kazan' })}
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--ink-3)', lineHeight: 1.6 }}>
              {L(lang, { fa: `برای هر دوست جدید ${referral?.rewardPoints ?? 50} امتیاز بگیر و دوستت هم ${referral?.welcomePoints ?? 25} امتیاز خوش‌آمدگویی می‌گیرد.`, en: `Earn ${referral?.rewardPoints ?? 50} pts per friend; your friend gets ${referral?.welcomePoints ?? 25} welcome pts!`, ar: `اكسب ${referral?.rewardPoints ?? 50} نقطة عن كل صديق، ويحصل صديقك على ${referral?.welcomePoints ?? 25} نقطة ترحيبية!`, ru: `Получайте ${referral?.rewardPoints ?? 50} баллов за каждого друга, а друг получит ${referral?.welcomePoints ?? 25} приветственных баллов!`, tr: `Her arkadaşın için ${referral?.rewardPoints ?? 50} puan kazan; arkadaşın da ${referral?.welcomePoints ?? 25} hoş geldin puanı alır!` })}
            </p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input class="input" dir="ltr" readOnly value={inviteLink} />
              <button
                type="button"
                class="btn btn-emerald"
                disabled={!inviteLink}
                aria-label={L(lang, { fa: 'کپی لینک دعوت', en: 'Copy invite link', ar: 'نسخ رابط الدعوة', ru: 'Копировать ссылку', tr: 'Davet bağlantısını kopyala' })}
                onClick={copyInvite}
              >
                <CopyIcon size={15} />
              </button>
              {inTg && (
                <button
                  type="button"
                  class="btn btn-navy"
                  disabled={!inviteLink}
                  aria-label={L(lang, { fa: 'اشتراک‌گذاری', en: 'Share', ar: 'مشاركة', ru: 'Поделиться', tr: 'Paylaş' })}
                  onClick={shareInvite}
                >
                  <ArrowUpRightIcon size={15} />
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12.5px', color: 'var(--ink-2)', fontWeight: 700 }}>
              <span>{L(lang, { fa: 'دعوت‌ها', en: 'Referrals', ar: 'الإحالات', ru: 'Приглашения', tr: 'Davetler' })}: {referral?.referralCount ?? 0}</span>
              <span>{L(lang, { fa: 'کل امتیاز کسب‌شده', en: 'Earned', ar: 'المكتسب', ru: 'Заработано', tr: 'Kazanılan' })}: {(referral?.totalEarnedFromReferrals ?? 0).toLocaleString()} {tr(lang, 'pts')}</span>
            </div>
          </section>
        </div>
      </div>

      <div ref={paymentSectionRef} style={{ scrollMarginTop: 'calc(72px + var(--safe-top))' }} />

      {hesabSession && (
        <section class="card" style={{ marginBottom: '16px', borderColor: 'var(--emerald)', background: 'var(--surface)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: 900 }}>
                {L(lang, { fa: `درگاه پرداخت حساب‌پی · سفارش #${hesabSession.orderId}`, en: `HesabPay Checkout · Order #${hesabSession.orderId}`, ar: `الدفع عبر HesabPay · الطلب #${hesabSession.orderId}`, ru: `Оплата HesabPay · Заказ #${hesabSession.orderId}`, tr: `HesabPay Ödeme · Sipariş #${hesabSession.orderId}` })}
              </h2>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '3px' }}>
                {L(lang, { fa: 'پرداخت امن با کیف پول حساب‌پی، اف‌پی و کارت‌های بانکی · اعتبار ۱۵ دقیقه', en: 'Pay via HesabPay wallet, AfPay, or cards · Valid for 15 minutes', ar: 'ادفع عبر محفظة HesabPay أو AfPay أو البطاقات · صالح لمدة 15 دقيقة', ru: 'Оплата через кошелёк HesabPay, AfPay или карту · Действует 15 минут', tr: 'HesabPay cüzdanı, AfPay veya kartla ödeyin · 15 dakika geçerli' })}
              </div>
            </div>
            <button type="button" class="icon-btn" aria-label="Close" onClick={() => setHesabSession(null)}>
              <CloseIcon size={15} />
            </button>
          </div>

          <div class="item-row" style={{ background: 'var(--emerald-soft)', borderColor: 'transparent', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--ink-2)', fontWeight: 700 }}>{L(lang, { fa: 'مبلغ قابل پرداخت', en: 'Total Due', ar: 'المبلغ المستحق', ru: 'К оплате', tr: 'Ödenecek Tutar' })}</div>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--emerald)' }}>
                {hesabSession.amountAfn.toLocaleString()} {L(lang, { fa: 'افغانی', en: 'AFN', ar: 'AFN', ru: 'AFN', tr: 'AFN' })}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ink-2)' }} dir="ltr">
                = ${(hesabSession.amountCents / 100).toFixed(2)} USD
              </div>
            </div>
            <button
              type="button"
              class="btn btn-navy"
              style={{ height: '44px', padding: '0 22px' }}
              onClick={() => openHesabCheckout(hesabSession.checkoutUrl)}
            >
              <span>{L(lang, { fa: 'ورود به درگاه حساب‌پی', en: 'Open HesabPay Checkout', ar: 'فتح صفحة دفع HesabPay', ru: 'Перейти к оплате HesabPay', tr: 'HesabPay Ödemesini Aç' })}</span>
              <ArrowUpRightIcon size={15} />
            </button>
          </div>

          <form onSubmit={verifyHesabManual} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <input
              class="input"
              style={{ flex: '1 1 240px' }}
              dir="ltr"
              placeholder={L(lang, { fa: 'پس از پرداخت در صورت نیاز شناسه تراکنش حساب‌پی را وارد کنید…', en: 'Optional: paste HesabPay Transaction ID to verify immediately…', ar: 'اختياري: الصق معرّف معاملة HesabPay للتحقق فورًا…', ru: 'Необязательно: вставьте ID транзакции HesabPay для мгновенной проверки…', tr: 'İsteğe bağlı: hemen doğrulamak için HesabPay işlem kimliğini yapıştırın…' })}
              value={hesabTxId}
              onInput={(e) => setHesabTxId((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="btn btn-primary" disabled={verifyingHesab || !hesabTxId.trim()}>
              {verifyingHesab ? L(lang, { fa: 'در حال بررسی…', en: 'Verifying…', ar: 'جارٍ التحقق…', ru: 'Проверка…', tr: 'Doğrulanıyor…' }) : L(lang, { fa: 'تایید تراکنش', en: 'Verify Payment', ar: 'تأكيد الدفع', ru: 'Подтвердить платёж', tr: 'Ödemeyi Doğrula' })}
            </button>
          </form>
        </section>
      )}

      <PaymentSheet key={activeDeposit?.orderId ?? 'none'} order={activeDeposit} onClose={() => setActiveDeposit(null)} />

      <div class="two-col" style={{ marginTop: '16px' }}>
        <section class="card">
          <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
            {L(lang, { fa: 'تاریخچه تراکنش‌های کیف پول', en: 'Wallet Ledger', ar: 'سجل المحفظة', ru: 'История кошелька', tr: 'Cüzdan Hareketleri' })}
          </h3>
          {(bootstrap?.transactions || []).length === 0 ? (
            <div class="empty-box">{L(lang, { fa: 'تراکنشی ثبت نشده است.', en: 'No wallet transactions yet.', ar: 'لا توجد معاملات في المحفظة بعد.', ru: 'Операций по кошельку пока нет.', tr: 'Henüz cüzdan işlemi yok.' })}</div>
          ) : (
            <div class="list-stack" style={{ gap: '8px' }}>
              {(bootstrap?.transactions || []).slice(0, 10).map((tx) => (
                <div key={tx.id} class="item-row" style={{ padding: '10px 12px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13px' }}>{tx.note || tx.type}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>{tx.type}</div>
                  </div>
                  <strong style={{ color: tx.amountCents >= 0 ? 'var(--emerald)' : 'var(--danger)' }}>
                    {tx.amountCents >= 0 ? '+' : ''}
                    {formatMoneyCents(tx.amountCents, currency, afnPerUsd, lang)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section class="card">
          <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
            {L(lang, { fa: 'تاریخچه امتیازها', en: 'Points Ledger', ar: 'سجل النقاط', ru: 'История баллов', tr: 'Puan Hareketleri' })}
          </h3>
          {(referral?.pointTransactions || []).length === 0 ? (
            <div class="empty-box">{L(lang, { fa: 'تراکنش امتیازی ثبت نشده است.', en: 'No points activity yet.', ar: 'لا يوجد نشاط للنقاط بعد.', ru: 'Операций с баллами пока нет.', tr: 'Henüz puan hareketi yok.' })}</div>
          ) : (
            <div class="list-stack" style={{ gap: '8px' }}>
              {(referral?.pointTransactions || []).slice(0, 10).map((tx) => (
                <div key={tx.id} class="item-row" style={{ padding: '10px 12px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13px' }}>{tx.note || tx.type}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>{tx.type}</div>
                  </div>
                  <strong style={{ color: tx.amountPoints >= 0 ? 'var(--emerald)' : 'var(--danger)' }}>
                    {tx.amountPoints >= 0 ? '+' : ''}
                    {tx.amountPoints.toLocaleString()} {tr(lang, 'pts')}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
