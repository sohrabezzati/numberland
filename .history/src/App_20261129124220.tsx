import { StoreProvider, useStore } from './state/store';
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
  const { route, authChecked, user, toast, dismissToast, navigate } = useStore();
  const path = route.split('?')[0].replace(/\/+$/, '') || '/';

  let content;
  if (path === '/') {
    content = <LandingPage />;
  } else if (path === '/login') {
    if (authChecked && user) {
      navigate('/panel');
      content = null;
    } else {
      content = <AuthPage mode="login" />;
    }
  } else if (path === '/register') {
    if (authChecked && user) {
      navigate('/panel');
      content = null;
    } else {
      content = <AuthPage mode="register" />;
    }
  } else if (!authChecked) {
    content = (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)', fontWeight: 700 }}>
        Loading…
      </div>
    );
  } else if (!user) {
    content = <AuthPage mode="login" />;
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

