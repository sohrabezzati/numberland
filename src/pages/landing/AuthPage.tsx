import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, localizeError } from '../../i18n';
import type { User } from '../../types';
import { BoltIcon, CheckIcon } from '../../components/Icons';
import { LangSwitcher } from './LangSwitcher';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { lang, navigate, refreshBootstrap, setUserDirect, showToast } = useStore();

  const [tab, setTab] = useState<'login' | 'register'>(mode);
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [refCode, setRefCode] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTab(mode);
    setError(null);
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) setRefCode(ref.toUpperCase());
  }, [mode]);

  const submit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'login') {
        const res = await api.post<{ user: User }>('/api/auth/login', {
          identifier: identifier.trim(),
          password,
          rememberMe,
        });
        setUserDirect(res.user);
        await refreshBootstrap();
        showToast(L(lang, { fa: `خوش آمدید، ${res.user.name}`, en: `Welcome back, ${res.user.name}`, ar: `مرحبًا بعودتك، ${res.user.name}`, ru: `С возвращением, ${res.user.name}`, tr: `Tekrar hoş geldiniz, ${res.user.name}` }));
        navigate('/panel');
      } else {
        const res = await api.post<{ user: User }>('/api/auth/register', {
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          password,
          refCode: refCode.trim() || undefined,
          lang,
        });
        setUserDirect(res.user);
        await refreshBootstrap();
        showToast(L(lang, { fa: 'حساب شما ساخته شد', en: 'Account created', ar: 'تم إنشاء حسابك', ru: 'Аккаунт создан', tr: 'Hesabınız oluşturuldu' }));
        navigate('/panel');
      }
    } catch (err: unknown) {
      setError(localizeError(err, lang).message);
    } finally {
      setLoading(false);
    }
  };

  const isLogin = tab === 'login';
  const fid = (k: string) => `auth-${k}`;

  const benefits = [
    L(lang, { fa: 'تحویل آنی و خودکار، ۲۴ ساعته', en: 'Instant, automated delivery 24/7', ar: 'تسليم فوري وتلقائي على مدار الساعة', ru: 'Мгновенная автовыдача 24/7', tr: '7/24 anında otomatik teslimat' }),
    L(lang, { fa: 'پرداخت از کیف پول یا با امتیاز دعوت', en: 'Pay from your wallet or with referral points', ar: 'ادفع من المحفظة أو بنقاط الدعوة', ru: 'Оплата с кошелька или реферальными баллами', tr: 'Cüzdandan veya davet puanıyla öde' }),
    L(lang, { fa: 'قیمت زنده به افغانی (AFG) و دلار (USD)', en: 'Live prices in AFG and USD', ar: 'أسعار مباشرة بالأفغاني (AFG) والدولار (USD)', ru: 'Актуальные цены в AFG и USD', tr: 'AFG ve USD ile canlı fiyatlar' }),
    L(lang, { fa: 'بازگشت خودکار وجه اگر سفارش انجام نشود', en: 'Automatic refund if an order fails', ar: 'استرداد تلقائي إذا تعذّر تنفيذ الطلب', ru: 'Автовозврат, если заказ не выполнен', tr: 'Sipariş başarısız olursa otomatik iade' }),
  ];

  const showLabel = showPw
    ? L(lang, { fa: 'پنهان کردن رمز', en: 'Hide password', ar: 'إخفاء كلمة المرور', ru: 'Скрыть пароль', tr: 'Şifreyi gizle' })
    : L(lang, { fa: 'نمایش رمز', en: 'Show password', ar: 'إظهار كلمة المرور', ru: 'Показать пароль', tr: 'Şifreyi göster' });

  const passwordField = (label: string, autoComplete: 'current-password' | 'new-password', minLength?: number) => (
    <div class="field">
      <label for={fid('password')}>{label}</label>
      <div class="auth-pw-wrap">
        <input
          id={fid('password')}
          class="input"
          type={(showPw ? 'text' : 'password') as 'password'}
          dir="ltr"
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={password}
          onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
        />
        <button type="button" class="auth-pw-toggle" aria-pressed={showPw} onClick={() => setShowPw(!showPw)}>
          {showLabel}
        </button>
      </div>
    </div>
  );

  return (
    <div class="auth-page">
      <aside class="auth-brand-side">
        <button type="button" class="auth-brand-home" onClick={() => navigate('/')}>
          <span class="brand-mark">
            <BoltIcon size={20} />
          </span>
          <span class="auth-brand-name">{tr(lang, 'brand')}</span>
        </button>

        <div>
          <h2 class="auth-brand-title">{tr(lang, 'tagline')}</h2>
          <p class="auth-brand-lead">
            {L(lang, {
              fa: 'یک پنل برای رشد شبکه‌های اجتماعی، شماره مجازی، حساب‌های دیجیتال و کیف پول — با قیمت زنده به افغانی و دلار.',
              en: 'One dashboard for social media growth, virtual numbers, digital accounts and your wallet — with live AFG and USD pricing.',
              ar: 'لوحة واحدة لنمو حسابات التواصل الاجتماعي والأرقام الافتراضية والحسابات الرقمية ومحفظتك — بأسعار مباشرة بالأفغاني والدولار.',
              ru: 'Одна панель для продвижения в соцсетях, виртуальных номеров, цифровых аккаунтов и кошелька — с актуальными ценами в AFG и USD.',
              tr: 'Sosyal medya büyümesi, sanal numaralar, dijital hesaplar ve cüzdanın için tek panel — AFG ve USD canlı fiyatlarla.',
            })}
          </p>
          <ul class="auth-benefits" role="list">
            {benefits.map((txt) => (
              <li key={txt}>
                <span class="auth-benefit-icon" aria-hidden="true">
                  <CheckIcon size={14} />
                </span>
                <span>{txt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div class="auth-brand-foot">
          © <span class="ltr-num">{new Date().getFullYear()}</span> {tr(lang, 'brand')}
        </div>
      </aside>

      <main class="auth-form-side">
        <div class="auth-card">
          <div class="auth-card-top">
            <button type="button" class="auth-back" onClick={() => navigate('/')}>
              <span class="auth-back-arrow" aria-hidden="true">←</span>
              <span>{L(lang, { fa: 'صفحه اصلی', en: 'Home', ar: 'الرئيسية', ru: 'Главная', tr: 'Ana sayfa' })}</span>
            </button>
            <LangSwitcher />
          </div>

          <div class="auth-heading">
            <h1>
              {isLogin
                ? L(lang, { fa: 'خوش برگشتی', en: 'Welcome back', ar: 'مرحباً بعودتك', ru: 'С возвращением', tr: 'Tekrar hoş geldin' })
                : L(lang, { fa: 'حساب رایگانت را بساز', en: 'Create your free account', ar: 'أنشئ حسابك المجاني', ru: 'Создайте бесплатный аккаунт', tr: 'Ücretsiz hesabını oluştur' })}
            </h1>
            <p>
              {isLogin
                ? L(lang, { fa: 'با ایمیل یا شماره موبایل وارد شو.', en: 'Sign in with your email or phone number.', ar: 'سجّل الدخول ببريدك الإلكتروني أو رقم هاتفك.', ru: 'Войдите по email или номеру телефона.', tr: 'E-posta veya telefon numaranla giriş yap.' })
                : L(lang, { fa: 'کمتر از یک دقیقه طول می‌کشد.', en: 'It takes less than a minute.', ar: 'يستغرق أقل من دقيقة.', ru: 'Это займёт меньше минуты.', tr: 'Bir dakikadan kısa sürer.' })}
            </p>
          </div>

          <div class="seg-bar auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              class={`seg-btn ${isLogin ? 'active' : ''}`}
              onClick={() => {
                setTab('login');
                navigate('/login');
              }}
            >
              {tr(lang, 'sign_in')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              class={`seg-btn ${!isLogin ? 'active' : ''}`}
              onClick={() => {
                setTab('register');
                navigate('/register');
              }}
            >
              {tr(lang, 'sign_up')}
            </button>
          </div>

          <form onSubmit={submit}>
            {isLogin ? (
              <>
                <div class="field">
                  <label for={fid('identifier')}>{L(lang, { fa: 'ایمیل یا شماره موبایل', en: 'Email or phone number', ar: 'البريد الإلكتروني أو رقم الهاتف', ru: 'Email или номер телефона', tr: 'E-posta veya telefon numarası' })}</label>
                  <input
                    id={fid('identifier')}
                    class="input"
                    dir="ltr"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellcheck={false}
                    placeholder="you@example.com · +93…"
                    value={identifier}
                    onInput={(e) => setIdentifier((e.target as HTMLInputElement).value)}
                  />
                </div>
                {passwordField(L(lang, { fa: 'رمز عبور', en: 'Password', ar: 'كلمة المرور', ru: 'Пароль', tr: 'Şifre' }), 'current-password')}
                <label class="auth-check">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe((e.target as HTMLInputElement).checked)} />
                  <span>{L(lang, { fa: 'مرا به خاطر بسپار', en: 'Keep me signed in', ar: 'إبقني مسجّلاً', ru: 'Не выходить из аккаунта', tr: 'Oturumum açık kalsın' })}</span>
                </label>
              </>
            ) : (
              <>
                <div class="field">
                  <label for={fid('name')}>{L(lang, { fa: 'نام و نام خانوادگی', en: 'Full name', ar: 'الاسم الكامل', ru: 'Имя и фамилия', tr: 'Ad soyad' })}</label>
                  <input
                    id={fid('name')}
                    class="input"
                    required
                    autoComplete="name"
                    placeholder={L(lang, { fa: 'مثلاً احمد رحیمی', en: 'e.g. Alex Morgan', ar: 'مثلاً أحمد علي', ru: 'например, Алексей Морозов', tr: 'örn. Ahmet Yılmaz' })}
                    value={name}
                    onInput={(e) => setName((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label for={fid('email')}>{L(lang, { fa: 'ایمیل', en: 'Email', ar: 'البريد الإلكتروني', ru: 'Email', tr: 'E-posta' })}</label>
                  <input
                    id={fid('email')}
                    class="input"
                    type="email"
                    dir="ltr"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellcheck={false}
                    placeholder="you@example.com"
                    value={email}
                    onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label for={fid('phone')}>{L(lang, { fa: 'شماره موبایل (اگر ایمیل وارد کرده‌ای، اختیاری است)', en: 'Phone (optional if you entered an email)', ar: 'رقم الهاتف (اختياري إذا أدخلت بريداً إلكترونياً)', ru: 'Телефон (необязательно, если указан email)', tr: 'Telefon (e-posta girdiysen isteğe bağlı)' })}</label>
                  <input
                    id={fid('phone')}
                    class="input"
                    type="tel"
                    dir="ltr"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+93 700 000 000"
                    value={phone}
                    onInput={(e) => setPhone((e.target as HTMLInputElement).value)}
                  />
                </div>
                {passwordField(L(lang, { fa: 'رمز عبور (حداقل ۶ نویسه)', en: 'Password (at least 6 characters)', ar: 'كلمة المرور (6 أحرف على الأقل)', ru: 'Пароль (не менее 6 символов)', tr: 'Şifre (en az 6 karakter)' }), 'new-password', 6)}
                <div class="field">
                  <label for={fid('ref')}>{L(lang, { fa: 'کد دعوت (اختیاری)', en: 'Referral code (optional)', ar: 'رمز الدعوة (اختياري)', ru: 'Реферальный код (необязательно)', tr: 'Davet kodu (isteğe bağlı)' })}</label>
                  <input
                    id={fid('ref')}
                    class="input auth-code-input"
                    dir="ltr"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellcheck={false}
                    placeholder="A1B2C3D4"
                    value={refCode}
                    onInput={(e) => setRefCode((e.target as HTMLInputElement).value.toUpperCase())}
                  />
                </div>
              </>
            )}

            {error && (
              <div class="auth-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" class="btn btn-navy auth-submit" disabled={loading} aria-busy={loading}>
              {loading
                ? L(lang, { fa: 'لطفاً صبر کنید…', en: 'Please wait…', ar: 'يرجى الانتظار…', ru: 'Подождите…', tr: 'Lütfen bekleyin…' })
                : isLogin
                  ? tr(lang, 'sign_in')
                  : tr(lang, 'sign_up')}
            </button>

            <p class="auth-switch">
              {isLogin
                ? L(lang, { fa: 'حساب نداری؟', en: 'New to YekTap?', ar: 'جديد على YekTap؟', ru: 'Впервые в YekTap?', tr: 'YekTap’te yeni misin?' })
                : L(lang, { fa: 'قبلاً ثبت‌نام کرده‌ای؟', en: 'Already have an account?', ar: 'لديك حساب بالفعل؟', ru: 'Уже есть аккаунт?', tr: 'Zaten hesabın var mı?' })}{' '}
              <button
                type="button"
                class="auth-link"
                onClick={() => {
                  const next = isLogin ? 'register' : 'login';
                  setTab(next);
                  navigate(`/${next}`);
                }}
              >
                {isLogin ? tr(lang, 'sign_up') : tr(lang, 'sign_in')}
              </button>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
