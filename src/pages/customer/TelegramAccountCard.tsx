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
      <h2 class="cx-section-title">{L(lang, { fa: 'تلگرام', en: 'Telegram' })}</h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'حساب تلگرام شما متصل است؛ کیف پول و سفارش‌ها در ربات و مینی‌اپ هم در دسترس است.',
          en: 'Your Telegram account is connected — the same wallet and orders are available in the bot and Mini App.',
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
            showToast(L(lang, { fa: 'اتصال تلگرام قطع شد', en: 'Telegram disconnected' }), 'success');
          } catch (err) {
            showError(err);
          }
        }}
      >
        {L(lang, { fa: 'قطع اتصال', en: 'Disconnect' })}
      </button>
    </section>
  ) : (
    <ConnectTelegram
      onLinked={async (res) => {
        setUserDirect(res.user);
        await refreshBootstrap();
        showToast(
          res.merged
            ? L(lang, { fa: 'تلگرام متصل شد و موجودی حساب تلگرام منتقل شد', en: 'Telegram connected and its balance moved here' })
            : L(lang, { fa: 'تلگرام متصل شد', en: 'Telegram connected' }),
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
      <h2 class="cx-section-title">{L(lang, { fa: 'اتصال به تلگرام', en: 'Connect Telegram' })}</h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'با اتصال تلگرام، از ربات و مینی‌اپ هم با همین حساب و کیف پول خرید کنید. اگر قبلاً در ربات حساب داشته‌اید، موجودی آن به اینجا منتقل می‌شود.',
          en: 'Connect Telegram to shop from the bot and Mini App with this same account and wallet. If you already used the bot, its balance moves here.',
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
      showToast(L(lang, { fa: 'حالا می‌توانید در وب‌سایت هم وارد شوید', en: 'You can now sign in on the website too' }), 'success');
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };
  const ph = L(lang, { fa: 'ایمیل یا شماره موبایل', en: 'Email or phone number' });
  const pwPh = L(lang, { fa: 'رمز عبور جدید (حداقل ۶ کاراکتر)', en: 'New password (min 6 characters)' });
  return (
    <section class="card">
      <h2 class="cx-section-title">
        <span class="cx-section-icon" aria-hidden="true"><LockIcon size={16} /></span>
        <span>{L(lang, { fa: 'ورود از وب‌سایت', en: 'Sign in on the website' })}</span>
      </h2>
      <p class="cx-muted">
        {L(lang, {
          fa: 'حساب شما با تلگرام ساخته شده است. برای استفاده از همین حساب در وب‌سایت، یک ایمیل یا شماره و رمز عبور تعیین کنید.',
          en: 'Your account was created with Telegram. Add an email or phone and a password to use the same account on the website.',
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
          {L(lang, { fa: 'ذخیره', en: 'Save' })}
        </button>
      </form>
    </section>
  );
}
