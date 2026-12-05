import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr, L } from '../../i18n';
import { LangSwitcher } from './LangSwitcher';
import { setPageMeta } from '../../seo';
import { BrandMark, BrandName } from '../../components/brand/BrandMark';
import { HeroStage } from '../../components/brand/HeroStage';
import { ServiceArt, type ServiceArtId } from '../../components/brand/ServiceArt';
import {
  SunIcon,
  MoonIcon,
  PlatformIcon,
  ArrowUpRightIcon,
  ArrowEndIcon,
  ChevronDownIcon,
  LockIcon,
  WalletIcon,
  ShieldIcon,
} from '../../components/Icons';

export function LandingPage() {
  const { user, lang, theme, toggleTheme, navigate } = useStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const rtl = lang === 'fa';
  // Persian pages use their own digits and thousands separator; a leading "+" reads as "more than".
  const num = (v: string) => {
    if (!rtl) return v;
    const digits = '۰۱۲۳۴۵۶۷۸۹';
    const s = v.endsWith('+') ? `+${v.slice(0, -1)}` : v;
    return s.replace(/\d/g, (d) => digits[Number(d)]).replace(/,/g, '٬');
  };

  const metrics = [
    {
      val: num('3,000+'),
      lbl: L(lang, { fa: 'خدمت برای شبکه‌های اجتماعی', en: 'Social media services' }),
    },
    {
      val: num('198'),
      lbl: L(lang, { fa: 'کشور برای شماره مجازی', en: 'Countries for virtual numbers' }),
    },
    {
      val: num('68+'),
      lbl: L(lang, { fa: 'محصول دیجیتال با تحویل فوری', en: 'Digital products, delivered instantly' }),
    },
    {
      val: num('24/7'),
      lbl: L(lang, { fa: 'تحویل خودکار، شبانه‌روزی', en: 'Automatic delivery, around the clock' }),
    },
  ];

  const trust = [
    {
      icon: <LockIcon size={15} />,
      txt: L(lang, { fa: 'نیازی به نصب برنامه نیست', en: 'Nothing to install' }),
    },
    {
      icon: <ShieldIcon size={15} />,
      txt: L(lang, { fa: 'اگر سفارش انجام نشود، پولت برمی‌گردد', en: 'Your money back if an order fails' }),
    },
    {
      icon: <WalletIcon size={15} />,
      txt: L(lang, { fa: 'با دعوت دوستان امتیاز رایگان بگیر', en: 'Free points for inviting friends' }),
    },
  ];

  const steps: Array<{ title: string; desc: string; art: ServiceArtId; accent: string }> = [
    {
      art: 'account',
      accent: 'sky',
      title: L(lang, { fa: 'حساب بساز', en: 'Create your account' }),
      desc: L(lang, {
        fa: 'با حساب گوگل یا ایمیلت در کمتر از یک دقیقه ثبت‌نام کن؛ روی موبایل یا کامپیوتر.',
        en: 'Sign up with Google or your email in under a minute, on your phone or your computer.',
      }),
    },
    {
      art: 'wallet',
      accent: 'emerald',
      title: L(lang, { fa: 'کیف پولت را شارژ کن', en: 'Top up your wallet' }),
      desc: L(lang, {
        fa: 'با حساب‌پی، بایننس‌پی یا ارز دیجیتال پرداخت کن؛ یا با دعوت دوستان و کد هدیه امتیاز رایگان جمع کن.',
        en: 'Pay with HesabPay, Binance Pay or crypto, or collect free points from invites and gift codes.',
      }),
    },
    {
      art: 'delivery',
      accent: 'violet',
      title: L(lang, { fa: 'سفارش بده، فوری تحویل بگیر', en: 'Order and receive it instantly' }),
      desc: L(lang, {
        fa: 'کد پیامک، اطلاعات ورود حساب یا روند پیشرفت سفارشت، همین که آماده شود در پنل نمایش داده می‌شود.',
        en: 'Your SMS code, account login or order progress appears in your panel the moment it’s ready.',
      }),
    },
  ];

  const faqs = [
    {
      q: L(lang, { fa: 'کیف پول گلیم را چطور شارژ کنم؟', en: 'How do I top up my Gelim wallet?' }),
      a: L(lang, {
        fa: 'در بخش کیف پول یکی از این روش‌ها را انتخاب کن: حساب‌پی، بایننس‌پی، یا تتر و یواس‌دی‌سی روی شبکهٔ بایننس اسمارت‌چین. داخل تلگرام با استارز تلگرام هم می‌توانی پرداخت کنی. بعد از ثبت شناسهٔ تراکنش، پرداخت خودکار بررسی و به موجودی‌ات اضافه می‌شود.',
        en: 'Open Wallet and pick HesabPay, Binance Pay, or USDT/USDC on BNB Smart Chain (BEP20). Inside Telegram you can also pay with Telegram Stars. Once you submit the transaction ID, we check the payment and add it to your balance automatically.',
      }),
    },
    {
      q: L(lang, { fa: 'بدون شارژ کیف پول هم می‌توانم سفارش بدهم؟', en: 'Can I order without topping up?' }),
      a: L(lang, {
        fa: 'بله. با فرستادن لینک دعوت برای دوستانت یا واردکردن کد هدیه امتیاز جمع کن و شماره مجازی یا خدمات شبکه‌های اجتماعی را با همان امتیاز بخر.',
        en: 'Yes. Collect points by sharing your invite link or redeeming gift codes, then use them to pay for virtual numbers or social media services.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر پیامکی به شماره مجازی نیاید چه می‌شود؟', en: 'What if the virtual number never gets an SMS?' }),
      a: L(lang, {
        fa: 'تا وقتی کدی نرسیده، می‌توانی شماره را از بخش سفارش‌ها لغو کنی؛ پول یا امتیازت همان لحظه برمی‌گردد.',
        en: 'As long as no code has arrived, you can cancel the number from Orders and your money or points come back right away.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر سفارشم انجام نشود، پولم چه می‌شود؟', en: 'What happens to my money if an order fails?' }),
      a: L(lang, {
        fa: 'اگر سفارش انجام نشود، مبلغ خودکار به کیف پولت برمی‌گردد. اگر سفارش شبکه‌های اجتماعی فقط بخشی انجام شود، هزینهٔ بخش انجام‌نشده را پس می‌گیری.',
        en: 'If an order can’t be completed, the money goes straight back to your wallet. If a social media order is only partly delivered, you get back the cost of the undelivered part.',
      }),
    },
    {
      q: L(lang, { fa: 'خدمات «به‌زودی» کی فعال می‌شوند؟', en: 'When will the “Soon” services open?' }),
      a: L(lang, {
        fa: 'در حال آماده‌کردن اشتراک‌های ویژه و شارژ سیم‌کارت هستیم. روزی که فعال شوند، در پنل خبرت می‌کنیم.',
        en: 'We’re finishing the setup for premium subscriptions and SIM top-ups. You’ll get a notification in your panel the day they go live.',
      }),
    },
  ];

  const ctaTarget = user ? '/panel' : '/login';
  const rootRef = useRef<HTMLDivElement>(null);

  // Scroll-reveal: one short fade-up per block; content stays visible without JS/IO.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    root.classList.add('reveal-ready');
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    root.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // SEO: title ≤ 60 chars with the core keywords; description ≤ 160 chars leading with the slogan.
  useEffect(() => {
    setPageMeta(lang, {
      title: L(lang, {
        fa: 'گلیم | شماره مجازی، رشد شبکه‌های اجتماعی و حساب‌های دیجیتال',
        en: 'Gelim — Virtual Numbers, Social Growth & Digital Accounts',
      }),
      description: L(lang, {
        fa: 'گلیمی به وسعت دنیای دیجیتال: شماره مجازی در ۱۹۸ کشور، رشد شبکه‌های اجتماعی و تحویل فوری حساب‌های ویژه. پرداخت با حساب‌پی یا ارز دیجیتال.',
        en: 'A Gelim as wide as the digital world: virtual numbers in 198 countries, social media growth and instant premium accounts. Pay with HesabPay or crypto.',
      }),
    });
  }, [lang]);

  // "Your Gelim, / now as wide as the digital world." — the clause after the last comma/dash carries the accent.
  const h1 = tr(lang, 'hero_h1');
  const cut = [...h1.matchAll(/[,،؛—]/g)].pop()?.index ?? -1;
  const h1Lead = cut > 0 ? h1.slice(0, cut + 1) : h1;
  const h1Accent = cut > 0 ? h1.slice(cut + 1).trim() : '';
  // Plus Jakarta leaves a wide gap before punctuation at display sizes; pull each mark in.
  const tightPunct = (text: string) =>
    text.split(/([.,،!?]+)/).map((part, i) => (i % 2 ? <span key={i} class="lp-punct">{part}</span> : part));

  // Live services first, so "Soon" cards never sit between live ones.
  const services = [...SERVICE_REGISTRY].sort((a, b) => Number(a.soon) - Number(b.soon));

  const botUrl = 'https://t.me/YekTapbot';
  const telegramLabel = L(lang, { fa: 'ربات تلگرام', en: 'Telegram bot' });

  return (
    <div class="landing-page" ref={rootRef}>
      <a class="landing-skip" href="#main">
        {L(lang, { fa: 'رفتن به محتوا', en: 'Skip to content' })}
      </a>
      <div class="lp-wash" aria-hidden="true" />

      <header class="lp-header">
        <div class="lp-header-bar">
          <a
            href="/"
            class="lp-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <BrandMark class="lp-brand-icon" size={36} />
            <BrandName class="lp-brand-name" lang={lang} text={tr(lang, 'brand')} height={18} />
            <span class="lp-brand-tag">{tr(lang, 'brand_sub')}</span>
          </a>

          <div class="lp-header-actions">
            <nav class="lp-nav" aria-label={L(lang, { fa: 'بخش‌های صفحه', en: 'Page sections' })}>
              <a href="#services">{tr(lang, 'services_nav')}</a>
              <a href="#faq">{tr(lang, 'faq_nav')}</a>
            </nav>
            <LangSwitcher />
            <button
              type="button"
              class="lp-icon-btn"
              aria-label={theme === 'dark' ? L(lang, { fa: 'حالت روشن', en: 'Light mode' }) : L(lang, { fa: 'حالت تیره', en: 'Dark mode' })}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
            <button type="button" class="lp-header-cta" onClick={() => navigate(ctaTarget)}>
              {user ? tr(lang, 'open_panel') : tr(lang, 'auth_cta')}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section class="lp-hero" aria-labelledby="landing-hero-title">
          {/* The old proverb, struck out — the headline below is the new rule. */}
          <p class="lp-eyebrow lp-proverb">
            <span class="lp-eyebrow-rule" aria-hidden="true" />
            <s>{tr(lang, 'hero_eyebrow')}</s>
            <span class="lp-eyebrow-rule" aria-hidden="true" />
          </p>

          <h1 id="landing-hero-title" class="lp-hero-title">
            <span>{tightPunct(h1Lead)}</span>
            {h1Accent && <span class="lp-hero-accent">{tightPunct(h1Accent)}</span>}
          </h1>

          <p class="lp-hero-lead">{tr(lang, 'hero_p')}</p>

          <div class="lp-cta-row">
            <button type="button" class="lp-cta is-primary" onClick={() => navigate(ctaTarget)}>
              <span>{user ? tr(lang, 'open_panel') : tr(lang, 'auth_cta')}</span>
              <ArrowEndIcon size={17} />
            </button>
            <a class="lp-cta is-secondary" href={botUrl} target="_blank" rel="noopener noreferrer">
              <span class="lp-tg" aria-hidden="true"><PlatformIcon id="telegram" size={18} /></span>
              <span>{telegramLabel}</span>
            </a>
          </div>

          <ul class="lp-assurances" role="list">
            {trust.map((t) => (
              <li key={t.txt}>
                {t.icon}
                <span>{t.txt}</span>
              </li>
            ))}
          </ul>

          <HeroStage lang={lang} num={num} />
        </section>

        {/* ---------- Numbers ---------- */}
        <section class="lp-wrap" aria-label={L(lang, { fa: 'گلیم در یک نگاه', en: 'Gelim at a glance' })} data-reveal>
          <dl class="lp-stats">
            {metrics.map((m) => (
              <div key={m.val} class="lp-stat">
                <dt>{m.lbl}</dt>
                <dd dir={rtl ? undefined : 'ltr'}>{m.val}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ---------- Services ---------- */}
        <section id="services" class="lp-section lp-wrap weave-field" aria-labelledby="landing-services-title">
          <div class="lp-head" data-reveal>
            <p class="lp-kicker">{tr(lang, 'showcase_eyebrow')}</p>
            <h2 id="landing-services-title">{tightPunct(tr(lang, 'showcase_h2'))}</h2>
            <p>{tr(lang, 'showcase_sub')}</p>
          </div>

          <ul class="lp-cards" role="list" data-reveal>
            {services.map((svc, i) => {
              const items = svc.previewItems(lang);
              return (
                <li key={svc.id} class={`lp-card-cell ${i < 2 ? 'is-wide' : ''}`}>
                  <button
                    type="button"
                    class={`lp-card tint-${svc.accent} ${svc.soon ? 'is-soon' : ''}`}
                    disabled={svc.soon}
                    onClick={() => navigate(user ? svc.route : '/register')}
                  >
                    <span class="lp-card-top">
                      <span class={`lp-card-icon accent-${svc.accent}`}>
                        <ServiceArt id={svc.id} size={36} />
                      </span>
                    </span>
                    <span class="lp-card-title">{svc.title(lang)}</span>
                    <span class="lp-card-desc">{svc.soon ? svc.soonNote?.(lang) : svc.shortDesc(lang)}</span>
                    <span class="lp-card-chips">
                      {items.slice(0, 3).map((it) => (
                        <span key={it} class="lp-chip">{it}</span>
                      ))}
                      {items.length > 3 && (
                        <span class="lp-chip lp-chip-more">{num(`${items.length - 3}+`)}</span>
                      )}
                    </span>
                    <span class="lp-card-foot">
                      <span class="lp-card-meta">{svc.metaTag(lang)}</span>
                      {svc.soon ? (
                        <span class="badge badge-soon">{tr(lang, 'soon')}</span>
                      ) : (
                        <span class="lp-card-go">
                          {tr(lang, 'view_service')}
                          <ArrowUpRightIcon size={14} />
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how" class="lp-section lp-wrap" aria-labelledby="landing-how-title">
          <div class="lp-head" data-reveal>
            <p class="lp-kicker">{tr(lang, 'how_nav')}</p>
            <h2 id="landing-how-title">
              {tightPunct(L(lang, {
                fa: 'از ثبت‌نام تا اولین سفارش، در چند دقیقه.',
                en: 'From sign-up to first order in minutes.',
              }))}
            </h2>
          </div>
          <ol class="lp-steps" role="list" data-reveal>
            {steps.map((st, i) => (
              <li key={st.title} class="lp-step">
                <span class="lp-step-head">
                  <span class="lp-step-num" aria-hidden="true">{num(String(i + 1))}</span>
                  <span class={`lp-step-art accent-${st.accent}`} aria-hidden="true">
                    <ServiceArt id={st.art} size={30} />
                  </span>
                </span>
                <h3>{st.title}</h3>
                <p>{st.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" class="lp-section lp-wrap lp-faq-wrap" aria-labelledby="landing-faq-title">
          <div class="lp-head" data-reveal>
            <p class="lp-kicker">{tr(lang, 'faq_nav')}</p>
            <h2 id="landing-faq-title">
              {L(lang, { fa: 'پیش از شروع، این‌ها را بدان', en: 'Good to know before you start' })}
            </h2>
          </div>
          <div class="lp-faq" data-reveal>
            {faqs.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={idx} class={`lp-faq-item ${open ? 'is-open' : ''}`}>
                  <h3 class="lp-faq-h">
                    <button
                      type="button"
                      class="lp-faq-q"
                      id={`faq-q-${idx}`}
                      aria-expanded={open}
                      aria-controls={`faq-a-${idx}`}
                      onClick={() => setOpenFaq(open ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <span class="lp-faq-toggle" aria-hidden="true">
                        <ChevronDownIcon size={16} />
                      </span>
                    </button>
                  </h3>
                  {open && (
                    <div class="lp-faq-a" id={`faq-a-${idx}`} role="region" aria-labelledby={`faq-q-${idx}`}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ---------- Contact footer ---------- */}
      <footer class="lp-footer">
        <div class="lp-wrap">
          <div class="lp-contact weave-field" data-reveal>
            <div class="lp-contact-id">
              <h2>
                {user
                  ? L(lang, { fa: 'از همان‌جا که بودی ادامه بده', en: 'Pick up where you left off' })
                  : tr(lang, 'slogan_wide')}
              </h2>
              <p>
                {L(lang, {
                  fa: 'حساب رایگان در کمتر از یک دقیقه ساخته می‌شود؛ هر وقت آماده بودی کیف پولت را شارژ کن.',
                  en: 'Your free account takes less than a minute. Top up whenever you’re ready.',
                })}
              </p>
            </div>
            <div class="lp-contact-links">
              <button type="button" class="lp-cta is-primary" onClick={() => navigate(ctaTarget)}>
                <span>{user ? tr(lang, 'open_panel') : tr(lang, 'auth_cta')}</span>
                <ArrowEndIcon size={17} />
              </button>
              <a class="lp-cta is-secondary" href={botUrl} target="_blank" rel="noopener noreferrer">
                <span class="lp-tg" aria-hidden="true"><PlatformIcon id="telegram" size={18} /></span>
                <span>{telegramLabel}</span>
              </a>
            </div>
          </div>

          <div class="lp-footer-bottom">
            <span class="lp-footer-brand">
              <BrandMark size={24} />
              <BrandName class="lp-footer-name" lang={lang} text={tr(lang, 'brand')} height={14} />
              <span>{tr(lang, 'tagline')}</span>
            </span>
            <span>
              © {num(String(new Date().getFullYear()))} {tr(lang, 'brand')}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
