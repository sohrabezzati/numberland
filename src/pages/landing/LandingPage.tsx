import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr, L } from '../../i18n';
import { LangSwitcher } from './LangSwitcher';
import {
  BoltIcon,
  SunIcon,
  MoonIcon,
  ServiceCategoryIcon,
  ChevronDownIcon,
  ArrowUpRightIcon,
  CheckIcon,
  LockIcon,
  WalletIcon,
  ShieldIcon,
} from '../../components/Icons';

export function LandingPage() {
  const { user, lang, theme, toggleTheme, navigate } = useStore();
  const [selectedId, setSelectedId] = useState(SERVICE_REGISTRY[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const selectedSvc = SERVICE_REGISTRY.find((s) => s.id === selectedId) || SERVICE_REGISTRY[0];

  const metrics = [
    {
      val: '3,000+',
      lbl: L(lang, { fa: 'سرویس شبکه‌های اجتماعی', en: 'Social media services', ar: 'خدمة للتواصل الاجتماعي', ru: 'услуг для соцсетей', tr: 'sosyal medya hizmeti' }),
    },
    {
      val: '198',
      lbl: L(lang, { fa: 'کشور برای شماره مجازی', en: 'Countries for virtual numbers', ar: 'دولة للأرقام الافتراضية', ru: 'стран для виртуальных номеров', tr: 'ülkede sanal numara' }),
    },
    {
      val: 'AFG · USD',
      lbl: L(lang, { fa: 'قیمت زنده به افغانی و دلار', en: 'Live prices in two currencies', ar: 'أسعار مباشرة بعملتين', ru: 'актуальные цены в двух валютах', tr: 'iki para biriminde canlı fiyat' }),
    },
    {
      val: '24/7',
      lbl: L(lang, { fa: 'تحویل خودکار و آنی', en: 'Instant automated delivery', ar: 'تسليم فوري وتلقائي', ru: 'мгновенная автовыдача', tr: 'anında otomatik teslimat' }),
    },
  ];

  const trust = [
    {
      icon: <LockIcon size={15} />,
      txt: L(lang, { fa: 'بدون نصب اپ؛ در تلگرام یا مرورگر', en: 'No app to install — Telegram or browser', ar: 'بلا تطبيق — عبر تيليجرام أو المتصفح', ru: 'Без установки — в Telegram или браузере', tr: 'Uygulama yok — Telegram’da veya tarayıcıda' }),
    },
    {
      icon: <ShieldIcon size={15} />,
      txt: L(lang, { fa: 'بازگشت خودکار وجه اگر سفارش انجام نشود', en: 'Automatic refund if an order fails', ar: 'استرداد تلقائي إذا تعذّر تنفيذ الطلب', ru: 'Автовозврат, если заказ не выполнен', tr: 'Sipariş başarısız olursa otomatik iade' }),
    },
    {
      icon: <WalletIcon size={15} />,
      txt: L(lang, { fa: 'پرداخت با کیف پول یا امتیاز دعوت', en: 'Pay from your wallet or with referral points', ar: 'ادفع من المحفظة أو بنقاط الدعوة', ru: 'Оплата с кошелька или реферальными баллами', tr: 'Cüzdandan veya davet puanıyla öde' }),
    },
  ];

  const steps = [
    {
      title: L(lang, { fa: 'حساب بساز', en: 'Create your account', ar: 'أنشئ حسابك', ru: 'Создайте аккаунт', tr: 'Hesabını oluştur' }),
      desc: L(lang, {
        fa: 'در کمتر از یک دقیقه با ایمیل یا شماره موبایل ثبت‌نام کن؛ روی موبایل و کامپیوتر یکسان کار می‌کند.',
        en: 'Sign up in under a minute with your email or phone. Works the same on mobile and desktop.',
        ar: 'سجّل في أقل من دقيقة بالبريد الإلكتروني أو رقم الهاتف. يعمل بالطريقة نفسها على الجوال والكمبيوتر.',
        ru: 'Регистрация меньше чем за минуту по email или телефону. Одинаково удобно на телефоне и компьютере.',
        tr: 'E-posta veya telefonla bir dakikadan kısa sürede kaydol. Mobilde ve masaüstünde aynı şekilde çalışır.',
      }),
    },
    {
      title: L(lang, { fa: 'کیف پول را شارژ کن', en: 'Top up your wallet', ar: 'اشحن محفظتك', ru: 'Пополните кошелёк', tr: 'Cüzdanına bakiye yükle' }),
      desc: L(lang, {
        fa: 'با حساب‌پی، بایننس‌پی یا تتر/USDC شبکه BEP20 شارژ کن — یا با دعوت دوستان و کد هدیه امتیاز رایگان بگیر.',
        en: 'Pay with HesabPay, Binance Pay or USDT/USDC on BEP20 — or collect free points from referrals and gift codes.',
        ar: 'ادفع عبر HesabPay أو Binance Pay أو USDT/USDC على شبكة BEP20 — أو اجمع نقاطاً مجانية من الدعوات وأكواد الهدايا.',
        ru: 'Пополняйте через HesabPay, Binance Pay или USDT/USDC в сети BEP20 — или получайте бесплатные баллы за приглашения и подарочные коды.',
        tr: 'HesabPay, Binance Pay veya BEP20 ağında USDT/USDC ile öde — ya da davetler ve hediye kodlarıyla ücretsiz puan topla.',
      }),
    },
    {
      title: L(lang, { fa: 'سفارش بده و فوری تحویل بگیر', en: 'Order and get it instantly', ar: 'اطلب واستلم فوراً', ru: 'Заказывайте и получайте сразу', tr: 'Sipariş ver, anında al' }),
      desc: L(lang, {
        fa: 'کد تأیید شماره مجازی، کلید اکانت دیجیتال و پیشرفت سفارش‌های شبکه‌های اجتماعی را لحظه‌ای در پنل ببین.',
        en: 'See virtual-number codes, digital account keys and social media order progress live in your panel.',
        ar: 'تابع رموز الأرقام الافتراضية ومفاتيح الحسابات الرقمية وتقدّم طلبات التواصل الاجتماعي مباشرةً في لوحتك.',
        ru: 'Коды для виртуальных номеров, ключи цифровых аккаунтов и прогресс заказов для соцсетей — в панели в реальном времени.',
        tr: 'Sanal numara kodlarını, dijital hesap anahtarlarını ve sosyal medya sipariş durumunu panelinde canlı takip et.',
      }),
    },
  ];

  const faqs = [
    {
      q: L(lang, { fa: 'چطور کیف پول یک‌تپ را شارژ کنم؟', en: 'How do I top up my YekTap wallet?', ar: 'كيف أشحن محفظة YekTap؟', ru: 'Как пополнить кошелёк YekTap?', tr: 'YekTap cüzdanıma nasıl bakiye yüklerim?' }),
      a: L(lang, {
        fa: 'در بخش کیف پول، حساب‌پی، بایننس‌پی یا تتر/USDC شبکه BEP20 را انتخاب کن؛ داخل تلگرام، پرداخت با Stars هم در دسترس است. پس از ثبت شناسه تراکنش، پرداخت به‌طور خودکار بررسی و موجودی شارژ می‌شود.',
        en: 'Open Wallet and choose HesabPay, Binance Pay or USDT/USDC (BEP20); inside Telegram you can also pay with Stars. Once you submit the transaction ID, the payment is verified and credited automatically.',
        ar: 'افتح المحفظة واختر HesabPay أو Binance Pay أو USDT/USDC (BEP20)؛ وداخل تيليجرام يمكنك الدفع بـ Stars أيضاً. بعد إرسال معرّف المعاملة، نتحقق من الدفعة ونضيفها إلى رصيدك تلقائياً.',
        ru: 'Откройте «Кошелёк» и выберите HesabPay, Binance Pay или USDT/USDC (BEP20); в Telegram доступна и оплата Stars. После отправки ID транзакции платёж проверяется и зачисляется автоматически.',
        tr: 'Cüzdan’ı aç ve HesabPay, Binance Pay veya USDT/USDC (BEP20) seç; Telegram içinde Stars ile de ödeyebilirsin. İşlem kimliğini gönderdiğinde ödeme otomatik doğrulanır ve bakiyene eklenir.',
      }),
    },
    {
      q: L(lang, { fa: 'بدون شارژ کیف پول هم می‌توانم سفارش بدهم؟', en: 'Can I order without topping up?', ar: 'هل يمكنني الطلب دون شحن الرصيد؟', ru: 'Можно ли заказывать без пополнения?', tr: 'Bakiye yüklemeden sipariş verebilir miyim?' }),
      a: L(lang, {
        fa: 'بله. با اشتراک‌گذاری لینک دعوت یا ثبت کد هدیه امتیاز جمع کن و شماره مجازی یا خدمات شبکه‌های اجتماعی را مستقیم با امتیاز بخر.',
        en: 'Yes. Share your referral link or redeem gift codes to collect points, then pay for virtual numbers or social media services with them.',
        ar: 'نعم. شارك رابط الدعوة أو استخدم أكواد الهدايا لجمع النقاط، ثم ادفع بها مقابل الأرقام الافتراضية أو خدمات التواصل الاجتماعي.',
        ru: 'Да. Делитесь реферальной ссылкой или активируйте подарочные коды, чтобы копить баллы, и оплачивайте ими виртуальные номера и услуги для соцсетей.',
        tr: 'Evet. Davet bağlantını paylaş veya hediye kodu kullanarak puan topla; sanal numaraları ve sosyal medya hizmetlerini bu puanlarla öde.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر شماره مجازی پیامک دریافت نکند چه می‌شود؟', en: 'What if a virtual number gets no SMS?', ar: 'ماذا لو لم يصل SMS إلى الرقم الافتراضي؟', ru: 'Что если на номер не пришло SMS?', tr: 'Sanal numaraya SMS gelmezse ne olur?' }),
      a: L(lang, {
        fa: 'تا وقتی کدی دریافت نشده، می‌توانی از بخش سفارش‌ها شماره را لغو کنی؛ مبلغ یا امتیاز فوراً به حسابت برمی‌گردد.',
        en: 'As long as no code has arrived, cancel the number from Orders and your balance or points come back instantly.',
        ar: 'ما دام لم يصل أي رمز، يمكنك إلغاء الرقم من صفحة الطلبات ويُعاد رصيدك أو نقاطك فوراً.',
        ru: 'Пока код не пришёл, номер можно отменить в разделе «Заказы» — деньги или баллы вернутся сразу.',
        tr: 'Kod gelmediği sürece numarayı Siparişler’den iptal edebilirsin; bakiyen veya puanın anında geri yüklenir.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر سفارشم انجام نشود، پولم چه می‌شود؟', en: 'What happens to my money if an order fails?', ar: 'ماذا يحدث لأموالي إذا فشل الطلب؟', ru: 'Что будет с деньгами, если заказ не выполнится?', tr: 'Sipariş başarısız olursa param ne olur?' }),
      a: L(lang, {
        fa: 'اگر ارائه‌دهنده نتواند سفارش را انجام دهد، مبلغ به‌طور خودکار به کیف پولت برمی‌گردد. سفارش‌های ناقص شبکه‌های اجتماعی هم به نسبت بخش انجام‌نشده بازپرداخت می‌شوند.',
        en: 'If the provider can’t complete your order, the charge goes straight back to your wallet. Partially delivered social media orders are refunded for the undelivered part.',
        ar: 'إذا تعذّر على المزوّد تنفيذ طلبك، يعود المبلغ تلقائياً إلى محفظتك. وتُسترد قيمة الجزء غير المنفّذ من طلبات التواصل الاجتماعي الجزئية.',
        ru: 'Если поставщик не смог выполнить заказ, сумма автоматически возвращается на кошелёк. За частично выполненные заказы для соцсетей возвращается невыполненная часть.',
        tr: 'Sağlayıcı siparişi tamamlayamazsa tutar otomatik olarak cüzdanına döner. Kısmen tamamlanan sosyal medya siparişlerinde teslim edilmeyen kısım iade edilir.',
      }),
    },
    {
      q: L(lang, { fa: 'سرویس‌های «به‌زودی» کی فعال می‌شوند؟', en: 'When will “Soon” services go live?', ar: 'متى تتوفّر الخدمات الموسومة «قريباً»؟', ru: 'Когда заработают сервисы с пометкой «Скоро»?', tr: '“Yakında” hizmetler ne zaman açılacak?' }),
      a: L(lang, {
        fa: 'اشتراک‌های پریمیوم و شارژ سیم‌کارت در مرحلهٔ نهایی اتصال هستند. به محض فعال شدن، از طریق اعلان پنل خبرت می‌کنیم.',
        en: 'Premium subscriptions and SIM credit are in final integration. We’ll let you know with an in-app notification the moment they go live.',
        ar: 'الاشتراكات المميزة وشحن رصيد الشريحة في مرحلة الربط النهائية، وسنبلغك بإشعار داخل التطبيق فور تفعيلها.',
        ru: 'Премиум-подписки и пополнение SIM на финальном этапе подключения. Как только они заработают, мы пришлём уведомление в панели.',
        tr: 'Premium abonelikler ve SIM kontör yükleme son entegrasyon aşamasında. Yayına girdiğinde uygulama içi bildirimle haber vereceğiz.',
      }),
    },
  ];

  const ctaTarget = user ? '/panel' : '/login';

  return (
    <div class="landing-page">
      <a class="landing-skip" href="#main">
        {L(lang, { fa: 'رفتن به محتوا', en: 'Skip to content', ar: 'انتقل إلى المحتوى', ru: 'К содержимому', tr: 'İçeriğe geç' })}
      </a>
      <header class="landing-header">
        <div class="landing-header-inner">
          <a
            href="/"
            class="landing-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span class="brand-mark">
              <BoltIcon size={20} />
            </span>
            <span class="landing-brand-text">
              <span class="brand-title">{tr(lang, 'brand')}</span>
              <span class="brand-sub">{tr(lang, 'brand_sub')}</span>
            </span>
          </a>

          <nav class="landing-nav" aria-label={L(lang, { fa: 'بخش‌های صفحه', en: 'Page sections', ar: 'أقسام الصفحة', ru: 'Разделы страницы', tr: 'Sayfa bölümleri' })}>
            <a href="#services">{tr(lang, 'services_nav')}</a>
            <a href="#how">{tr(lang, 'how_nav')}</a>
            <a href="#faq">{tr(lang, 'faq_nav')}</a>
          </nav>

          <div class="landing-header-actions">
            <LangSwitcher />
            <button
              type="button"
              class="icon-btn landing-icon-btn"
              aria-label={theme === 'dark' ? L(lang, { fa: 'حالت روشن', en: 'Light mode', ar: 'الوضع الفاتح', ru: 'Светлая тема', tr: 'Açık tema' }) : L(lang, { fa: 'حالت تیره', en: 'Dark mode', ar: 'الوضع الداكن', ru: 'Тёмная тема', tr: 'Koyu tema' })}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
            <button
              type="button"
              class="landing-cta-dark landing-header-cta"
              aria-label={user ? tr(lang, 'open_panel') : tr(lang, 'sign_in')}
              onClick={() => navigate(ctaTarget)}
            >
              <span aria-hidden="true">{user ? tr(lang, 'open_panel') : tr(lang, 'sign_in')}</span>
              <ArrowUpRightIcon size={15} />
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        <section class="landing-hero" aria-labelledby="landing-hero-title">
          <div class="eyebrow-pill">
            <BoltIcon size={13} />
            <span>{tr(lang, 'hero_eyebrow')}</span>
          </div>

          <h1 id="landing-hero-title">{tr(lang, 'hero_h1')}</h1>
          <p class="landing-hero-lead">{tr(lang, 'hero_p')}</p>

          <div class="landing-hero-actions">
            <button type="button" class="landing-cta-dark landing-cta-lg" onClick={() => navigate(ctaTarget)}>
              <span>{tr(lang, 'hero_cta_primary')}</span>
              <ArrowUpRightIcon size={16} />
            </button>
            <button type="button" class="landing-cta-soft landing-cta-lg" onClick={() => navigate(user ? '/panel/orders' : '/register')}>
              {user
                ? L(lang, { fa: 'رفتن به سفارش‌ها', en: 'Go to orders', ar: 'الذهاب إلى الطلبات', ru: 'Перейти к заказам', tr: 'Siparişlere git' })
                : tr(lang, 'hero_cta_secondary')}
            </button>
          </div>

          <ul class="landing-trust" role="list">
            {trust.map((t) => (
              <li key={t.txt}>
                <span class="landing-trust-icon" aria-hidden="true">{t.icon}</span>
                <span>{t.txt}</span>
              </li>
            ))}
          </ul>

          <dl class="landing-metrics">
            {metrics.map((m) => (
              <div key={m.val} class="landing-metric-card">
                <dt class="landing-metric-lbl">{m.lbl}</dt>
                <dd class="landing-metric-val" dir="ltr">{m.val}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="services" class="landing-section" aria-labelledby="landing-services-title">
          <div class="landing-section-head">
            <div class="eyebrow-pill landing-eyebrow-tight">{tr(lang, 'showcase_eyebrow')}</div>
            <h2 id="landing-services-title">{tr(lang, 'showcase_h2')}</h2>
            <p>{tr(lang, 'showcase_sub')}</p>
          </div>

          <div class="landing-cat-grid">
            {SERVICE_REGISTRY.map((svc, i) => (
              <button
                key={svc.id}
                type="button"
                class={`landing-cat-card ${i < 2 ? 'is-featured' : ''} ${selectedId === svc.id ? 'selected' : ''} ${svc.soon ? 'is-soon' : ''}`}
                aria-pressed={selectedId === svc.id}
                aria-controls="landing-preview"
                onClick={() => setSelectedId(svc.id)}
              >
                <span class="landing-cat-top">
                  <span class={`svc-icon-box accent-${svc.accent}`}>
                    <ServiceCategoryIcon id={svc.id} size={22} />
                  </span>
                  <span class={`badge ${svc.soon ? 'badge-soon' : 'badge-live'}`}>
                    {svc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
                  </span>
                </span>
                <span class="landing-cat-body">
                  <span class="landing-cat-title">{svc.title(lang)}</span>
                  <span class="landing-cat-desc">{svc.shortDesc(lang)}</span>
                </span>
              </button>
            ))}
          </div>

          <div id="landing-preview" class="landing-preview-drawer" aria-live="polite">
            <div class="landing-preview-main">
              <div class="landing-preview-head">
                <span class={`svc-icon-box accent-${selectedSvc.accent}`}>
                  <ServiceCategoryIcon id={selectedSvc.id} size={20} />
                </span>
                <strong class="landing-preview-title">{selectedSvc.title(lang)}</strong>
                <span class={`badge ${selectedSvc.soon ? 'badge-soon' : 'badge-live'}`}>
                  {selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
                </span>
              </div>
              <p class="landing-preview-desc">
                {selectedSvc.soon ? selectedSvc.soonNote?.(lang) : selectedSvc.shortDesc(lang)}
              </p>
              <ul class="landing-preview-chips" role="list">
                {selectedSvc.previewItems(lang).map((item) => (
                  <li key={item} class="landing-chip">
                    <CheckIcon size={12} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              class="landing-cta-dark landing-cta-lg"
              disabled={selectedSvc.soon}
              onClick={() => navigate(user ? selectedSvc.route : '/register')}
            >
              <span>{selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'view_service')}</span>
              {!selectedSvc.soon && <ArrowUpRightIcon size={15} />}
            </button>
          </div>
        </section>

        <section id="how" class="landing-section" aria-labelledby="landing-how-title">
          <div class="landing-section-head">
            <h2 id="landing-how-title">{tr(lang, 'how_nav')}</h2>
            <p>
              {L(lang, {
                fa: 'سه قدم ساده از ثبت‌نام تا تحویل فوری.',
                en: 'Three simple steps from sign-up to instant delivery.',
                ar: 'ثلاث خطوات بسيطة من التسجيل حتى التسليم الفوري.',
                ru: 'Три простых шага от регистрации до мгновенной выдачи.',
                tr: 'Kayıttan anında teslimata üç basit adım.',
              })}
            </p>
          </div>
          <ol class="steps-grid" role="list">
            {steps.map((st, i) => (
              <li key={st.title} class="landing-step">
                <span class="landing-step-num" aria-hidden="true">{i + 1}</span>
                <h3>{st.title}</h3>
                <p>{st.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="faq" class="landing-section" aria-labelledby="landing-faq-title">
          <div class="landing-section-head">
            <h2 id="landing-faq-title">{tr(lang, 'faq_nav')}</h2>
          </div>
          <div class="faq-list">
            {faqs.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={idx} class={`faq-item ${open ? 'is-open' : ''}`}>
                  <h3 class="faq-h">
                    <button
                      type="button"
                      class="faq-q"
                      id={`faq-q-${idx}`}
                      aria-expanded={open}
                      aria-controls={`faq-a-${idx}`}
                      onClick={() => setOpenFaq(open ? null : idx)}
                    >
                      <span>{item.q}</span>
                      <span class="faq-chevron" aria-hidden="true">
                        <ChevronDownIcon size={16} />
                      </span>
                    </button>
                  </h3>
                  {open && (
                    <div class="faq-a" id={`faq-a-${idx}`} role="region" aria-labelledby={`faq-q-${idx}`}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section class="landing-section">
          <div class="landing-final-cta">
            <div>
              <h2>
                {L(lang, { fa: 'آماده‌ای شروع کنی؟', en: 'Ready to get started?', ar: 'هل أنت مستعد للبدء؟', ru: 'Готовы начать?', tr: 'Başlamaya hazır mısın?' })}
              </h2>
              <p>
                {L(lang, {
                  fa: 'ثبت‌نام رایگان است و کمتر از یک دقیقه طول می‌کشد.',
                  en: 'Signing up is free and takes less than a minute.',
                  ar: 'التسجيل مجاني ويستغرق أقل من دقيقة.',
                  ru: 'Регистрация бесплатна и занимает меньше минуты.',
                  tr: 'Kayıt ücretsiz ve bir dakikadan kısa sürer.',
                })}
              </p>
            </div>
            <div class="landing-final-actions">
              <button type="button" class="landing-cta-light landing-cta-lg" onClick={() => navigate(user ? '/panel' : '/register')}>
                <span>{user ? tr(lang, 'open_panel') : tr(lang, 'hero_cta_secondary')}</span>
                <ArrowUpRightIcon size={15} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer class="landing-footer">
        <div class="landing-footer-inner">
          <div class="landing-footer-brand">
            <span class="brand-mark landing-footer-mark">
              <BoltIcon size={16} />
            </span>
            <div>
              <strong>{tr(lang, 'brand')}</strong>
              <div class="landing-footer-tagline">{tr(lang, 'tagline')}</div>
            </div>
          </div>
          <div class="landing-footer-actions">
            <button type="button" class="btn btn-soft landing-btn" onClick={() => navigate('/login')}>
              {tr(lang, 'sign_in')}
            </button>
            <button type="button" class="btn btn-navy landing-btn" onClick={() => navigate('/register')}>
              {tr(lang, 'sign_up')}
            </button>
          </div>
        </div>
        <div class="landing-footer-copy">
          © <span class="ltr-num">{new Date().getFullYear()}</span> {tr(lang, 'brand')}
        </div>
      </footer>
    </div>
  );
}
