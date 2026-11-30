import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L } from '../../i18n';
import type { User } from '../../types';
import { BoltIcon, GlobeIcon, CheckIcon } from '../../components/Icons';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { lang, setLang, navigate, refreshBootstrap, setUserDirect, showToast } = useStore();
  const isFa = lang === 'fa';

  const [tab, setTab] = useState<'login' | 'register'>(mode);
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [refCode, setRefCode] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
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
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div class="auth-page">
      <div class="auth-brand-side">
        <button
          type="button"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', border: 'none', background: 'transparent', color: '#fff', width: 'fit-content' }}
          onClick={() => navigate('/')}
        >
          <span class="brand-mark">
            <BoltIcon size={20} />
          </span>
          <span style={{ fontSize: '20px', fontWeight: 900 }}>{tr(lang, 'brand')}</span>
        </button>

        <div>
          <h1 style={{ fontSize: '34px', fontWeight: 900, lineHeight: 1.3, margin: '0 0 14px' }}>
            {tr(lang, 'tagline')}
          </h1>
          <p style={{ color: 'rgba(248, 250, 252, 0.78)', fontSize: '15px', lineHeight: 1.8, margin: '0 0 24px', maxWidth: '420px' }}>
            {L(lang, { fa: 'پنل کامل خدمات شبکه‌های اجتماعی، شماره مجازی و ابزارهای دیجیتال با قیمت‌گذاری زنده به افغانی و دلار.', en: 'Your all-in-one dashboard for Social Media growth, Virtual Numbers, Wallet top-ups, and Referral Points.', ar: 'لوحتك الشاملة لنمو وسائل التواصل الاجتماعي والأرقام الافتراضية وشحن المحفظة ونقاط الإحالة.', ru: 'Единая панель для продвижения в соцсетях, виртуальных номеров, пополнения кошелька и реферальных баллов.', tr: 'Sosyal medya büyümesi, sanal numaralar, cüzdan yükleme ve davet puanları için hepsi bir arada panel.' })}
          </p>
          <div class="list-stack" style={{ gap: '10px' }}>
            {[
              L(lang, { fa: 'تحویل آنی و خودکار ۲۴ ساعته', en: 'Instant 24/7 automated fulfillment', ar: 'تنفيذ فوري وتلقائي على مدار الساعة', ru: 'Мгновенное автоматическое выполнение 24/7', tr: '7/24 anında otomatik teslimat' }),
              L(lang, { fa: 'پرداخت از کیف پول یا امتیاز دعوت رایگان', en: 'Pay via Wallet or free Referral Points', ar: 'ادفع من المحفظة أو بنقاط الإحالة المجانية', ru: 'Оплата с кошелька или бесплатными реферальными баллами', tr: 'Cüzdanla veya ücretsiz davet puanlarıyla ödeyin' }),
              L(lang, { fa: 'پشتیبانی کامل از افغانی (AFG) و دلار (USD)', en: 'Live AFG & USD currency switching', ar: 'تبديل مباشر بين الأفغاني (AFG) والدولار (USD)', ru: 'Переключение валют AFG и USD в реальном времени', tr: 'Canlı AFG ve USD para birimi geçişi' }),
            ].map((txt) => (
              <div key={txt} style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '13.5px', fontWeight: 600 }}>
                <span style={{ color: '#38bdf8', display: 'inline-flex' }}>
                  <CheckIcon size={16} />
                </span>
                <span>{txt}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ fontSize: '12px', color: 'rgba(248, 250, 252, 0.55)' }}>
          © {new Date().getFullYear()} {tr(lang, 'brand')}
        </div>
      </div>

      <main class="auth-form-side">
        <div class="auth-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/')}>
              {L(lang, { fa: 'صفحه اصلی', en: 'Home', ar: 'الرئيسية', ru: 'Главная', tr: 'Ana sayfa' })}
            </button>
            <button type="button" class="pill-control" onClick={() => setLang(isFa ? 'en' : 'fa')}>
              <GlobeIcon size={14} />
              <span>{isFa ? 'EN' : 'فارسی'}</span>
            </button>
          </div>

          <div class="seg-bar" style={{ width: '100%' }}>
            <button
              type="button"
              class={`seg-btn ${tab === 'login' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setTab('login');
                navigate('/login');
              }}
            >
              {tr(lang, 'sign_in')}
            </button>
            <button
              type="button"
              class={`seg-btn ${tab === 'register' ? 'active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => {
                setTab('register');
                navigate('/register');
              }}
            >
              {tr(lang, 'sign_up')}
            </button>
          </div>

          <form onSubmit={submit}>
            {tab === 'login' ? (
              <>
                <div class="field">
                  <label>{L(lang, { fa: 'ایمیل یا شماره موبایل', en: 'Email or Phone Number', ar: 'البريد الإلكتروني أو رقم الهاتف', ru: 'Email или номер телефона', tr: 'E-posta veya telefon numarası' })}</label>
                  <input
                    class="input"
                    dir="ltr"
                    required
                    placeholder="you@example.com or +937..."
                    value={identifier}
                    onInput={(e) => setIdentifier((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>{L(lang, { fa: 'رمز عبور', en: 'Password', ar: 'كلمة المرور', ru: 'Пароль', tr: 'Şifre' })}</label>
                  <input
                    class="input"
                    type="password"
                    dir="ltr"
                    required
                    value={password}
                    onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                  />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', marginBottom: '14px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe((e.target as HTMLInputElement).checked)} />
                  <span>{L(lang, { fa: 'مرا به خاطر بسپار', en: 'Remember me', ar: 'تذكرني', ru: 'Запомнить меня', tr: 'Beni hatırla' })}</span>
                </label>
              </>
            ) : (
              <>
                <div class="field">
                  <label>{L(lang, { fa: 'نام کامل', en: 'Full Name', ar: 'الاسم الكامل', ru: 'Полное имя', tr: 'Ad soyad' })}</label>
                  <input
                    class="input"
                    required
                    placeholder={L(lang, { fa: 'مثلاً احمد رحیمی', en: 'e.g. Alex Morgan', ar: 'مثلًا أحمد علي', ru: 'например, Алексей Морозов', tr: 'örn. Ahmet Yılmaz' })}
                    value={name}
                    onInput={(e) => setName((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>{L(lang, { fa: 'ایمیل (یا موبایل)', en: 'Email', ar: 'البريد الإلكتروني', ru: 'Email', tr: 'E-posta' })}</label>
                  <input
                    class="input"
                    type="email"
                    dir="ltr"
                    placeholder="you@example.com"
                    value={email}
                    onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>{L(lang, { fa: 'شماره موبایل (اختیاری)', en: 'Phone (optional if email provided)', ar: 'رقم الهاتف (اختياري عند إدخال البريد الإلكتروني)', ru: 'Телефон (необязательно, если указан email)', tr: 'Telefon (e-posta girildiyse isteğe bağlı)' })}</label>
                  <input
                    class="input"
                    dir="ltr"
                    placeholder="+93700000000"
                    value={phone}
                    onInput={(e) => setPhone((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>{L(lang, { fa: 'رمز عبور (حداقل ۶ کاراکتر)', en: 'Password (min 6 chars)', ar: 'كلمة المرور (6 أحرف على الأقل)', ru: 'Пароль (минимум 6 символов)', tr: 'Şifre (en az 6 karakter)' })}</label>
                  <input
                    class="input"
                    type="password"
                    dir="ltr"
                    required
                    minLength={6}
                    value={password}
                    onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
                  />
                </div>
                <div class="field">
                  <label>{L(lang, { fa: 'کد دعوت (اختیاری)', en: 'Referral Code (optional)', ar: 'رمز الدعوة (اختياري)', ru: 'Реферальный код (необязательно)', tr: 'Davet kodu (isteğe bağlı)' })}</label>
                  <input
                    class="input"
                    dir="ltr"
                    placeholder="e.g. A1B2C3D4"
                    value={refCode}
                    onInput={(e) => setRefCode((e.target as HTMLInputElement).value.toUpperCase())}
                  />
                </div>
              </>
            )}

            {error && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  marginBottom: '12px',
                }}
              >
                {error}
              </div>
            )}

            <button type="submit" class="btn btn-navy" disabled={loading} style={{ width: '100%', height: '44px' }}>
              {loading
                ? L(lang, { fa: 'لطفاً صبر کنید…', en: 'Please wait…', ar: 'يرجى الانتظار…', ru: 'Пожалуйста, подождите…', tr: 'Lütfen bekleyin…' })
                : tab === 'login'
                  ? tr(lang, 'sign_in')
                  : tr(lang, 'sign_up')}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

