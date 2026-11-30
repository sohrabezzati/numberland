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
import { CheckIcon, CloseIcon, ShieldIcon, ArrowUpRightIcon, CopyIcon, AlertIcon, InfoIcon, LockIcon, RefreshIcon } from './components/Icons';
import { L } from './i18n';
import type { LangCode } from './types';
import appIcon from '../assets/yektap-icon-512.png';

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
  const ok = status === 'success';

  return (
    <div class="center-screen">
      <div class="card status-card">
        <span class={`status-icon ${ok ? 'success' : 'warning'}`}>{ok ? <CheckIcon size={26} /> : <ShieldIcon size={26} />}</span>

        <h1>
          {ok
            ? L(lang, { fa: 'پرداخت با حساب‌پی انجام شد', en: 'HesabPay payment complete', ar: 'تم الدفع عبر حساب باي', ru: 'Оплата через HesabPay прошла', tr: 'HesabPay ödemesi tamamlandı' })
            : L(lang, { fa: 'پرداخت حساب‌پی لغو شد', en: 'HesabPay payment cancelled', ar: 'تم إلغاء الدفع عبر حساب باي', ru: 'Оплата через HesabPay отменена', tr: 'HesabPay ödemesi iptal edildi' })}
        </h1>

        <p>
          {ok
            ? L(lang, { fa: 'برای تایید نهایی و افزایش خودکار موجودی، به ربات تلگرام برگردید.', en: 'Return to Telegram to confirm and top up your wallet automatically.', ar: 'عُد إلى تيليجرام لتأكيد الدفع وشحن محفظتك تلقائيًا.', ru: 'Вернитесь в Telegram, чтобы подтвердить платёж и автоматически пополнить кошелёк.', tr: 'Ödemeyi onaylamak ve cüzdanınıza otomatik bakiye yüklemek için Telegram’a dönün.' })
            : L(lang, { fa: 'پرداخت شما کامل نشد. می‌توانید به تلگرام یا پنل وب برگردید.', en: 'Your payment wasn’t completed. You can go back to Telegram or the web panel.', ar: 'لم تكتمل عملية الدفع. يمكنك العودة إلى تيليجرام أو لوحة الويب.', ru: 'Платёж не завершён. Можно вернуться в Telegram или веб-панель.', tr: 'Ödemeniz tamamlanmadı. Telegram’a veya web paneline dönebilirsiniz.' })}
        </p>

        {txId && (
          <div class="status-txid">
            <div class="micro-label">{L(lang, { fa: 'شناسه تراکنش', en: 'Transaction ID', ar: 'معرّف المعاملة', ru: 'ID транзакции', tr: 'İşlem kimliği' })}</div>
            <div class="copy-field">
              <span class="copy-field-value">{txId}</span>
              <button
                type="button"
                class="copy-btn"
                aria-label={L(lang, { fa: 'کپی شناسه تراکنش', en: 'Copy transaction ID', ar: 'نسخ معرّف المعاملة', ru: 'Скопировать ID транзакции', tr: 'İşlem kimliğini kopyala' })}
                onClick={() => onCopy(txId)}
              >
                <CopyIcon size={14} />
              </button>
            </div>
          </div>
        )}

        <div class="actions">
          <a href={tgDeepLink} class="btn btn-navy btn-block btn-lg">
            <span>{L(lang, { fa: 'تایید و افزایش موجودی در تلگرام', en: 'Confirm & top up in Telegram', ar: 'التأكيد وشحن الرصيد في تيليجرام', ru: 'Подтвердить и пополнить в Telegram', tr: 'Telegram’da onayla ve bakiye yükle' })}</span>
            <ArrowUpRightIcon size={15} />
          </a>
          <button type="button" class="btn btn-soft btn-block" onClick={onGoLogin}>
            {L(lang, { fa: 'ورود به نسخه وب', en: 'Sign in to the web panel', ar: 'تسجيل الدخول إلى لوحة الويب', ru: 'Войти в веб-панель', tr: 'Web paneline giriş yap' })}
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
      <div class="center-screen" role="status" aria-live="polite">
        <img class="brand-mark" src={appIcon} alt="" width={38} height={38} />
        <span class="row">
          <span class="spinner" aria-hidden="true" />
          {L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…', ar: 'جارٍ التحميل…', ru: 'Загрузка…', tr: 'Yükleniyor…' })}
        </span>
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
      <div class="center-screen">
        {bootstrapError === 'RESTRICTED' ? (
          <div class="card status-card" role="alert">
            <span class="status-icon danger">
              <LockIcon size={26} />
            </span>
            <h2>{L(lang, { fa: 'حساب شما محدود شده است', en: 'Your account is restricted', ar: 'حسابك مقيّد', ru: 'Ваш аккаунт ограничен', tr: 'Hesabınız kısıtlandı' })}</h2>
            <p>
              {L(lang, {
                fa: 'دسترسی شما به یک‌تپ توسط پشتیبانی محدود شده است. برای پیگیری، از داخل ربات به پشتیبانی پیام دهید.',
                en: 'Your access to YekTap has been restricted. Message support in the bot to sort it out.',
                ar: 'تم تقييد وصولك إلى YekTap. راسل الدعم عبر البوت لحل المشكلة.',
                ru: 'Доступ к YekTap ограничен. Напишите в поддержку через бота, чтобы разобраться.',
                tr: 'YekTap erişiminiz kısıtlandı. Çözüm için bot üzerinden destek ekibine yazın.',
              })}
            </p>
          </div>
        ) : (
          <div class="card status-card" role="alert">
            <span class="status-icon warning">
              <AlertIcon size={26} />
            </span>
            <h2>{L(lang, { fa: 'اتصال به تلگرام برقرار نشد', en: 'Couldn’t connect to Telegram', ar: 'تعذّر الاتصال بتيليجرام', ru: 'Не удалось подключиться к Telegram', tr: 'Telegram’a bağlanılamadı' })}</h2>
            <p>
              {L(lang, {
                fa: 'ورود خودکار با حساب تلگرام انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
                en: 'We couldn’t sign you in with Telegram. Check your connection and try again.',
                ar: 'تعذّر تسجيل دخولك عبر تيليجرام. تحقّق من اتصالك وحاول مرة أخرى.',
                ru: 'Не удалось войти через Telegram. Проверьте подключение и попробуйте снова.',
                tr: 'Telegram ile giriş yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.',
              })}
            </p>
            <div class="actions">
              <button type="button" class="btn btn-navy btn-block btn-lg" onClick={() => refreshBootstrap()}>
                <RefreshIcon size={15} />
                {L(lang, { fa: 'تلاش دوباره', en: 'Try again', ar: 'إعادة المحاولة', ru: 'Повторить', tr: 'Tekrar dene' })}
              </button>
            </div>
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
        <div class={`toast-banner toast-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'} aria-live={toast.type === 'error' ? 'assertive' : 'polite'}>
          <span class="toast-icon" aria-hidden="true">
            {toast.type === 'success' ? (
              <CheckIcon size={15} />
            ) : toast.type === 'error' ? (
              <CloseIcon size={15} />
            ) : toast.type === 'warning' ? (
              <AlertIcon size={15} />
            ) : (
              <InfoIcon size={15} />
            )}
          </span>
          <span class="toast-body">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              class="btn btn-navy btn-sm toast-action"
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
            class="icon-btn toast-close"
            aria-label={L(lang, { fa: 'بستن', en: 'Close', ar: 'إغلاق', ru: 'Закрыть', tr: 'Kapat' })}
            onClick={dismissToast}
          >
            <CloseIcon size={14} />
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

