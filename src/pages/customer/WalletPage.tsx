import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, formatMoneyCents } from '../../i18n';
import { PaymentSheet, type DepositOrderData } from '../../components/PaymentSheet';
import { CopyIcon, GiftIcon, PlusIcon } from '../../components/Icons';

export function WalletPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';

  const [amountUsd, setAmountUsd] = useState(5);
  const [creating, setCreating] = useState(false);
  const [activeDeposit, setActiveDeposit] = useState<DepositOrderData | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  const wallet = bootstrap?.wallet;
  const referral = bootstrap?.referral;
  const methods = bootstrap?.config?.methods || { binance: false, usdt_bep20: false, usdc_bep20: false };
  const inviteLink = `${window.location.origin}/register?ref=${referral?.code || ''}`;

  const createDeposit = async (method: 'binance' | 'usdt_bep20' | 'usdc_bep20') => {
    const cents = Math.round(Number(amountUsd) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      showToast(isFa ? 'حداقل مبلغ شارژ ۱ دلار است' : 'Minimum deposit is $1.00');
      return;
    }
    setCreating(true);
    try {
      const order = await api.post<DepositOrderData>('/api/wallet/deposit-order', { method, amountCents: cents });
      setActiveDeposit(order);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not create deposit order');
    } finally {
      setCreating(false);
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
      showToast(isFa ? `کد هدیه ${res.code} اعمال شد!` : `Gift code ${res.code} applied!`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setRedeeming(false);
    }
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      showToast(isFa ? 'لینک دعوت کپی شد' : 'Invite link copied');
    } catch {}
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_wallet')}</h1>
          <p>{isFa ? 'شارژ آنی کیف پول، اعمال کد هدیه و کسب امتیاز رایگان با دعوت دوستان' : 'Top up your balance, redeem gift codes, and earn free Referral Points'}</p>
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
            <label>{isFa ? 'مبلغ دلخواه (دلار USD)' : 'Custom Amount (USD)'}</label>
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

      <div class="two-col">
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

      <PaymentSheet order={activeDeposit} onClose={() => setActiveDeposit(null)} />
    </div>
  );
}

