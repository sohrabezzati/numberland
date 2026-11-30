import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr, L } from '../../i18n';
import { LangSwitcher } from './LangSwitcher';
import {
  BoltIcon,
  SunIcon,
  MoonIcon,
  ServiceCategoryIcon,
  PlatformIcon,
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
  const rootRef = useRef<HTMLDivElement>(null);

  // Scroll-reveal: sections fade up once as they enter the viewport. Content stays visible without JS/IO.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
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
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Headline: second clause gets the accent treatment ("Your digital world, / all in YekTap.").
  const h1 = tr(lang, 'hero_h1');
  const cut = h1.search(/[,،]/);
  const h1Lead = cut > 0 ? h1.slice(0, cut + 1) : h1;
  const h1Accent = cut > 0 ? h1.slice(cut + 1).trim() : '';
  // Display weights leave a visible gap before trailing punctuation; pull it in optically.
  const withPunct = (text: string) => {
    const m = /^(.*?)([.,،。!?]+)$/.exec(text);
    return m ? (
      <>
        {m[1]}
        <span class="lp-punct">{m[2]}</span>
      </>
    ) : (
      text
    );
  };

  const numbersSvc = SERVICE_REGISTRY.find((s) => s.id === 'numbers');
  const socialSvc = SERVICE_REGISTRY.find((s) => s.id === 'social');

  const platforms: Array<{ id: string; name: string }> = [
    { id: 'telegram', name: 'Telegram' },
    { id: 'instagram', name: 'Instagram' },
    { id: 'whatsapp', name: 'WhatsApp' },
    { id: 'tiktok', name: 'TikTok' },
    { id: 'youtube', name: 'YouTube' },
    { id: 'google', name: 'Google' },
    { id: 'chatgpt', name: 'ChatGPT' },
    { id: 'twitter', name: 'X' },
    { id: 'discord', name: 'Discord' },
    { id: 'facebook', name: 'Facebook' },
    { id: 'spotify', name: 'Spotify' },
    { id: 'canva', name: 'Canva' },
  ];

  const sectionLabel = (n: string, text: string) => (
    <div class="lp-label">
      <span class="lp-label-num" dir="ltr">{n}</span>
      <span class="lp-label-rule" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );

  const detail = (
    <div class="lp-detail-inner">
      <div class="lp-detail-head">
        <span class={`svc-icon-box accent-${selectedSvc.accent}`}>
          <ServiceCategoryIcon id={selectedSvc.id} size={20} />
        </span>
        <span class={`badge ${selectedSvc.soon ? 'badge-soon' : 'badge-live'}`}>
          {selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
        </span>
      </div>
      <h3 class="lp-detail-title">{selectedSvc.title(lang)}</h3>
      <p class="lp-detail-desc">{selectedSvc.soon ? selectedSvc.soonNote?.(lang) : selectedSvc.shortDesc(lang)}</p>
      <ul class="lp-detail-list" role="list">
        {selectedSvc.previewItems(lang).map((item) => (
          <li key={item}>
            <CheckIcon size={13} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        class="lp-btn lp-btn-primary lp-btn-block"
        disabled={selectedSvc.soon}
        onClick={() => navigate(user ? selectedSvc.route : '/register')}
      >
        <span>{selectedSvc.soon ? tr(lang, 'soon') : tr(lang, 'view_service')}</span>
        {!selectedSvc.soon && <ArrowUpRightIcon size={15} />}
      </button>
    </div>
  );

  return (
    <div class="landing-page" ref={rootRef}>
      <a class="landing-skip" href="#main">
        {L(lang, { fa: 'رفتن به محتوا', en: 'Skip to content', ar: 'انتقل إلى المحتوى', ru: 'К содержимому', tr: 'İçeriğe geç' })}
      </a>

      <div class="lp-backdrop" aria-hidden="true">
        <span class="lp-backdrop-grid" />
        <span class="lp-backdrop-glow" />
      </div>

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
            <span class="lp-brand-mark">
              <BoltIcon size={17} />
            </span>
            <span class="lp-brand-name">{tr(lang, 'brand')}</span>
          </a>

          <nav class="lp-nav" aria-label={L(lang, { fa: 'بخش‌های صفحه', en: 'Page sections', ar: 'أقسام الصفحة', ru: 'Разделы страницы', tr: 'Sayfa bölümleri' })}>
            <a href="#services">{tr(lang, 'services_nav')}</a>
            <a href="#how">{tr(lang, 'how_nav')}</a>
            <a href="#faq">{tr(lang, 'faq_nav')}</a>
          </nav>

          <div class="lp-header-actions">
            <LangSwitcher />
            <button
              type="button"
              class="lp-icon-btn"
              aria-label={theme === 'dark' ? L(lang, { fa: 'حالت روشن', en: 'Light mode', ar: 'الوضع الفاتح', ru: 'Светлая тема', tr: 'Açık tema' }) : L(lang, { fa: 'حالت تیره', en: 'Dark mode', ar: 'الوضع الداكن', ru: 'Тёмная тема', tr: 'Koyu tema' })}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
            <button
              type="button"
              class="lp-btn lp-btn-primary lp-header-cta"
              aria-label={user ? tr(lang, 'open_panel') : tr(lang, 'sign_in')}
              onClick={() => navigate(ctaTarget)}
            >
              <span aria-hidden="true">{user ? tr(lang, 'open_panel') : tr(lang, 'sign_in')}</span>
              <ArrowUpRightIcon size={14} />
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section class="lp-hero" aria-labelledby="landing-hero-title">
          <div class="lp-hero-copy">
            <div class="lp-eyebrow">
              <span class="lp-eyebrow-dot" aria-hidden="true" />
              <span>{tr(lang, 'hero_eyebrow')}</span>
            </div>

            <h1 id="landing-hero-title" class="lp-hero-title">
              <span>{withPunct(h1Lead)}</span>
              {h1Accent && <span class="lp-hero-accent">{withPunct(h1Accent)}</span>}
            </h1>

            <p class="lp-hero-lead">{tr(lang, 'hero_p')}</p>

            <div class="lp-hero-actions">
              <button type="button" class="lp-btn lp-btn-primary lp-btn-lg" onClick={() => navigate(ctaTarget)}>
                <span>{tr(lang, 'hero_cta_primary')}</span>
                <ArrowUpRightIcon size={16} />
              </button>
              <button type="button" class="lp-btn lp-btn-ghost lp-btn-lg" onClick={() => navigate(user ? '/panel/orders' : '/register')}>
                {user
                  ? L(lang, { fa: 'رفتن به سفارش‌ها', en: 'Go to orders', ar: 'الذهاب إلى الطلبات', ru: 'Перейти к заказам', tr: 'Siparişlere git' })
                  : tr(lang, 'hero_cta_secondary')}
              </button>
            </div>

            <ul class="lp-trust" role="list">
              {trust.map((t) => (
                <li key={t.txt}>
                  <span class="lp-trust-icon" aria-hidden="true">{t.icon}</span>
                  <span>{t.txt}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Product vignette: real-looking moments from the panel, not a stock illustration. */}
          <div class="lp-stage" aria-hidden="true">
            <span class="lp-ripple" />
            <span class="lp-ripple lp-ripple-2" />
            <span class="lp-ripple lp-ripple-3" />

            <div class="lp-card lp-card-wallet">
              <div class="lp-card-row">
                <span class="lp-card-kicker">{L(lang, { fa: 'موجودی کیف پول', en: 'Wallet balance', ar: 'رصيد المحفظة', ru: 'Баланс кошелька', tr: 'Cüzdan bakiyesi' })}</span>
                <WalletIcon size={15} />
              </div>
              <div class="lp-card-amount" dir="ltr">
                $128<span>.40</span>
              </div>
              <div class="lp-card-tx">
                <span class="lp-card-tx-dot" />
                <span>HesabPay</span>
                <span class="lp-card-tx-amt" dir="ltr">+$25.00</span>
              </div>
            </div>

            <div class="lp-card lp-card-sms">
              <div class="lp-card-row">
                <span class="lp-card-app">
                  <span class="lp-card-app-icon"><PlatformIcon id="telegram" size={14} /></span>
                  <span>
                    <strong>Telegram</strong>
                    <small>{numbersSvc?.title(lang)}</small>
                  </span>
                </span>
                <span class="lp-live">
                  <span class="lp-live-dot" />
                  <span dir="ltr">0:07</span>
                </span>
              </div>
              <div class="lp-card-number" dir="ltr">+1 (415) ••• 0187</div>
              <div class="lp-code" dir="ltr">
                {'48291'.split('').map((d, i) => (
                  <span key={i} style={{ animationDelay: `${0.5 + i * 0.09}s` }}>{d}</span>
                ))}
              </div>
              <div class="lp-card-foot">
                <CheckIcon size={13} />
                <span>{L(lang, { fa: 'کد دریافت شد', en: 'Code received', ar: 'تم استلام الرمز', ru: 'Код получен', tr: 'Kod alındı' })}</span>
              </div>
            </div>

            <div class="lp-card lp-card-order">
              <div class="lp-card-row">
                <span class="lp-card-app">
                  <span class="lp-card-app-icon lp-ig"><PlatformIcon id="instagram" size={14} /></span>
                  <span>
                    <strong>Instagram</strong>
                    <small>{socialSvc?.title(lang)}</small>
                  </span>
                </span>
                <span class="lp-card-pct" dir="ltr">80%</span>
              </div>
              <div class="lp-progress"><span /></div>
              <div class="lp-card-meta">
                <span dir="ltr">2,400 / 3,000</span>
                <span>{L(lang, { fa: 'در حال انجام', en: 'In progress', ar: 'قيد التنفيذ', ru: 'Выполняется', tr: 'İşleniyor' })}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Platform ticker ---------- */}
        <section class="lp-ticker" aria-label={L(lang, { fa: 'برای اپ‌هایی که هر روز استفاده می‌کنی', en: 'For the apps you use every day', ar: 'للتطبيقات التي تستخدمها يومياً', ru: 'Для приложений, которыми вы пользуетесь каждый день', tr: 'Her gün kullandığın uygulamalar için' })}>
          <p class="lp-ticker-label">
            {L(lang, { fa: 'برای اپ‌هایی که هر روز استفاده می‌کنی', en: 'For the apps you use every day', ar: 'للتطبيقات التي تستخدمها يومياً', ru: 'Для приложений, которыми вы пользуетесь каждый день', tr: 'Her gün kullandığın uygulamalar için' })}
          </p>
          <div class="lp-ticker-track" dir="ltr">
            {[0, 1].map((copy) => (
              <ul key={copy} class="lp-ticker-row" role="list" aria-hidden={copy === 1}>
                {platforms.map((p) => (
                  <li key={p.id}>{p.name}</li>
                ))}
              </ul>
            ))}
          </div>
        </section>

        {/* ---------- Metrics ---------- */}
        <section class="lp-wrap" data-reveal>
          <dl class="lp-metrics">
            {metrics.map((m) => (
              <div key={m.val} class="lp-metric">
                <dt>{m.lbl}</dt>
                <dd dir="ltr">{m.val}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ---------- Services index ---------- */}
        <section id="services" class="lp-section lp-wrap" aria-labelledby="landing-services-title">
          <div class="lp-section-head" data-reveal>
            {sectionLabel('01', tr(lang, 'showcase_eyebrow'))}
            <h2 id="landing-services-title">{withPunct(tr(lang, 'showcase_h2'))}</h2>
            <p>{tr(lang, 'showcase_sub')}</p>
          </div>

          <div class="lp-services" data-reveal>
            <ul class="lp-index" role="list">
              {SERVICE_REGISTRY.map((svc, i) => {
                const active = selectedId === svc.id;
                return (
                  <li key={svc.id} class={`lp-index-item ${active ? 'is-active' : ''} ${svc.soon ? 'is-soon' : ''}`}>
                    <button
                      type="button"
                      class="lp-index-btn"
                      aria-pressed={active}
                      aria-controls="landing-preview"
                      onClick={() => setSelectedId(svc.id)}
                    >
                      <span class="lp-index-num" dir="ltr">{String(i + 1).padStart(2, '0')}</span>
                      <span class="lp-index-body">
                        <span class="lp-index-title">{svc.title(lang)}</span>
                        <span class="lp-index-meta">{svc.metaTag(lang)}</span>
                      </span>
                      {svc.soon ? (
                        <span class="badge badge-soon">{tr(lang, 'soon')}</span>
                      ) : (
                        <span class="lp-index-arrow" aria-hidden="true"><ArrowUpRightIcon size={16} /></span>
                      )}
                    </button>
                    {active && <div class="lp-detail lp-detail-inline">{detail}</div>}
                  </li>
                );
              })}
            </ul>

            <aside id="landing-preview" class="lp-detail lp-detail-side" aria-live="polite">
              <span class={`lp-detail-wash accent-${selectedSvc.accent}`} aria-hidden="true" />
              {detail}
            </aside>
          </div>
        </section>

        {/* ---------- How it works ---------- */}
        <section id="how" class="lp-section lp-wrap" aria-labelledby="landing-how-title">
          <div class="lp-section-head" data-reveal>
            {sectionLabel('02', tr(lang, 'how_nav'))}
            <h2 id="landing-how-title">
              {withPunct(L(lang, {
                fa: 'سه قدم ساده از ثبت‌نام تا تحویل فوری.',
                en: 'Three simple steps from sign-up to instant delivery.',
                ar: 'ثلاث خطوات بسيطة من التسجيل حتى التسليم الفوري.',
                ru: 'Три простых шага от регистрации до мгновенной выдачи.',
                tr: 'Kayıttan anında teslimata üç basit adım.',
              }))}
            </h2>
          </div>
          <ol class="lp-steps" role="list" data-reveal>
            {steps.map((st, i) => (
              <li key={st.title} class="lp-step">
                <span class="lp-step-num" dir="ltr" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{st.title}</h3>
                <p>{st.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- FAQ ---------- */}
        <section id="faq" class="lp-section lp-wrap lp-faq" aria-labelledby="landing-faq-title">
          <div class="lp-faq-side" data-reveal>
            {sectionLabel('03', tr(lang, 'faq_nav'))}
            <h2 id="landing-faq-title">
              {withPunct(L(lang, { fa: 'پاسخ پرسش‌های رایج', en: 'Answers, before you ask.', ar: 'إجابات قبل أن تسأل.', ru: 'Ответы на частые вопросы', tr: 'Sormadan önce yanıtlar.' }))}
            </h2>
            <p>
              {L(lang, { fa: 'هنوز سؤالی داری؟', en: 'Still have a question?', ar: 'لا يزال لديك سؤال؟', ru: 'Остались вопросы?', tr: 'Hâlâ bir sorun mu var?' })}
            </p>
            <a class="lp-text-link" href="https://t.me/YekTapbot" target="_blank" rel="noopener noreferrer">
              <span>{L(lang, { fa: 'ربات یک‌تپ را باز کن', en: 'Open the YekTap bot', ar: 'افتح بوت YekTap', ru: 'Открыть бота YekTap', tr: 'YekTap botunu aç' })}</span>
              <ArrowUpRightIcon size={14} />
            </a>
          </div>

          <div class="lp-faq-list" data-reveal>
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
                      <span class="lp-faq-toggle" aria-hidden="true" />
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

        {/* ---------- Final CTA ---------- */}
        <section class="lp-wrap lp-section-tight" data-reveal>
          <div class="lp-final">
            <span class="lp-final-grid" aria-hidden="true" />
            <span class="lp-final-glow" aria-hidden="true" />
            <div class="lp-final-copy">
              <h2>{L(lang, { fa: 'آماده‌ای شروع کنی؟', en: 'Ready to get started?', ar: 'هل أنت مستعد للبدء؟', ru: 'Готовы начать?', tr: 'Başlamaya hazır mısın?' })}</h2>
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
            <div class="lp-final-actions">
              <button type="button" class="lp-btn lp-btn-light lp-btn-lg" onClick={() => navigate(user ? '/panel' : '/register')}>
                <span>{user ? tr(lang, 'open_panel') : tr(lang, 'hero_cta_secondary')}</span>
                <ArrowUpRightIcon size={15} />
              </button>
              <a class="lp-btn lp-btn-outline-light lp-btn-lg" href="https://t.me/YekTapbot" target="_blank" rel="noopener noreferrer">
                <PlatformIcon id="telegram" size={15} />
                <span>{L(lang, { fa: 'باز کردن در تلگرام', en: 'Open in Telegram', ar: 'افتح في تيليجرام', ru: 'Открыть в Telegram', tr: 'Telegram’da aç' })}</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer class="lp-footer">
        <div class="lp-footer-inner">
          <div class="lp-footer-brand">
            <a
              href="/"
              class="lp-brand"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <span class="lp-brand-mark">
                <BoltIcon size={15} />
              </span>
              <span class="lp-brand-name">{tr(lang, 'brand')}</span>
            </a>
            <p>{tr(lang, 'tagline')}</p>
          </div>
          <nav class="lp-footer-nav" aria-label={L(lang, { fa: 'پیوندهای پانویس', en: 'Footer links', ar: 'روابط التذييل', ru: 'Ссылки в подвале', tr: 'Alt bilgi bağlantıları' })}>
            <a href="#services">{tr(lang, 'services_nav')}</a>
            <a href="#how">{tr(lang, 'how_nav')}</a>
            <a href="#faq">{tr(lang, 'faq_nav')}</a>
            <button type="button" onClick={() => navigate('/login')}>{tr(lang, 'sign_in')}</button>
            <button type="button" onClick={() => navigate('/register')}>{tr(lang, 'sign_up')}</button>
          </nav>
        </div>
        <div class="lp-footer-copy">
          <span>
            © <span class="ltr-num">{new Date().getFullYear()}</span> {tr(lang, 'brand')}
          </span>
          <span class="lp-footer-status">
            <span class="lp-live-dot" aria-hidden="true" />
            {L(lang, { fa: 'همه سرویس‌ها فعال', en: 'All systems operational', ar: 'جميع الأنظمة تعمل', ru: 'Все системы работают', tr: 'Tüm sistemler çalışıyor' })}
          </span>
        </div>
      </footer>
    </div>
  );
}
