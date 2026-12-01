import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { L } from '../../i18n';
import type { User } from '../../types';
import { LockIcon } from '../../components/Icons';

/**
 * Telegram ↔ web account card on the profile page.
 * - Telegram account without a web password: "Also sign in on the website" (email/phone + password).
 * - Website account: "Connect Telegram" (official Login Widget → merge into this account) / disconnect.
 */
export function TelegramAccountCard() {
  const { user, lang, setUserDirect, showToast, showError, refreshBootstrap } = useStore();
  const inTg = isTelegramMiniApp();
  if (!user) return null;
  if (user.authKind === 'telegram' && !user.hasPassword) return <WebAccessForm />;
  if (inTg) return null;
  return user.telegramId ? (
    <section class="card">
      <h2 class="cx-section-title">{L(lang, { fa: 'تلگرام', en: 'Telegram', ar: 'تيليجرام', ru: 'Telegram', tr: 'Telegram' })}</h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'حساب تلگرام شما متصل است؛ کیف پول و سفارش‌ها در ربات و مینی‌اپ هم در دسترس است.',
          en: 'Your Telegram account is connected — the same wallet and orders are available in the bot and Mini App.',
          ar: 'حساب تيليجرام متصل — نفس المحفظة والطلبات متاحة في البوت والتطبيق المصغّر.',
          ru: 'Telegram подключён — тот же кошелёк и заказы доступны в боте и мини-приложении.',
          tr: 'Telegram hesabın bağlı — aynı cüzdan ve siparişler botta ve Mini App’te de var.',
        })}{' '}
        {user.telegramUsername ? <bdi dir="ltr">@{user.telegramUsername}</bdi> : null}
      </p>
      <button
        type="button"
        class="btn btn-soft btn-sm"
        onClick={async () => {
          try {
            const res = await api.post<{ user: User }>('/api/auth/telegram/unlink');
            setUserDirect(res.user);
            showToast(L(lang, { fa: 'اتصال تلگرام قطع شد', en: 'Telegram disconnected', ar: 'تم فصل تيليجرام', ru: 'Telegram отключён', tr: 'Telegram bağlantısı kesildi' }), 'success');
          } catch (err) {
            showError(err);
          }
        }}
      >
        {L(lang, { fa: 'قطع اتصال', en: 'Disconnect', ar: 'فصل', ru: 'Отключить', tr: 'Bağlantıyı kes' })}
      </button>
    </section>
  ) : (
    <ConnectTelegram
      onLinked={async (res) => {
        setUserDirect(res.user);
        await refreshBootstrap();
        showToast(
          res.merged
            ? L(lang, { fa: 'تلگرام متصل شد و موجودی حساب تلگرام منتقل شد', en: 'Telegram connected and its balance moved here', ar: 'تم ربط تيليجرام ونقل رصيده إلى هنا', ru: 'Telegram подключён, баланс перенесён сюда', tr: 'Telegram bağlandı ve bakiyesi buraya taşındı' })
            : L(lang, { fa: 'تلگرام متصل شد', en: 'Telegram connected', ar: 'تم ربط تيليجرام', ru: 'Telegram подключён', tr: 'Telegram bağlandı' }),
          'success',
        );
      }}
      onError={showError}
    />
  );
}

function ConnectTelegram({ onLinked, onError }: { onLinked: (r: { user: User; merged: boolean }) => void; onError: (e: unknown) => void }) {
  const { lang } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [botName, setBotName] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    api.get<{ telegramBotUsername: string | null }>('/api/auth/config').then((c) => setBotName(c.telegramBotUsername), () => setBotName(null));
  }, []);

  useEffect(() => {
    if (!botName || !box.current) return;
    const w = window as unknown as { onGelimTelegramAuth?: (d: Record<string, unknown>) => void };
    w.onGelimTelegramAuth = async (data) => {
      try {
        onLinked(await api.post<{ user: User; merged: boolean }>('/api/auth/telegram/link', data));
      } catch (err) {
        onError(err);
      }
    };
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.setAttribute('data-telegram-login', botName);
    s.setAttribute('data-size', 'large');
    s.setAttribute('data-request-access', 'write');
    s.setAttribute('data-onauth', 'onGelimTelegramAuth(user)');
    box.current.replaceChildren(s);
    return () => {
      delete w.onGelimTelegramAuth;
    };
  }, [botName]);

  if (botName === null) return null; // not configured on this server
  return (
    <section class="card">
      <h2 class="cx-section-title">{L(lang, { fa: 'اتصال به تلگرام', en: 'Connect Telegram', ar: 'ربط تيليجرام', ru: 'Подключить Telegram', tr: 'Telegram’ı bağla' })}</h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'با اتصال تلگرام، از ربات و مینی‌اپ هم با همین حساب و کیف پول خرید کنید. اگر قبلاً در ربات حساب داشته‌اید، موجودی آن به اینجا منتقل می‌شود.',
          en: 'Connect Telegram to shop from the bot and Mini App with this same account and wallet. If you already used the bot, its balance moves here.',
          ar: 'اربط تيليجرام للشراء من البوت والتطبيق المصغّر بنفس الحساب والمحفظة. إذا استخدمت البوت سابقًا، يُنقل رصيده إلى هنا.',
          ru: 'Подключите Telegram, чтобы покупать в боте и мини-приложении с тем же аккаунтом и кошельком. Если вы уже пользовались ботом, его баланс перенесётся сюда.',
          tr: 'Telegram’ı bağla, botta ve Mini App’te aynı hesap ve cüzdanla alışveriş yap. Botu daha önce kullandıysan bakiyesi buraya taşınır.',
        })}
      </p>
      <div ref={box} />
    </section>
  );
}

function WebAccessForm() {
  const { lang, setUserDirect, showToast, showError } = useStore();
  const [login, setLogin] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    try {
      const isEmail = login.includes('@');
      const res = await api.post<{ user: User }>('/api/auth/password', { newPassword: pw, ...(isEmail ? { email: login } : { phone: login }) });
      setUserDirect(res.user);
      setPw('');
      showToast(L(lang, { fa: 'حالا می‌توانید در وب‌سایت هم وارد شوید', en: 'You can now sign in on the website too', ar: 'يمكنك الآن تسجيل الدخول على الموقع أيضًا', ru: 'Теперь вы можете входить и на сайте', tr: 'Artık web sitesinde de giriş yapabilirsin' }), 'success');
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };
  const ph = L(lang, { fa: 'ایمیل یا شماره موبایل', en: 'Email or phone number', ar: 'البريد أو رقم الهاتف', ru: 'Email или номер телефона', tr: 'E-posta veya telefon' });
  const pwPh = L(lang, { fa: 'رمز عبور جدید (حداقل ۶ کاراکتر)', en: 'New password (min 6 characters)', ar: 'كلمة مرور جديدة (6 أحرف على الأقل)', ru: 'Новый пароль (мин. 6 символов)', tr: 'Yeni şifre (en az 6 karakter)' });
  return (
    <section class="card">
      <h2 class="cx-section-title">
        <span class="cx-section-icon" aria-hidden="true"><LockIcon size={16} /></span>
        <span>{L(lang, { fa: 'ورود از وب‌سایت', en: 'Sign in on the website', ar: 'الدخول من الموقع', ru: 'Вход на сайте', tr: 'Web sitesinde giriş' })}</span>
      </h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'حساب شما با تلگرام ساخته شده است. برای استفاده از همین حساب در وب‌سایت، یک ایمیل یا شماره و رمز عبور تعیین کنید.',
          en: 'Your account was created with Telegram. Add an email or phone and a password to use the same account on the website.',
          ar: 'تم إنشاء حسابك عبر تيليجرام. أضف بريدًا أو رقمًا وكلمة مرور لاستخدام نفس الحساب على الموقع.',
          ru: 'Аккаунт создан через Telegram. Добавьте email или телефон и пароль, чтобы входить в тот же аккаунт на сайте.',
          tr: 'Hesabın Telegram ile oluşturuldu. Aynı hesabı web sitesinde kullanmak için e-posta veya telefon ve şifre ekle.',
        })}
      </p>
      <form onSubmit={submit}>
        <div class="field">
          <input class="input" dir="ltr" autocomplete="username" aria-label={ph} placeholder={ph} value={login} onInput={(e) => setLogin((e.target as HTMLInputElement).value)} required />
        </div>
        <div class="field">
          <input class="input" type="password" dir="ltr" autocomplete="new-password" minLength={6} aria-label={pwPh} placeholder={pwPh} value={pw} onInput={(e) => setPw((e.target as HTMLInputElement).value)} required />
        </div>
        <button type="submit" class="btn btn-primary" disabled={busy || pw.length < 6 || !login.trim()}>
          {L(lang, { fa: 'ذخیره', en: 'Save', ar: 'حفظ', ru: 'Сохранить', tr: 'Kaydet' })}
        </button>
      </form>
    </section>
  );
}
