import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, getTelegramWebApp } from '../../api/client';
import { tr, formatMoneyCents } from '../../i18n';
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
  const isFa = lang === 'fa';

  const [amountUsd, setAmountUsd] = useState(5);
  const [creating, setCreating] = useState(false);
  const [activeDeposit, setActiveDeposit] = useState<DepositOrderData | null>(null);
  const [hesabSession, setHesabSession] = useState<HesabSessionData | null>(null);
  const [hesabTxId, setHesabTxId] = useState('');
  const [verifyingHesab, setVerifyingHesab] = useState(false);

  const [promoCode, setPromoCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const wallet = bootstrap?.wallet;
  const referral = bootstrap?.referral;
  const methods = bootstrap?.config?.methods || { hesabpay: false, binance: false, usdt_bep20: false, usdc_bep20: false };
  const inviteLink = `${window.location.origin}/register?ref=${referral?.code || ''}`;
  const previewAfn = Math.round(Math.max(0, Number(amountUsd) || 0) * afnPerUsd);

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
      showToast(isFa ? 'پرداخت حساب‌پی لغو یا ناموفق بود.' : 'HesabPay payment was cancelled or failed.', 'warning');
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
                isFa
                  ? `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`
                  : `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`,
                'success'
              );
            })
            .catch((err) => showError(err))
            .finally(() => setVerifyingHesab(false));
        }
      } catch {
        showToast(isFa ? 'در حال بررسی پرداخت حساب‌پی…' : 'Checking HesabPay payment…', 'info');
      }
    }
  }, [isFa, refreshBootstrap, showError, showToast]);

  const createDeposit = async (method: 'binance' | 'usdt_bep20' | 'usdc_bep20') => {
    const cents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      showToast(isFa ? 'حداقل مبلغ شارژ ۱ دلار است' : 'Minimum deposit is $1.00', 'warning');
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
      showToast(isFa ? 'حداقل مبلغ شارژ ۱ دلار است' : 'Minimum deposit is $1.00', 'warning');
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
    const tg = getTelegramWebApp();
    if (tg?.openLink) tg.openLink(url);
    else window.location.href = url;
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
        isFa
          ? `واریز حساب‌پی تایید شد (+$${(res.creditedCents / 100).toFixed(2)})`
          : `HesabPay deposit verified (+$${(res.creditedCents / 100).toFixed(2)})`,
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
      const res = await api.post<{ code: string }>('/api/promos/redeem', { code: promoCode.trim() });
      setPromoCode('');
      await refreshBootstrap();
      showToast(isFa ? `کد هدیه ${res.code} اعمال شد!` : `Gift code ${res.code} applied!`, 'success');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setRedeeming(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      showToast(isFa ? 'لینک دعوت کپی شد' : 'Invite link copied', 'success');
    } catch {}
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_wallet')}</h1>
          <p>{isFa ? 'شارژ آنی کیف پول با حساب‌پی و کریپتو، اعمال کد هدیه و کسب امتیاز رایگان' : 'Top up with HesabPay or Crypto, redeem gift codes, and earn free Referral Points'}</p>
        </div>
      </div>

      <div class="balance-hero">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '12.5px', opacity: 0.78, fontWeight: 600 }}>{isFa ? 'موجودی کیف پول' : 'Wallet Balance'}</div>
            <div style={{ fontSize: '30px', fontWeight: 900, marginTop: '4px' }}>
              {formatMoneyCents(wallet?.balanceCents ?? 0, currency, afnPerUsd, lang)}
            </div>
            <div style={{ fontSize: '12.5px', opacity: 0.78, marginTop: '4px' }} dir="ltr">
              ${((wallet?.balanceCents ?? 0) / 100).toFixed(2)} USD · 1 USD = {afnPerUsd} AFG
            </div>
          </div>

          <div style={{ padding: '14px 18px', borderRadius: '14px', background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)' }}>
            <div style={{ fontSize: '12px', opacity: 0.8 }}>{isFa ? 'امتیاز دعوت' : 'Referral Points'}</div>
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
              {isFa
                ? `مبلغ دلخواه (دلار USD ≈ ${previewAfn.toLocaleString()} افغانی)`
                : `Custom Amount (USD ≈ ${previewAfn.toLocaleString()} AFG)`}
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
                {isFa
                  ? `حساب‌پی · اف‌پی و کارت بانکی (${previewAfn.toLocaleString()} افغانی)`
                  : `HesabPay · AfPay & Cards (${previewAfn.toLocaleString()} AFN)`}
                {methods.hesabpay ? '' : ` (${isFa ? 'تنظیم نشده' : 'Not configured'})`}
              </span>
            </button>

            <button type="button" class="btn btn-navy" disabled={creating || !methods.binance} onClick={() => createDeposit('binance')}>
              <PlusIcon size={15} />
              <span>Binance Pay {methods.binance ? '' : `(${isFa ? 'تنظیم نشده' : 'Not configured'})`}</span>
            </button>
            <button type="button" class="btn btn-primary" disabled={creating || !methods.usdt_bep20} onClick={() => createDeposit('usdt_bep20')}>
              <PlusIcon size={15} />
              <span>USDT (BEP20) {methods.usdt_bep20 ? '' : `(${isFa ? 'تنظیم نشده' : 'Not configured'})`}</span>
            </button>
            <button type="button" class="btn btn-soft" disabled={creating || !methods.usdc_bep20} onClick={() => createDeposit('usdc_bep20')}>
              <PlusIcon size={15} />
              <span>USDC (BEP20) {methods.usdc_bep20 ? '' : `(${isFa ? 'تنظیم نشده' : 'Not configured'})`}</span>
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
                {isFa ? 'اعمال' : 'Apply'}
              </button>
            </form>
          </section>

          <section class="card">
            <h2 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>
              {isFa ? 'دعوت از دوستان و کسب امتیاز' : 'Invite & Earn Free Points'}
            </h2>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: 'var(--ink-3)', lineHeight: 1.6 }}>
              {isFa
                ? `برای هر دوست جدید ${referral?.rewardPoints ?? 50} امتیاز بگیر و دوستت هم ${referral?.welcomePoints ?? 25} امتیاز خوش‌آمدگویی می‌گیرد.`
                : `Earn ${referral?.rewardPoints ?? 50} pts per friend; your friend gets ${referral?.welcomePoints ?? 25} welcome pts!`}
            </p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <input class="input" dir="ltr" readOnly value={inviteLink} />
              <button type="button" class="btn btn-emerald" aria-label={isFa ? 'کپی لینک دعوت' : 'Copy invite link'} onClick={copyInvite}>
                <CopyIcon size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: '16px', fontSize: '12.5px', color: 'var(--ink-2)', fontWeight: 700 }}>
              <span>{isFa ? 'دعوت‌ها' : 'Referrals'}: {referral?.referralCount ?? 0}</span>
              <span>{isFa ? 'کل امتیاز کسب‌شده' : 'Earned'}: {(referral?.totalEarnedFromReferrals ?? 0).toLocaleString()} {tr(lang, 'pts')}</span>
            </div>
          </section>
        </div>
      </div>

      {hesabSession && (
        <section class="card" style={{ marginBottom: '16px', borderColor: 'var(--emerald)', background: 'var(--surface)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '16.5px', fontWeight: 900 }}>
                {isFa ? `درگاه پرداخت حساب‌پی · سفارش #${hesabSession.orderId}` : `HesabPay Checkout · Order #${hesabSession.orderId}`}
              </h2>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '3px' }}>
                {isFa ? 'پرداخت امن با کیف پول حساب‌پی، اف‌پی و کارت‌های بانکی · اعتبار ۱۵ دقیقه' : 'Pay via HesabPay wallet, AfPay, or cards · Valid for 15 minutes'}
              </div>
            </div>
            <button type="button" class="icon-btn" aria-label="Close" onClick={() => setHesabSession(null)}>
              <CloseIcon size={15} />
            </button>
          </div>

          <div class="item-row" style={{ background: 'var(--emerald-soft)', borderColor: 'transparent', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--ink-2)', fontWeight: 700 }}>{isFa ? 'مبلغ قابل پرداخت' : 'Total Due'}</div>
              <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--emerald)' }}>
                {hesabSession.amountAfn.toLocaleString()} {isFa ? 'افغانی' : 'AFN'}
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
              <span>{isFa ? 'ورود به درگاه حساب‌پی' : 'Open HesabPay Checkout'}</span>
              <ArrowUpRightIcon size={15} />
            </button>
          </div>

          <form onSubmit={verifyHesabManual} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <input
              class="input"
              style={{ flex: '1 1 240px' }}
              dir="ltr"
              placeholder={isFa ? 'پس از پرداخت در صورت نیاز شناسه تراکنش حساب‌پی را وارد کنید…' : 'Optional: paste HesabPay Transaction ID to verify immediately…'}
              value={hesabTxId}
              onInput={(e) => setHesabTxId((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="btn btn-primary" disabled={verifyingHesab || !hesabTxId.trim()}>
              {verifyingHesab ? (isFa ? 'در حال بررسی…' : 'Verifying…') : isFa ? 'تایید تراکنش' : 'Verify Payment'}
            </button>
          </form>
        </section>
      )}

      <PaymentSheet order={activeDeposit} onClose={() => setActiveDeposit(null)} />

      <div class="two-col" style={{ marginTop: '16px' }}>
        <section class="card">
          <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 800 }}>
            {isFa ? 'تاریخچه تراکنش‌های کیف پول' : 'Wallet Ledger'}
          </h3>
          {(bootstrap?.transactions || []).length === 0 ? (
            <div class="empty-box">{isFa ? 'تراکنشی ثبت نشده است.' : 'No wallet transactions yet.'}</div>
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
            {isFa ? 'تاریخچه امتیازها' : 'Points Ledger'}
          </h3>
          {(referral?.pointTransactions || []).length === 0 ? (
            <div class="empty-box">{isFa ? 'تراکنش امتیازی ثبت نشده است.' : 'No points activity yet.'}</div>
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
