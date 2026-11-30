import { StoreProvider, useStore } from './state/store';
import { isTelegramMiniApp } from './api/client';
import { PanelShell } from './layouts/PanelShell';
import { CommandSearchModal } from './components/CommandSearchModal';
import { lazyPage } from './components/LazyPage';
import { HomePage } from './pages/customer/HomePage';
import { SocialMediaPage } from './pages/customer/SocialMediaPage';
import { VirtualNumbersPage } from './pages/customer/VirtualNumbersPage';
import { DigitalAccountsPage } from './pages/customer/DigitalAccountsPage';
import { OrdersPage } from './pages/customer/OrdersPage';
import { WalletPage } from './pages/customer/WalletPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { CheckIcon, CloseIcon, ShieldIcon, ArrowUpRightIcon, CopyIcon } from './components/Icons';
import { L } from './i18n';
import type { LangCode } from './types';

const LandingPage = lazyPage(() => import('./pages/landing/LandingPage').then((m) => m.LandingPage));
const AuthPage = lazyPage(() => import('./pages/landing/AuthPage').then((m) => m.AuthPage));
const AdminPage = lazyPage(() => import('./pages/admin/AdminPage').then((m) => m.AdminPage));

function HesabExternalReturnView({ lang, onGoLogin, onCopy }: { lang: LangCode; onGoLogin: () => void; onCopy: (txt: string) => void }) {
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
    <div style={{ minHeight: 'var(--app-height, 100vh)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--canvas)' }}>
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
            ? L(lang, { fa: 'پرداخت حساب‌پی انجام شد!', en: 'HesabPay Payment Completed!', ar: 'تم الدفع عبر HesabPay بنجاح!', ru: 'Оплата через HesabPay выполнена!', tr: 'HesabPay ödemesi tamamlandı!' })
            : L(lang, { fa: 'پرداخت حساب‌پی لغو شد', en: 'HesabPay Payment Cancelled', ar: 'تم إلغاء الدفع عبر HesabPay', ru: 'Оплата через HesabPay отменена', tr: 'HesabPay ödemesi iptal edildi' })}
        </h1>

        <p style={{ margin: '0 0 16px', fontSize: '13.5px', color: 'var(--ink-2)', lineHeight: 1.7 }}>
          {status === 'success'
            ? L(lang, { fa: 'برای تایید نهایی و شارژ آنی کیف پول، روی دکمه زیر بزنید تا به ربات تلگرام برگردید:', en: 'Tap below to return to Telegram and credit your wallet automatically:', ar: 'اضغط أدناه للعودة إلى Telegram وشحن محفظتك تلقائيًا:', ru: 'Нажмите ниже, чтобы вернуться в Telegram и автоматически пополнить кошелёк:', tr: 'Telegram\'a dönmek ve cüzdanınıza otomatik bakiye yüklemek için aşağıya dokunun:' })
            : L(lang, { fa: 'پرداخت شما تکمیل نشد. می‌توانید دوباره به تلگرام یا پنل وب برگردید.', en: 'Your payment was not completed. You can return to Telegram or the web panel.', ar: 'لم تكتمل عملية الدفع. يمكنك العودة إلى Telegram أو لوحة الويب.', ru: 'Платёж не был завершён. Вы можете вернуться в Telegram или веб-панель.', tr: 'Ödemeniz tamamlanmadı. Telegram\'a veya web paneline dönebilirsiniz.' })}
        </p>

        {txId && (
          <div class="item-row" style={{ marginBottom: '16px', justifyContent: 'space-between' }}>
            <div style={{ textAlign: 'start' }}>
              <div style={{ fontSize: '11px', color: 'var(--ink-3)', fontWeight: 700 }}>{L(lang, { fa: 'شناسه تراکنش', en: 'Transaction ID', ar: 'معرّف المعاملة', ru: 'ID транзакции', tr: 'İşlem kimliği' })}</div>
              <strong dir="ltr" style={{ fontSize: '13.5px' }}>{txId}</strong>
            </div>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => onCopy(txId)}>
              <CopyIcon size={13} />
            </button>
          </div>
        )}

        <div class="list-stack" style={{ gap: '8px' }}>
          <a href={tgDeepLink} class="btn btn-navy" style={{ width: '100%', height: '44px' }}>
            <span>{L(lang, { fa: 'تایید و شارژ خودکار در تلگرام', en: 'Complete & Credit in Telegram', ar: 'إتمام وشحن الرصيد في Telegram', ru: 'Завершить и зачислить в Telegram', tr: 'Telegram\'da tamamla ve bakiye yükle' })}</span>
            <ArrowUpRightIcon size={15} />
          </a>
          <button type="button" class="btn btn-soft" style={{ width: '100%' }} onClick={onGoLogin}>
            {L(lang, { fa: 'ورود به نسخه وب', en: 'Sign In to Web Panel', ar: 'تسجيل الدخول إلى لوحة الويب', ru: 'Войти в веб-панель', tr: 'Web paneline giriş yap' })}
          </button>
        </div>
      </div>
    </div>
  );
}

function RouterView() {
  const { route, authChecked, user, lang, toast, dismissToast, navigate, refreshBootstrap, showToast, bootstrapError } = useStore();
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
      <div style={{ minHeight: 'var(--app-height, 100vh)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)', fontWeight: 700 }}>
        {L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…', ar: 'جارٍ التحميل…', ru: 'Загрузка…', tr: 'Yükleniyor…' })}
      </div>
    );
  } else if (!user) {
    content = hasHesabReturn ? (
      <HesabExternalReturnView
        lang={lang}
        onGoLogin={() => navigate('/login')}
        onCopy={(txt) => {
          navigator.clipboard?.writeText(txt).catch(() => {});
          showToast(L(lang, { fa: 'شناسه تراکنش کپی شد', en: 'Transaction ID copied', ar: 'تم نسخ معرّف المعاملة', ru: 'ID транзакции скопирован', tr: 'İşlem kimliği kopyalandı' }), 'success');
        }}
      />
    ) : inTg ? (
      <div style={{ minHeight: 'var(--app-height, 100vh)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        {bootstrapError === 'RESTRICTED' ? (
          <div class="card" style={{ maxWidth: '380px', width: '100%', textAlign: 'center' }} role="alert">
            <h2 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 900 }}>
              {L(lang, { fa: 'حساب شما محدود شده است', en: 'Your account is restricted', ar: 'حسابك مقيّد', ru: 'Ваш аккаунт ограничен', tr: 'Hesabınız kısıtlandı' })}
            </h2>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink-3)', lineHeight: 1.6 }}>
              {L(lang, {
                fa: 'دسترسی شما به یک‌تپ توسط مدیر محدود شده است. برای پیگیری با پشتیبانی در ربات تماس بگیرید.',
                en: 'Access to YekTap has been restricted by the administrator. Please contact support in the bot.',
                ar: 'قام المسؤول بتقييد وصولك إلى YekTap. تواصل مع الدعم في البوت.',
                ru: 'Администратор ограничил доступ к YekTap. Обратитесь в поддержку в боте.',
                tr: 'YekTap erişiminiz yönetici tarafından kısıtlandı. Lütfen bot üzerinden destekle iletişime geçin.',
              })}
            </p>
          </div>
        ) : (
          <div class="card" style={{ maxWidth: '380px', width: '100%', textAlign: 'center' }} role="alert">
            <h2 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 900 }}>
              {L(lang, { fa: 'خطا در اتصال به تلگرام', en: 'Telegram Connection Error', ar: 'خطأ في الاتصال بتيليجرام', ru: 'Ошибка подключения к Telegram', tr: 'Telegram bağlantı hatası' })}
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: '14px', color: 'var(--ink-3)', lineHeight: 1.6 }}>
              {L(lang, {
                fa: 'ورود خودکار با حساب تلگرام با مشکل مواجه شد. لطفاً دوباره تلاش کنید.',
                en: 'Could not load your Telegram session. Please tap retry.',
                ar: 'تعذّر تحميل جلسة تيليجرام. اضغط إعادة المحاولة.',
                ru: 'Не удалось загрузить сессию Telegram. Нажмите «Повторить».',
                tr: 'Telegram oturumunuz yüklenemedi. Lütfen tekrar deneyin.',
              })}
            </p>
            <button type="button" class="btn btn-navy" style={{ width: '100%' }} onClick={() => refreshBootstrap()}>
              {L(lang, { fa: 'تلاش مجدد', en: 'Retry', ar: 'إعادة المحاولة', ru: 'Повторить', tr: 'Tekrar Dene' })}
            </button>
          </div>
        )}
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
            style={{ width: '40px', height: '40px', flexShrink: 0 }}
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

