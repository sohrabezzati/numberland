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
import { CheckIcon, CloseIcon, ShieldIcon } from './components/Icons';

function RouterView() {
  const { route, authChecked, user, lang, toast, dismissToast, navigate, refreshBootstrap } = useStore();
  const path = route.split('?')[0].replace(/\/+$/, '') || '/';
  const inTg = isTelegramMiniApp();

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
    content = inTg ? (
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

