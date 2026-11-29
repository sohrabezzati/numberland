import { StoreProvider, useStore } from './state/store';
import { isTelegramMiniApp } from './api/client';
import { PanelShell } from './layouts/PanelShell';
import { CommandSearchModal } from './components/CommandSearchModal';
import { LandingPage } from './pages/landing/LandingPage';
import { AuthPage } from './pages/landing/AuthPage';
import { HomePage } from './pages/customer/HomePage';
import { SocialMediaPage } from './pages/customer/SocialMediaPage';
import { VirtualNumbersPage } from './pages/customer/VirtualNumbersPage';
import { DigitalAccountsPage } from './pages/customer/DigitalAccountsPage';
import { OrdersPage } from './pages/customer/OrdersPage';
import { WalletPage } from './pages/customer/WalletPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { AdminPage } from './pages/admin/AdminPage';
import { CheckIcon, CloseIcon, ShieldIcon, ArrowUpRightIcon, CopyIcon } from './components/Icons';

function HesabExternalReturnView({ lang, onGoLogin, onCopy }: { lang: string; onGoLogin: () => void; onCopy: (txt: string) => void }) {
  const isFa = lang === 'fa';
  const sp = new URLSearchParams(window.location.search);
  const status = sp.get('hesab');
  const orderIdParam = Number(sp.get('orderId') || 0);
  let txId = '';
  let orderId = orderIdParam;
  try {
    const parsed = JSON.parse(sp.get('data') || '{}') as { transaction_id?: string; user_id?: string };
    txId = String(parsed.transaction_id || '').trim();
    const m = /^dep_(\d+)$/.exec(String(parsed.user_id || ''));
    if (!orderId && m) orderId = Number(m[1]);
  } catch {}

  const tgDeepLink = orderId && txId ? `https://t.me/YekTapbot?start=hesab_${orderId}_${encodeURIComponent(txId)}` : 'https://t.me/YekTapbot';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--canvas)' }}>
      <div class="card" style={{ maxWidth: '430px', width: '100%', textAlign: 'center' }}>
        <div
          style={{
            width: '54px',
            height: '54px',
            borderRadius: '16px',
            margin: '0 auto 14px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: status === 'success' ? 'var(--emerald-soft)' : 'var(--amber-soft)',
            color: status === 'success' ? 'var(--emerald)' : 'var(--amber)',
          }}
        >
          {status === 'success' ? <CheckIcon size={26} /> : <ShieldIcon size={26} />}
        </div>

        <h1 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 900 }}>
          {status === 'success'
            ? isFa
              ? 'پرداخت حساب‌پی انجام شد!'
              : 'HesabPay Payment Completed!'
            : isFa
              ? 'پرداخت حساب‌پی لغو شد'
              : 'HesabPay Payment Cancelled'}
        </h1>

        <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--ink-2)', lineHeight: 1.7 }}>
          {status === 'success'
            ? isFa
              ? 'برای تایید نهایی و شارژ آنی کیف پول، روی دکمه زیر بزنید تا به ربات تلگرام برگردید:'
              : 'Tap below to return to Telegram and credit your wallet automatically:'
            : isFa
              ? 'پرداخت شما تکمیل نشد. می‌توانید دوباره به تلگرام یا پنل وب برگردید.'
              : 'Your payment was not completed. You can return to Telegram or the web panel.'}
        </p>

        {txId && (
          <div class="item-row" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
            <div style={{ textAlign: 'start' }}>
              <div style={{ fontSize: '11px', color: 'var(--ink-3)', fontWeight: 700 }}>{isFa ? 'شناسه تراکنش' : 'Transaction ID'}</div>
              <strong dir="ltr" style={{ fontSize: '13.5px' }}>{txId}</strong>
            </div>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => onCopy(txId)}>
              <CopyIcon size={13} />
            </button>
          </div>
        )}

        <div class="list-stack" style={{ gap: '8px' }}>
          <a href={tgDeepLink} class="btn btn-navy" style={{ width: '100%', height: '44px' }}>
            <span>{isFa ? 'تایید و شارژ خودکار در تلگرام' : 'Complete & Credit in Telegram'}</span>
            <ArrowUpRightIcon size={15} />
          </a>
          <button type="button" class="btn btn-soft" style={{ width: '100%' }} onClick={onGoLogin}>
            {isFa ? 'ورود به نسخه وب' : 'Sign In to Web Panel'}
          </button>
        </div>
      </div>
    </div>
  );
}

function RouterView() {
  const { route, authChecked, user, lang, toast, dismissToast, navigate, refreshBootstrap, showToast } = useStore();
  const path = route.split('?')[0].replace(/\/+$/, '') || '/';
  const inTg = isTelegramMiniApp();
  const hasHesabReturn = !inTg && new URLSearchParams(window.location.search).has('hesab');

  let content;
  if (path === '/' && !inTg) {
    content = <LandingPage />;
  } else if (path === '/login' && !inTg) {
    if (authChecked && user) {
      navigate('/panel');
      content = null;
    } else {
      content = <AuthPage mode="login" />;
    }
  } else if (path === '/register' && !inTg) {
    if (authChecked && user) {
      navigate('/panel');
      content = null;
    } else {
      content = <AuthPage mode="register" />;
    }
  } else if (!authChecked) {
    content = (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)', fontWeight: 700 }}>
        {lang === 'fa' ? 'در حال بارگذاری…' : 'Loading…'}
      </div>
    );
  } else if (!user) {
    content = hasHesabReturn ? (
      <HesabExternalReturnView
        lang={lang}
        onGoLogin={() => navigate('/login')}
        onCopy={(txt) => {
          navigator.clipboard?.writeText(txt).catch(() => {});
          showToast(lang === 'fa' ? 'شناسه تراکنش کپی شد' : 'Transaction ID copied', 'success');
        }}
      />
    ) : inTg ? (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div class="card" style={{ maxWidth: '380px', width: '100%', textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 900 }}>
            {lang === 'fa' ? 'خطا در اتصال به تلگرام' : 'Telegram Connection Error'}
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: '13px', color: 'var(--ink-3)', lineHeight: 1.6 }}>
            {lang === 'fa'
              ? 'ورود خودکار با حساب تلگرام با مشکل مواجه شد. لطفاً دوباره تلاش کنید.'
              : 'Could not load your Telegram session. Please tap retry.'}
          </p>
          <button type="button" class="btn btn-navy" style={{ width: '100%' }} onClick={() => refreshBootstrap()}>
            {lang === 'fa' ? 'تلاش مجدد' : 'Retry'}
          </button>
        </div>
      </div>
    ) : (
      <AuthPage mode="login" />
    );
  } else if (path.startsWith('/admin')) {
    content = (
      <PanelShell>
        <AdminPage />
      </PanelShell>
    );
  } else {
    let page = <HomePage />;
    if (path === '/panel/social') page = <SocialMediaPage />;
    else if (path === '/panel/numbers') page = <VirtualNumbersPage />;
    else if (path === '/panel/digital') page = <DigitalAccountsPage />;
    else if (path === '/panel/orders') page = <OrdersPage />;
    else if (path === '/panel/wallet') page = <WalletPage />;
    else if (path === '/panel/profile') page = <ProfilePage />;

    content = <PanelShell>{page}</PanelShell>;
  }

  return (
    <>
      {content}
      <CommandSearchModal />
      {toast && (
        <div class={`toast-banner toast-${toast.type}`} role="status" aria-live="polite">
          <span class="toast-icon">
            {toast.type === 'success' ? (
              <CheckIcon size={15} />
            ) : toast.type === 'error' ? (
              <CloseIcon size={15} />
            ) : (
              <ShieldIcon size={15} />
            )}
          </span>
          <span class="toast-body">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              class="btn btn-navy btn-sm"
              style={{ flexShrink: 0 }}
              onClick={() => {
                const target = toast.action!.path;
                dismissToast();
                navigate(target);
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            class="icon-btn"
            style={{ width: '26px', height: '26px', flexShrink: 0 }}
            aria-label="Close"
            onClick={dismissToast}
          >
            <CloseIcon size={13} />
          </button>
        </div>
      )}
    </>
  );
}

export function App() {
  return (
    <StoreProvider>
      <RouterView />
    </StoreProvider>
  );
}

