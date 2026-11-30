import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr, L } from '../../i18n';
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
    { val: L(lang, { fa: '+۳٬۰۰۰', en: '3,000+', ar: '+3,000', ru: '3000+', tr: '3.000+' }), lbl: L(lang, { fa: 'سرویس شبکه‌های اجتماعی', en: 'Social Media Services', ar: 'خدمة لوسائل التواصل الاجتماعي', ru: 'Услуг для соцсетей', tr: 'Sosyal medya hizmeti' }) },
    { val: L(lang, { fa: '۱۹۸ کشور', en: '198 Countries', ar: '198 دولة', ru: '198 стран', tr: '198 ülke' }), lbl: L(lang, { fa: 'شماره مجازی و +۶۰۰ اپ', en: 'Virtual Numbers & 600+ Apps', ar: 'أرقام افتراضية وأكثر من 600 تطبيق', ru: 'Виртуальные номера и 600+ приложений', tr: 'Sanal numaralar ve 600+ uygulama' }) },
    { val: L(lang, { fa: 'افغانی / دلار', en: 'AFG & USD', ar: 'أفغاني / دولار', ru: 'AFG и USD', tr: 'AFG ve USD' }), lbl: L(lang, { fa: 'قیمت‌گذاری زنده و شفاف', en: 'Live Dual-Currency Pricing', ar: 'أسعار مباشرة بعملتين', ru: 'Актуальные цены в двух валютах', tr: 'Canlı çift para birimli fiyatlar' }) },
    { val: '24/7', lbl: L(lang, { fa: 'تحویل آنی و خودکار', en: 'Instant Automated Delivery', ar: 'تسليم فوري وتلقائي', ru: 'Мгновенная автоматическая доставка', tr: 'Anında otomatik teslimat' }) },
  ];

  const steps = [
    {
      num: L(lang, { fa: '۱', en: '1', ar: '1', ru: '1', tr: '1' }),
      title: L(lang, { fa: 'حساب بساز و وارد پنل شو', en: 'Create your account', ar: 'أنشئ حسابك', ru: 'Создайте аккаунт', tr: 'Hesabınızı oluşturun' }),
      desc: L(lang, { fa: 'در کمتر از ۳۰ ثانیه با ایمیل یا شماره موبایل ثبت‌نام کن. بدون نیاز به اپلیکیشن جداگانه.', en: 'Sign up in 30 seconds with Email or Phone — works seamlessly on desktop and mobile web.', ar: 'سجّل خلال 30 ثانية بالبريد الإلكتروني أو رقم الهاتف — يعمل بسلاسة على الكمبيوتر ومتصفح الجوال.', ru: 'Регистрация за 30 секунд по email или телефону — удобно и на компьютере, и в мобильном браузере.', tr: 'E-posta veya telefonla 30 saniyede kaydolun — masaüstünde ve mobil web\'de sorunsuz çalışır.' }),
    },
    {
      num: L(lang, { fa: '۲', en: '2', ar: '2', ru: '2', tr: '2' }),
      title: L(lang, { fa: 'کیف پول را شارژ کن یا امتیاز بگیر', en: 'Top up or earn points', ar: 'اشحن رصيدك أو اكسب النقاط', ru: 'Пополните баланс или заработайте баллы', tr: 'Bakiye yükleyin veya puan kazanın' }),
      desc: L(lang, { fa: 'با بایننس‌پی، تتر BEP20 یا کد هدیه و دعوت دوستان موجودی بگیر و سفارش ثبت کن.', en: 'Fund your wallet via Binance Pay, USDT/USDC BEP20, gift codes, or free Referral Points.', ar: 'موّل محفظتك عبر Binance Pay أو USDT/USDC على شبكة BEP20 أو أكواد الهدايا أو نقاط الإحالة المجانية.', ru: 'Пополняйте кошелёк через Binance Pay, USDT/USDC BEP20, подарочные коды или бесплатные реферальные баллы.', tr: 'Cüzdanınıza Binance Pay, USDT/USDC BEP20, hediye kodları veya ücretsiz davet puanlarıyla bakiye yükleyin.' }),
    },
    {
      num: L(lang, { fa: '۳', en: '3', ar: '3', ru: '3', tr: '3' }),
      title: L(lang, { fa: 'سرویس دلخواهت را آنی دریافت کن', en: 'Instant automated delivery', ar: 'تسليم فوري وتلقائي', ru: 'Мгновенная автоматическая доставка', tr: 'Anında otomatik teslimat' }),
      desc: L(lang, { fa: 'کد OTP شماره مجازی یا رشد شبکه‌های اجتماعی به‌صورت لحظه‌ای در پنل نمایش داده می‌شود.', en: 'Receive live OTP codes or track Social Media growth orders directly inside your panel.', ar: 'استلم رموز OTP مباشرةً أو تابع طلبات نمو وسائل التواصل الاجتماعي من داخل لوحتك.', ru: 'Получайте OTP-коды в реальном времени и отслеживайте заказы на продвижение в соцсетях прямо в панели.', tr: 'Canlı OTP kodlarını alın veya sosyal medya büyüme siparişlerinizi doğrudan panelinizden takip edin.' }),
    },
  ];

  const faqs = [
    {
      q: L(lang, { fa: 'چگونه کیف پول یک‌تپ را شارژ کنم؟', en: 'How do I top up my YekTap wallet?', ar: 'كيف أشحن محفظة YekTap؟', ru: 'Как пополнить кошелёк YekTap?', tr: 'YekTap cüzdanıma nasıl bakiye yüklerim?' }),
      a: L(lang, { fa: 'از بخش کیف پول می‌توانید با Binance Pay یا تتر/USDC شبکه BEP20 پرداخت کنید؛ سیستم پس از ثبت شناسه تراکنش به‌صورت خودکار تایید و شارژ می‌کند.', en: 'Open the Wallet tab and choose Binance Pay, USDT BEP20, or USDC BEP20. Once you submit your TxID or Order ID, our verifier credits your wallet automatically.', ar: 'افتح تبويب المحفظة واختر Binance Pay أو USDT BEP20 أو USDC BEP20. بمجرد إرسال TxID أو رقم الطلب، يشحن نظام التحقق محفظتك تلقائيًا.', ru: 'Откройте вкладку «Кошелёк» и выберите Binance Pay, USDT BEP20 или USDC BEP20. После отправки TxID или номера заказа система проверки автоматически зачислит средства.', tr: 'Cüzdan sekmesini açın ve Binance Pay, USDT BEP20 veya USDC BEP20\'yi seçin. TxID veya sipariş numaranızı gönderdiğinizde doğrulama sistemimiz bakiyenizi otomatik olarak yükler.' }),
    },
    {
      q: L(lang, { fa: 'آیا بدون شارژ کیف پول هم می‌توانم سفارش بدهم؟', en: 'Can I place orders without depositing money?', ar: 'هل يمكنني الطلب دون إيداع أموال؟', ru: 'Можно ли делать заказы без пополнения?', tr: 'Para yatırmadan sipariş verebilir miyim?' }),
      a: L(lang, { fa: 'بله! با اشتراک‌گذاری لینک دعوت خود یا اعمال کدهای هدیه، امتیاز دریافت می‌کنید و می‌توانید مستقیماً با امتیاز دعوت، شماره مجازی یا خدمات شبکه‌های اجتماعی بخرید.', en: 'Yes! Share your referral link or redeem gift codes to collect Referral Points and pay for both Social Media and Virtual Numbers directly with points.', ar: 'نعم! شارك رابط الإحالة الخاص بك أو استخدم أكواد الهدايا لجمع نقاط الإحالة والدفع بها مباشرةً مقابل خدمات التواصل الاجتماعي والأرقام الافتراضية.', ru: 'Да! Делитесь реферальной ссылкой или активируйте подарочные коды, чтобы собирать реферальные баллы и оплачивать ими услуги для соцсетей и виртуальные номера.', tr: 'Evet! Davet bağlantınızı paylaşın veya hediye kodlarını kullanarak davet puanı toplayın; hem sosyal medya hizmetlerini hem de sanal numaraları doğrudan puanla ödeyin.' }),
    },
    {
      q: L(lang, { fa: 'سرویس‌هایی که برچسب «به‌زودی» دارند چه زمانی فعال می‌شوند؟', en: 'When do "Soon" categories launch?', ar: 'متى تُطلق الفئات التي تحمل وسم «قريبًا»؟', ru: 'Когда запустятся категории с пометкой «Скоро»?', tr: '"Yakında" etiketli kategoriler ne zaman açılacak?' }),
      a: L(lang, { fa: 'اشتراک پریمیوم، حساب‌های دیجیتال و افزودن کردیت سیم‌کارت در حال اتصال نهایی به درگاه‌ها هستند و به محض فعال‌سازی از طریق اعلان پنل اطلاع‌رسانی می‌شوند.', en: 'Premium Subscriptions, Digital Accounts, and SIM Credit Top-Up are queued for activation and will appear live in your panel with an in-app notification.', ar: 'الاشتراكات المميزة والحسابات الرقمية وشحن رصيد الشريحة في قائمة التفعيل، وستظهر مباشرةً في لوحتك مع إشعار داخل التطبيق.', ru: 'Премиум-подписки, цифровые аккаунты и пополнение баланса SIM уже в очереди на запуск — они появятся в вашей панели вместе с уведомлением.', tr: 'Premium abonelikler, dijital hesaplar ve SIM kontör yükleme etkinleştirme sırasında; panelinizde uygulama içi bildirimle birlikte yayına girecek.' }),
    },
    {
      q: L(lang, { fa: 'اگر شماره مجازی پیامک دریافت نکند چه می‌شود؟', en: 'What if a virtual number does not receive an SMS?', ar: 'ماذا لو لم يستقبل الرقم الافتراضي رسالة SMS؟', ru: 'Что если на виртуальный номер не пришло SMS?', tr: 'Sanal numaraya SMS gelmezse ne olur?' }),
      a: L(lang, { fa: 'با یک کلیک سفارش را لغو کنید تا مبلغ یا امتیاز شما به‌صورت خودکار و فوری به حساب بازگردد.', en: 'Cancel the activation with one click in Orders and your wallet balance or referral points are refunded instantly.', ar: 'ألغِ التفعيل بنقرة واحدة من صفحة الطلبات وسيُعاد رصيد محفظتك أو نقاط الإحالة فورًا.', ru: 'Отмените активацию одним нажатием в разделе «Заказы» — средства или реферальные баллы вернутся мгновенно.', tr: 'Siparişler bölümünden tek tıkla aktivasyonu iptal edin; cüzdan bakiyeniz veya davet puanlarınız anında iade edilir.' }),
    },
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
            {user ? (L(lang, { fa: 'رفتن به سفارش‌ها', en: 'Go to Orders', ar: 'الذهاب إلى الطلبات', ru: 'Перейти к заказам', tr: 'Siparişlere git' })) : tr(lang, 'hero_cta_secondary')}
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
          <p>{L(lang, { fa: 'تنها سه قدم ساده تا دریافت سرویس دیجیتال مورد نظرت.', en: 'Three simple steps from sign-up to instant delivery.', ar: 'ثلاث خطوات بسيطة من التسجيل حتى التسليم الفوري.', ru: 'Три простых шага от регистрации до мгновенной доставки.', tr: 'Kayıttan anında teslimata üç basit adım.' })}</p>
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

