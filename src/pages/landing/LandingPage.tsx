import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr } from '../../i18n';
import {
  BoltIcon,
  SunIcon,
  MoonIcon,
  GlobeIcon,
  ServiceCategoryIcon,
  ChevronDownIcon,
  ArrowUpRightIcon,
  CheckIcon,
} from '../../components/Icons';

export function LandingPage() {
  const { user, lang, theme, setLang, toggleTheme, navigate } = useStore();
  const [selectedId, setSelectedId] = useState(SERVICE_REGISTRY[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const selectedSvc = SERVICE_REGISTRY.find((s) => s.id === selectedId) || SERVICE_REGISTRY[0];
  const isFa = lang === 'fa';

  const metrics = [
    { val: isFa ? '+۳٬۰۰۰' : '3,000+', lbl: isFa ? 'سرویس شبکه‌های اجتماعی' : 'Social Media Services' },
    { val: isFa ? '۱۹۸ کشور' : '198 Countries', lbl: isFa ? 'شماره مجازی و +۶۰۰ اپ' : 'Virtual Numbers & 600+ Apps' },
    { val: isFa ? 'افغانی / دلار' : 'AFG & USD', lbl: isFa ? 'قیمت‌گذاری زنده و شفاف' : 'Live Dual-Currency Pricing' },
    { val: '24/7', lbl: isFa ? 'تحویل آنی و خودکار' : 'Instant Automated Delivery' },
  ];

  const steps = isFa
    ? [
        { num: '۱', title: 'حساب بساز و وارد پنل شو', desc: 'در کمتر از ۳۰ ثانیه با ایمیل یا شماره موبایل ثبت‌نام کن. بدون نیاز به اپلیکیشن جداگانه.' },
        { num: '۲', title: 'کیف پول را شارژ کن یا امتیاز بگیر', desc: 'با بایننس‌پی، تتر BEP20 یا کد هدیه و دعوت دوستان موجودی بگیر و سفارش ثبت کن.' },
        { num: '۳', title: 'سرویس دلخواهت را آنی دریافت کن', desc: 'کد OTP شماره مجازی یا رشد شبکه‌های اجتماعی به‌صورت لحظه‌ای در پنل نمایش داده می‌شود.' },
      ]
    : [
        { num: '1', title: 'Create your account', desc: 'Sign up in 30 seconds with Email or Phone — works seamlessly on desktop and mobile web.' },
        { num: '2', title: 'Top up or earn points', desc: 'Fund your wallet via Binance Pay, USDT/USDC BEP20, gift codes, or free Referral Points.' },
        { num: '3', title: 'Instant automated delivery', desc: 'Receive live OTP codes or track Social Media growth orders directly inside your panel.' },
      ];

  const faqs = isFa
    ? [
        { q: 'چگونه کیف پول یک‌تپ را شارژ کنم؟', a: 'از بخش کیف پول می‌توانید با Binance Pay یا تتر/USDC شبکه BEP20 پرداخت کنید؛ سیستم پس از ثبت شناسه تراکنش به‌صورت خودکار تایید و شارژ می‌کند.' },
        { q: 'آیا بدون شارژ کیف پول هم می‌توانم سفارش بدهم؟', a: 'بله! با اشتراک‌گذاری لینک دعوت خود یا اعمال کدهای هدیه، امتیاز دریافت می‌کنید و می‌توانید مستقیماً با امتیاز دعوت، شماره مجازی یا خدمات شبکه‌های اجتماعی بخرید.' },
        { q: 'سرویس‌هایی که برچسب «به‌زودی» دارند چه زمانی فعال می‌شوند؟', a: 'اشتراک پریمیوم، حساب‌های دیجیتال و افزودن کردیت سیم‌کارت در حال اتصال نهایی به درگاه‌ها هستند و به محض فعال‌سازی از طریق اعلان پنل اطلاع‌رسانی می‌شوند.' },
        { q: 'اگر شماره مجازی پیامک دریافت نکند چه می‌شود؟', a: 'با یک کلیک سفارش را لغو کنید تا مبلغ یا امتیاز شما به‌صورت خودکار و فوری به حساب بازگردد.' },
      ]
    : [
        { q: 'How do I top up my YekTap wallet?', a: 'Open the Wallet tab and choose Binance Pay, USDT BEP20, or USDC BEP20. Once you submit your TxID or Order ID, our verifier credits your wallet automatically.' },
        { q: 'Can I place orders without depositing money?', a: 'Yes! Share your referral link or redeem gift codes to collect Referral Points and pay for both Social Media and Virtual Numbers directly with points.' },
        { q: 'When do "Soon" categories launch?', a: 'Premium Subscriptions, Digital Accounts, and SIM Credit Top-Up are queued for activation and will appear live in your panel with an in-app notification.' },
        { q: 'What if a virtual number does not receive an SMS?', a: 'Cancel the activation with one click in Orders and your wallet balance or referral points are refunded instantly.' },
      ];

  return (
    <div class="landing-page">
      <header class="landing-header">
        <div class="landing-header-inner">
          <a
            href="/"
            style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span class="brand-mark">
              <BoltIcon size={20} />
            </span>
            <span>
              <span class="brand-title">{tr(lang, 'brand')}</span>
              <span class="brand-sub">{tr(lang, 'brand_sub')}</span>
            </span>
          </a>

          <nav class="landing-nav" aria-label="Landing sections">
            <a href="#services">{tr(lang, 'services_nav')}</a>
            <a href="#how">{tr(lang, 'how_nav')}</a>
            <a href="#faq">{tr(lang, 'faq_nav')}</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" class="pill-control" onClick={() => setLang(isFa ? 'en' : 'fa')}>
              <GlobeIcon size={14} />
              <span>{isFa ? 'EN' : 'فارسی'}</span>
            </button>
            <button type="button" class="icon-btn" aria-label="Toggle theme" onClick={toggleTheme}>
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
            <button
              type="button"
              class="landing-cta-dark"
              onClick={() => navigate(user ? '/panel' : '/login')}
            >
              <span>{tr(lang, 'open_panel')}</span>
              <ArrowUpRightIcon size={15} />
            </button>
          </div>
        </div>
      </header>

      <main>
      <section class="landing-hero">
        <div class="eyebrow-pill">
          <BoltIcon size={13} />
          <span>{tr(lang, 'hero_eyebrow')}</span>
        </div>

        <h1>{tr(lang, 'hero_h1')}</h1>
        <p>{tr(lang, 'hero_p')}</p>

        <div class="landing-hero-actions">
          <button
            type="button"
            class="landing-cta-dark"
            style={{ minHeight: '46px', padding: '0 24px', fontSize: '14.5px' }}
            onClick={() => navigate(user ? '/panel' : '/login')}
          >
            <span>{tr(lang, 'hero_cta_primary')}</span>
            <ArrowUpRightIcon size={16} />
          </button>
          <button
            type="button"
            class="landing-cta-soft"
            onClick={() => navigate(user ? '/panel' : '/register')}
          >
            {user ? (isFa ? 'رفتن به سفارش‌ها' : 'Go to Orders') : tr(lang, 'hero_cta_secondary')}
          </button>
        </div>

        <div class="landing-metrics">
          {metrics.map((m) => (
            <div key={m.lbl} class="landing-metric-card">
              <div class="landing-metric-val">{m.val}</div>
              <div class="landing-metric-lbl">{m.lbl}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="services" class="landing-section">
        <div class="landing-section-head">
          <div class="eyebrow-pill" style={{ marginBottom: '12px' }}>
            {tr(lang, 'showcase_eyebrow')}
          </div>
          <h2>{tr(lang, 'showcase_h2')}</h2>
          <p>{tr(lang, 'showcase_sub')}</p>
        </div>

        <div class="landing-cat-grid">
          {SERVICE_REGISTRY.map((svc) => (
            <button
              key={svc.id}
              type="button"
              class={`landing-cat-card ${selectedId === svc.id ? 'selected' : ''}`}
              onClick={() => setSelectedId(svc.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span class={`svc-icon-box accent-${svc.accent}`}>
                  <ServiceCategoryIcon id={svc.id} size={22} />
                </span>
                <span class={`badge ${svc.soon ? 'badge-soon' : 'badge-live'}`}>
                  {svc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
                </span>
              </div>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 900, marginBottom: '4px' }}>{svc.title(lang)}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', lineHeight: 1.6 }}>{svc.shortDesc(lang)}</div>
              </div>
            </button>
          ))}
        </div>

        <div class="landing-preview-drawer">
          <div style={{ flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <strong style={{ fontSize: '17px' }}>{selectedSvc.title(lang)}</strong>
              <span class={`badge ${selectedSvc.soon ? 'badge-soon' : 'badge-live'}`}>
                {selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
              </span>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '13.5px', color: 'var(--ink-2)' }}>
              {selectedSvc.soon ? selectedSvc.soonNote?.(lang) : selectedSvc.shortDesc(lang)}
            </p>
            <div class="chip-strip" style={{ marginBottom: 0 }}>
              {selectedSvc.previewItems(lang).map((item) => (
                <span key={item} class="badge badge-muted" style={{ padding: '6px 11px', fontSize: '12px' }}>
                  <CheckIcon size={12} />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          </div>

          <button
            type="button"
            class="landing-cta-dark"
            disabled={selectedSvc.soon}
            style={{ opacity: selectedSvc.soon ? 0.6 : 1 }}
            onClick={() => navigate(user ? selectedSvc.route : '/register')}
          >
            <span>{selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'view_service')}</span>
            {!selectedSvc.soon && <ArrowUpRightIcon size={15} />}
          </button>
        </div>
      </section>

      <section id="how" class="landing-section">
        <div class="landing-section-head">
          <h2>{tr(lang, 'how_nav')}</h2>
          <p>{isFa ? 'تنها سه قدم ساده تا دریافت سرویس دیجیتال مورد نظرت.' : 'Three simple steps from sign-up to instant delivery.'}</p>
        </div>
        <div class="steps-grid">
          {steps.map((st) => (
            <div key={st.num} class="card">
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'var(--sky-100)',
                  color: 'var(--sky-600)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 900,
                  marginBottom: '12px',
                }}
              >
                {st.num}
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 800 }}>{st.title}</h3>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-3)', lineHeight: 1.7 }}>{st.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" class="landing-section">
        <div class="landing-section-head">
          <h2>{tr(lang, 'faq_nav')}</h2>
        </div>
        <div class="faq-list">
          {faqs.map((item, idx) => (
            <div key={idx} class="faq-item">
              <button
                type="button"
                class="faq-q"
                aria-expanded={openFaq === idx}
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              >
                <span>{item.q}</span>
                <span style={{ transform: openFaq === idx ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s ease' }}>
                  <ChevronDownIcon size={16} />
                </span>
              </button>
              {openFaq === idx && <div class="faq-a">{item.a}</div>}
            </div>
          ))}
        </div>
      </section>
      </main>

      <footer class="landing-footer">
        <div class="landing-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span class="brand-mark" style={{ width: '32px', height: '32px', borderRadius: '10px' }}>
              <BoltIcon size={16} />
            </span>
            <div>
              <strong>{tr(lang, 'brand')}</strong>
              <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>{tr(lang, 'tagline')}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '16px', fontSize: '13px', color: 'var(--ink-3)' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/login')}>
              {tr(lang, 'sign_in')}
            </button>
            <button type="button" class="btn btn-navy btn-sm" onClick={() => navigate('/register')}>
              {tr(lang, 'sign_up')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

