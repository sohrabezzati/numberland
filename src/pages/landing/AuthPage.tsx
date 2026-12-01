import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, localizeError } from '../../i18n';
import type { User } from '../../types';
import { ArrowEndIcon, EyeIcon, EyeOffIcon, GoogleIcon, LockIcon, MailIcon, UserIcon, GiftIcon, CheckIcon } from '../../components/Icons';
import { LangSwitcher } from './LangSwitcher';
import { setPageMeta } from '../../seo';
import { BrandMark, BrandName } from '../../components/brand/BrandMark';
import { ServiceArt } from '../../components/brand/ServiceArt';

/* ---- Google Identity Services (popup → OAuth access token; the server verifies it with Google). ---- */
interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}
interface GoogleTokenClient {
  requestAccessToken: () => void;
}
type GoogleOAuth = {
  initTokenClient: (cfg: {
    client_id: string;
    scope: string;
    callback: (r: GoogleTokenResponse) => void;
    error_callback?: (e: { type?: string }) => void;
  }) => GoogleTokenClient;
};

let gisPromise: Promise<GoogleOAuth> | null = null;
function loadGoogle(): Promise<GoogleOAuth> {
  const ready = () => (window as unknown as { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google?.accounts?.oauth2;
  if (ready()) return Promise.resolve(ready()!);
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (ready() ? resolve(ready()!) : reject(new Error('gis')));
    s.onerror = () => {
      gisPromise = null;
      reject(new Error('gis'));
    };
    document.head.appendChild(s);
  });
  return gisPromise;
}

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { lang, navigate, refreshBootstrap, setUserDirect, showToast } = useStore();

  const [tab, setTab] = useState<'login' | 'register'>(mode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [refCode, setRefCode] = useState('');
  const [showRef, setShowRef] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState<'form' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null | undefined>(undefined);
  const tokenClient = useRef<GoogleTokenClient | null>(null);

  useEffect(() => {
    setTab(mode);
    setError(null);
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) {
      setRefCode(ref.toUpperCase());
      setShowRef(true);
    }
  }, [mode]);

  useEffect(() => {
    api
      .get<{ googleClientId: string | null }>('/api/auth/config')
      .then((r) => setGoogleClientId(r.googleClientId || null))
      .catch(() => setGoogleClientId(null));
  }, []);

  const isLogin = tab === 'login';

  // Localised head; auth screens are noindex so search traffic lands on the landing page.
  useEffect(() => {
    const page = isLogin
      ? L(lang, { fa: 'ورود', en: 'Sign in', ar: 'تسجيل الدخول', ru: 'Вход', tr: 'Giriş' })
      : L(lang, { fa: 'ثبت‌نام', en: 'Sign up', ar: 'إنشاء حساب', ru: 'Регистрация', tr: 'Kayıt' });
    const description = L(lang, {
      fa: 'وارد حساب گلیم شو یا در کمتر از یک دقیقه حساب رایگان بساز.',
      en: 'Sign in to Gelim or create a free account in under a minute.',
      ar: 'سجّل الدخول إلى گلیم أو أنشئ حسابًا مجانيًا في أقل من دقيقة.',
      ru: 'Войдите в Gelim или создайте бесплатный аккаунт меньше чем за минуту.',
      tr: 'Gelim’e giriş yap ya da bir dakikadan kısa sürede ücretsiz hesap oluştur.',
    });
    setPageMeta(lang, { title: `${page} · ${tr(lang, 'brand')}`, description, index: false });
    return () => setPageMeta(lang, { title: document.title, index: true });
  }, [lang, isLogin]);
  const t = {
    googleOff: L(lang, {
      fa: 'ورود با گوگل هنوز فعال نشده است. فعلاً با ایمیل ادامه بده.',
      en: 'Google sign-in isn’t switched on yet. Please continue with email for now.',
      ar: 'تسجيل الدخول عبر جوجل غير مفعّل بعد. تابع بالبريد الإلكتروني حاليًا.',
      ru: 'Вход через Google пока не включён. Пока используйте email.',
      tr: 'Google ile giriş henüz açık değil. Şimdilik e-postayla devam et.',
    }),
    googleFail: L(lang, {
      fa: 'ورود با گوگل انجام نشد. دوباره امتحان کن.',
      en: 'Google sign-in didn’t complete. Please try again.',
      ar: 'لم يكتمل تسجيل الدخول عبر جوجل. حاول مرة أخرى.',
      ru: 'Не удалось войти через Google. Попробуйте ещё раз.',
      tr: 'Google ile giriş tamamlanamadı. Tekrar dene.',
    }),
  };

  const finish = async (user: User, created: boolean) => {
    setUserDirect(user);
    await refreshBootstrap();
    showToast(
      created
        ? L(lang, { fa: 'حسابت ساخته شد', en: 'Your account is ready', ar: 'تم إنشاء حسابك', ru: 'Аккаунт создан', tr: 'Hesabın hazır' })
        : L(lang, { fa: `خوش برگشتی، ${user.name}`, en: `Welcome back, ${user.name}`, ar: `مرحبًا بعودتك، ${user.name}`, ru: `С возвращением, ${user.name}`, tr: `Tekrar hoş geldin, ${user.name}` }),
    );
    navigate('/panel');
  };

  const submit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setLoading('form');
    try {
      if (isLogin) {
        const res = await api.post<{ user: User }>('/api/auth/login', { identifier: email.trim(), password, rememberMe: true });
        await finish(res.user, false);
      } else {
        const res = await api.post<{ user: User }>('/api/auth/register', {
          name: name.trim(),
          email: email.trim(),
          password,
          refCode: refCode.trim() || undefined,
          lang,
        });
        await finish(res.user, true);
      }
    } catch (err: unknown) {
      setError(localizeError(err, lang).message);
    } finally {
      setLoading(null);
    }
  };

  const continueWithGoogle = async () => {
    setError(null);
    if (!googleClientId) {
      setError(t.googleOff);
      return;
    }
    setLoading('google');
    try {
      const oauth = await loadGoogle();
      tokenClient.current ??= oauth.initTokenClient({
        client_id: googleClientId,
        scope: 'openid email profile',
        callback: async (r) => {
          if (!r.access_token) {
            setLoading(null);
            if (r.error !== 'access_denied') setError(t.googleFail);
            return;
          }
          try {
            const res = await api.post<{ user: User; created?: boolean }>('/api/auth/google', {
              accessToken: r.access_token,
              refCode: refCode.trim() || undefined,
              lang,
            });
            await finish(res.user, Boolean(res.created));
          } catch (err) {
            setError(localizeError(err, lang).message);
          } finally {
            setLoading(null);
          }
        },
        // Popup closed / blocked: just stop the spinner.
        error_callback: () => setLoading(null),
      });
      tokenClient.current.requestAccessToken();
    } catch {
      setLoading(null);
      setError(t.googleFail);
    }
  };

  const switchTo = (next: 'login' | 'register') => {
    setTab(next);
    setError(null);
    navigate(`/${next}`);
  };

  const fid = (k: string) => `auth-${k}`;
  const busy = loading !== null;

  const perks = [
    L(lang, { fa: 'تحویل آنی', en: 'Instant delivery', ar: 'تسليم فوري', ru: 'Мгновенная выдача', tr: 'Anında teslimat' }),
    L(lang, { fa: 'بازگشت خودکار وجه', en: 'Automatic refunds', ar: 'استرداد تلقائي', ru: 'Автовозврат', tr: 'Otomatik iade' }),
    L(lang, { fa: 'قیمت به افغانی و دلار', en: 'Prices in afghani & USD', ar: 'أسعار بالأفغاني والدولار', ru: 'Цены в афгани и долларах', tr: 'Afgani ve dolar fiyatları' }),
  ];

  return (
    <div class="auth-page">
      <div class="lp-wash" aria-hidden="true" />

      <header class="auth-top">
        <button type="button" class="auth-brand" onClick={() => navigate('/')}>
          <BrandMark class="lp-brand-icon" size={36} />
          <BrandName class="auth-brand-name" lang={lang} text={tr(lang, 'brand')} height={18} />
        </button>
        <div class="auth-top-actions">
          <LangSwitcher />
        </div>
      </header>

      <main class="auth-main weave-field">
        <div class="auth-card">
          <div class="auth-heading">
            <span class="auth-emblem accent-sky" aria-hidden="true">
              <ServiceArt id={isLogin ? 'secure' : 'account'} size={34} />
            </span>
            <h1>
              {isLogin
                ? L(lang, { fa: 'خوش برگشتی', en: 'Welcome back', ar: 'مرحبًا بعودتك', ru: 'С возвращением', tr: 'Tekrar hoş geldin' })
                : L(lang, { fa: 'حساب گلیم بساز', en: 'Create your Gelim account', ar: `أنشئ حسابك في ${tr(lang, 'brand')}`, ru: 'Создайте аккаунт Gelim', tr: 'Gelim hesabını oluştur' })}
            </h1>
            <p>
              {isLogin
                ? L(lang, { fa: 'برای ادامه وارد حسابت شو.', en: 'Sign in to pick up where you left off.', ar: 'سجّل الدخول للمتابعة.', ru: 'Войдите, чтобы продолжить.', tr: 'Devam etmek için giriş yap.' })
                : L(lang, { fa: 'رایگان است و کمتر از یک دقیقه طول می‌کشد.', en: 'Free, and it takes less than a minute.', ar: 'مجاني ويستغرق أقل من دقيقة.', ru: 'Бесплатно и меньше чем за минуту.', tr: 'Ücretsiz ve bir dakikadan kısa sürer.' })}
            </p>
          </div>

          <button type="button" class="auth-google" onClick={continueWithGoogle} disabled={busy} aria-busy={loading === 'google'}>
            {loading === 'google' ? <span class="auth-spinner" aria-hidden="true" /> : <GoogleIcon size={20} />}
            <span>{L(lang, { fa: 'ادامه با گوگل', en: 'Continue with Google', ar: 'المتابعة باستخدام جوجل', ru: 'Продолжить с Google', tr: 'Google ile devam et' })}</span>
          </button>

          <div class="auth-divider" role="separator">
            <span>{L(lang, { fa: 'یا با ایمیل', en: 'or with email', ar: 'أو بالبريد الإلكتروني', ru: 'или по email', tr: 'veya e-postayla' })}</span>
          </div>

          <form onSubmit={submit} noValidate={false}>
            {!isLogin && (
              <div class="auth-field">
                <label for={fid('name')}>{L(lang, { fa: 'نام', en: 'Name', ar: 'الاسم', ru: 'Имя', tr: 'Ad' })}</label>
                <div class="auth-input">
                  <UserIcon size={17} />
                  <input
                    id={fid('name')}
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="name"
                    placeholder={L(lang, { fa: 'مثلاً احمد رحیمی', en: 'e.g. Alex Morgan', ar: 'مثلاً أحمد علي', ru: 'например, Алексей', tr: 'örn. Ahmet Yılmaz' })}
                    value={name}
                    onInput={(e) => setName((e.target as HTMLInputElement).value)}
                  />
                </div>
              </div>
            )}

            <div class="auth-field">
              <label for={fid('email')}>{L(lang, { fa: 'ایمیل', en: 'Email', ar: 'البريد الإلكتروني', ru: 'Email', tr: 'E-posta' })}</label>
              <div class="auth-input">
                <MailIcon size={17} />
                <input
                  id={fid('email')}
                  type="email"
                  dir="ltr"
                  required
                  autoComplete={isLogin ? 'username' : 'email'}
                  autoCapitalize="none"
                  spellcheck={false}
                  placeholder="you@example.com"
                  value={email}
                  onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                />
              </div>
            </div>

            <div class="auth-field">
              <label for={fid('password')}>{L(lang, { fa: 'رمز عبور', en: 'Password', ar: 'كلمة المرور', ru: 'Пароль', tr: 'Şifre' })}</label>
              <div class="auth-input">
                <LockIcon size={17} />
                <input
                  id={fid('password')}
                  type={(showPw ? 'text' : 'password') as 'password'}
                  dir="ltr"
                  required
                  minLength={isLogin ? undefined : 6}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder={isLogin ? '' : L(lang, { fa: 'حداقل ۶ نویسه', en: 'At least 6 characters', ar: '6 أحرف على الأقل', ru: 'Не менее 6 символов', tr: 'En az 6 karakter' })}
                  value={password}
                  onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                />
                <button
                  type="button"
                  class="auth-eye"
                  aria-pressed={showPw}
                  aria-label={
                    showPw
                      ? L(lang, { fa: 'پنهان کردن رمز', en: 'Hide password', ar: 'إخفاء كلمة المرور', ru: 'Скрыть пароль', tr: 'Şifreyi gizle' })
                      : L(lang, { fa: 'نمایش رمز', en: 'Show password', ar: 'إظهار كلمة المرور', ru: 'Показать пароль', tr: 'Şifreyi göster' })
                  }
                  onClick={() => setShowPw(!showPw)}
                >
                  {showPw ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            {!isLogin &&
              (showRef ? (
                <div class="auth-field">
                  <label for={fid('ref')}>{L(lang, { fa: 'کد دعوت', en: 'Referral code', ar: 'رمز الدعوة', ru: 'Реферальный код', tr: 'Davet kodu' })}</label>
                  <div class="auth-input">
                    <GiftIcon size={17} />
                    <input
                      id={fid('ref')}
                      class="auth-code-input"
                      dir="ltr"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellcheck={false}
                      placeholder="YK1A2B3C4D"
                      value={refCode}
                      onInput={(e) => setRefCode((e.target as HTMLInputElement).value.toUpperCase())}
                    />
                  </div>
                </div>
              ) : (
                <button type="button" class="auth-ref-toggle" onClick={() => setShowRef(true)}>
                  <GiftIcon size={15} />
                  <span>{L(lang, { fa: 'کد دعوت داری؟', en: 'Have a referral code?', ar: 'لديك رمز دعوة؟', ru: 'Есть реферальный код?', tr: 'Davet kodun var mı?' })}</span>
                </button>
              ))}

            {error && (
              <div class="auth-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" class="auth-submit" disabled={busy} aria-busy={loading === 'form'}>
              {loading === 'form' ? (
                <span class="auth-spinner is-light" aria-hidden="true" />
              ) : (
                <>
                  <span>{isLogin ? tr(lang, 'sign_in') : L(lang, { fa: 'ساخت حساب', en: 'Create account', ar: 'إنشاء الحساب', ru: 'Создать аккаунт', tr: 'Hesap oluştur' })}</span>
                  <ArrowEndIcon size={16} />
                </>
              )}
            </button>
          </form>

          <p class="auth-switch">
            {isLogin
              ? L(lang, { fa: 'حساب نداری؟', en: 'New to Gelim?', ar: `جديد على ${tr(lang, 'brand')}؟`, ru: 'Впервые в Gelim?', tr: 'Gelim’de yeni misin?' })
              : L(lang, { fa: 'قبلاً حساب ساخته‌ای؟', en: 'Already have an account?', ar: 'لديك حساب بالفعل؟', ru: 'Уже есть аккаунт?', tr: 'Zaten hesabın var mı?' })}{' '}
            <button type="button" class="auth-link" onClick={() => switchTo(isLogin ? 'register' : 'login')}>
              {isLogin ? L(lang, { fa: 'حساب بساز', en: 'Create one', ar: 'أنشئ حسابًا', ru: 'Создать', tr: 'Hesap oluştur' }) : tr(lang, 'sign_in')}
            </button>
          </p>
        </div>

        <ul class="auth-perks" role="list">
          {perks.map((p) => (
            <li key={p}>
              <CheckIcon size={13} />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </main>

    </div>
  );
}
