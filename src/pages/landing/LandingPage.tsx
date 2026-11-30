import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY } from '../../data/servicesRegistry';
import { tr, L } from '../../i18n';
import { LangSwitcher } from './LangSwitcher';
import appIcon from '../../../assets/yektap-icon-512.png';
import {
  SunIcon,
  MoonIcon,
  GlobeIcon,
  ServiceCategoryIcon,
  PlatformIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  LockIcon,
  WalletIcon,
  ShieldIcon,
} from '../../components/Icons';

export function LandingPage() {
  const { user, lang, theme, toggleTheme, navigate } = useStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const rtl = lang === 'fa' || lang === 'ar';
  // Persian and Arabic pages use their own digits and thousands separator; a leading "+" reads as "more than".
  const num = (v: string) => {
    if (!rtl) return v;
    const digits = lang === 'fa' ? '۰۱۲۳۴۵۶۷۸۹' : '٠١٢٣٤٥٦٧٨٩';
    const s = v.endsWith('+') ? `+${v.slice(0, -1)}` : v;
    return s.replace(/\d/g, (d) => digits[Number(d)]).replace(/,/g, '٬');
  };

  const metrics = [
    {
      val: num('3,000+'),
      lbl: L(lang, { fa: 'خدمت برای شبکه‌های اجتماعی', en: 'Social media services', ar: 'خدمة للشبكات الاجتماعية', ru: 'услуг для соцсетей', tr: 'sosyal medya hizmeti' }),
    },
    {
      val: num('198'),
      lbl: L(lang, { fa: 'کشور برای شماره مجازی', en: 'Countries for virtual numbers', ar: 'دولة للأرقام الافتراضية', ru: 'стран для виртуальных номеров', tr: 'ülkede sanal numara' }),
    },
    {
      val: num('68+'),
      lbl: L(lang, { fa: 'محصول دیجیتال با تحویل فوری', en: 'Digital products, delivered instantly', ar: 'منتجاً رقمياً بتسليم فوري', ru: 'цифровых товаров с моментальной выдачей', tr: 'anında teslim edilen dijital ürün' }),
    },
    {
      val: num('24/7'),
      lbl: L(lang, { fa: 'تحویل خودکار، شبانه‌روزی', en: 'Automatic delivery, around the clock', ar: 'تسليم تلقائي على مدار الساعة', ru: 'автоматическая выдача круглосуточно', tr: 'günün her saati otomatik teslimat' }),
    },
  ];

  const trust = [
    {
      icon: <LockIcon size={15} />,
      txt: L(lang, { fa: 'نیازی به نصب برنامه نیست', en: 'Nothing to install', ar: 'لا حاجة لتثبيت أي تطبيق', ru: 'Ничего не нужно устанавливать', tr: 'Kurulum gerekmez' }),
    },
    {
      icon: <ShieldIcon size={15} />,
      txt: L(lang, { fa: 'اگر سفارش انجام نشود، پولت برمی‌گردد', en: 'Your money back if an order fails', ar: 'نعيد أموالك إذا لم يُنفَّذ الطلب', ru: 'Вернём деньги, если заказ не выполнен', tr: 'Sipariş tamamlanmazsa paran iade edilir' }),
    },
    {
      icon: <WalletIcon size={15} />,
      txt: L(lang, { fa: 'با دعوت دوستان امتیاز رایگان بگیر', en: 'Free points for inviting friends', ar: 'نقاط مجانية عند دعوة أصدقائك', ru: 'Бесплатные баллы за приглашённых друзей', tr: 'Arkadaşını davet et, ücretsiz puan kazan' }),
    },
  ];

  const steps = [
    {
      title: L(lang, { fa: 'حساب بساز', en: 'Create your account', ar: 'أنشئ حسابك', ru: 'Создайте аккаунт', tr: 'Hesabını oluştur' }),
      desc: L(lang, {
        fa: 'با ایمیل یا شماره موبایل، در کمتر از یک دقیقه ثبت‌نام کن؛ روی موبایل و کامپیوتر.',
        en: 'Sign up with your email or phone number in under a minute, on your phone or your computer.',
        ar: 'سجّل ببريدك الإلكتروني أو رقم هاتفك في أقل من دقيقة، من الجوال أو الكمبيوتر.',
        ru: 'Зарегистрируйтесь по электронной почте или номеру телефона меньше чем за минуту — с телефона или компьютера.',
        tr: 'E-posta adresin ya da telefon numaranla bir dakikadan kısa sürede kaydol; telefondan da bilgisayardan da.',
      }),
    },
    {
      title: L(lang, { fa: 'کیف پولت را شارژ کن', en: 'Top up your wallet', ar: 'اشحن محفظتك', ru: 'Пополните кошелёк', tr: 'Cüzdanına bakiye yükle' }),
      desc: L(lang, {
        fa: 'با حساب‌پی، بایننس‌پی یا ارز دیجیتال پرداخت کن؛ یا با دعوت دوستان و کد هدیه امتیاز رایگان جمع کن.',
        en: 'Pay with HesabPay, Binance Pay or crypto, or collect free points from invites and gift codes.',
        ar: 'ادفع عبر حساب باي أو باينانس باي أو العملات الرقمية، أو اجمع نقاطاً مجانية من دعوة الأصدقاء وأكواد الهدايا.',
        ru: 'Оплатите через HesabPay, Binance Pay или криптовалютой — или соберите бесплатные баллы за приглашения и подарочные коды.',
        tr: 'HesabPay, Binance Pay ya da kriptoyla öde veya davetler ve hediye kodlarıyla ücretsiz puan topla.',
      }),
    },
    {
      title: L(lang, { fa: 'سفارش بده، فوری تحویل بگیر', en: 'Order and receive it instantly', ar: 'اطلب واستلم فوراً', ru: 'Закажите и получите сразу', tr: 'Sipariş ver, anında al' }),
      desc: L(lang, {
        fa: 'کد پیامک، اطلاعات ورود حساب یا روند پیشرفت سفارشت، همین که آماده شود در پنل نمایش داده می‌شود.',
        en: 'Your SMS code, account login or order progress appears in your panel the moment it’s ready.',
        ar: 'يظهر رمز الرسالة أو بيانات دخول الحساب أو تقدّم طلبك في لوحتك فور جاهزيته.',
        ru: 'Код из СМС, данные для входа или ход выполнения заказа появятся в панели, как только они будут готовы.',
        tr: 'SMS kodun, hesap giriş bilgilerin ya da sipariş durumun hazır olur olmaz panelinde görünür.',
      }),
    },
  ];

  const faqs = [
    {
      q: L(lang, { fa: 'کیف پول یک‌تپ را چطور شارژ کنم؟', en: 'How do I top up my YekTap wallet?', ar: 'كيف أشحن محفظتي في YekTap؟', ru: 'Как пополнить кошелёк YekTap?', tr: 'YekTap cüzdanıma nasıl bakiye yüklerim?' }),
      a: L(lang, {
        fa: 'در بخش کیف پول یکی از این روش‌ها را انتخاب کن: حساب‌پی، بایننس‌پی، یا تتر و یواس‌دی‌سی روی شبکهٔ بایننس اسمارت‌چین. داخل تلگرام با استارز تلگرام هم می‌توانی پرداخت کنی. بعد از ثبت شناسهٔ تراکنش، پرداخت خودکار بررسی و به موجودی‌ات اضافه می‌شود.',
        en: 'Open Wallet and pick HesabPay, Binance Pay, or USDT/USDC on BNB Smart Chain (BEP20). Inside Telegram you can also pay with Telegram Stars. Once you submit the transaction ID, we check the payment and add it to your balance automatically.',
        ar: 'من قسم المحفظة اختر حساب باي أو باينانس باي أو تيثر ويو إس دي سي على شبكة بي إن بي الذكية. وداخل تيليجرام يمكنك الدفع بنجوم تيليجرام أيضاً. بعد إرسال رقم المعاملة نتحقق من الدفعة ونضيفها إلى رصيدك تلقائياً.',
        ru: 'Откройте «Кошелёк» и выберите HesabPay, Binance Pay или USDT/USDC в сети BNB Smart Chain (BEP20). В Telegram можно оплатить и звёздами Telegram. После отправки номера транзакции мы проверим платёж и автоматически зачислим его на баланс.',
        tr: 'Cüzdan bölümünü aç; HesabPay, Binance Pay ya da BNB Smart Chain (BEP20) ağında USDT/USDC seç. Telegram içinde Telegram Yıldızları ile de ödeyebilirsin. İşlem numarasını gönderdiğinde ödemeyi kontrol eder, bakiyene otomatik ekleriz.',
      }),
    },
    {
      q: L(lang, { fa: 'بدون شارژ کیف پول هم می‌توانم سفارش بدهم؟', en: 'Can I order without topping up?', ar: 'هل يمكنني الطلب دون شحن المحفظة؟', ru: 'Можно ли заказывать без пополнения?', tr: 'Bakiye yüklemeden sipariş verebilir miyim?' }),
      a: L(lang, {
        fa: 'بله. با فرستادن لینک دعوت برای دوستانت یا واردکردن کد هدیه امتیاز جمع کن و شماره مجازی یا خدمات شبکه‌های اجتماعی را با همان امتیاز بخر.',
        en: 'Yes. Collect points by sharing your invite link or redeeming gift codes, then use them to pay for virtual numbers or social media services.',
        ar: 'نعم. اجمع النقاط بمشاركة رابط الدعوة مع أصدقائك أو بإدخال أكواد الهدايا، ثم ادفع بها ثمن الأرقام الافتراضية أو خدمات الشبكات الاجتماعية.',
        ru: 'Да. Копите баллы, делясь пригласительной ссылкой или активируя подарочные коды, и оплачивайте ими виртуальные номера и услуги для соцсетей.',
        tr: 'Evet. Davet bağlantını paylaşarak ya da hediye kodu kullanarak puan topla; sanal numara ve sosyal medya hizmetlerini bu puanlarla öde.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر پیامکی به شماره مجازی نیاید چه می‌شود؟', en: 'What if the virtual number never gets an SMS?', ar: 'ماذا لو لم تصل رسالة إلى الرقم الافتراضي؟', ru: 'Что делать, если на номер не пришло СМС?', tr: 'Sanal numaraya SMS gelmezse ne olur?' }),
      a: L(lang, {
        fa: 'تا وقتی کدی نرسیده، می‌توانی شماره را از بخش سفارش‌ها لغو کنی؛ پول یا امتیازت همان لحظه برمی‌گردد.',
        en: 'As long as no code has arrived, you can cancel the number from Orders and your money or points come back right away.',
        ar: 'ما دام الرمز لم يصل، يمكنك إلغاء الرقم من صفحة الطلبات، ويعود رصيدك أو نقاطك فوراً.',
        ru: 'Пока код не пришёл, номер можно отменить в разделе «Заказы» — деньги или баллы сразу вернутся.',
        tr: 'Kod gelmediği sürece numarayı Siparişler bölümünden iptal edebilirsin; paran ya da puanın hemen geri yüklenir.',
      }),
    },
    {
      q: L(lang, { fa: 'اگر سفارشم انجام نشود، پولم چه می‌شود؟', en: 'What happens to my money if an order fails?', ar: 'ماذا يحدث لأموالي إذا لم يُنفَّذ الطلب؟', ru: 'Что будет с деньгами, если заказ не выполнится?', tr: 'Sipariş tamamlanmazsa param ne olur?' }),
      a: L(lang, {
        fa: 'اگر سفارش انجام نشود، مبلغ خودکار به کیف پولت برمی‌گردد. اگر سفارش شبکه‌های اجتماعی فقط بخشی انجام شود، هزینهٔ بخش انجام‌نشده را پس می‌گیری.',
        en: 'If an order can’t be completed, the money goes straight back to your wallet. If a social media order is only partly delivered, you get back the cost of the undelivered part.',
        ar: 'إذا لم يُنفَّذ الطلب، يعود المبلغ إلى محفظتك تلقائياً. وإذا نُفِّذ طلب الشبكات الاجتماعية جزئياً، نعيد إليك قيمة الجزء غير المنفَّذ.',
        ru: 'Если заказ не удалось выполнить, деньги автоматически вернутся на кошелёк. Если заказ для соцсетей выполнен частично, вы получите обратно стоимость невыполненной части.',
        tr: 'Sipariş tamamlanamazsa tutar otomatik olarak cüzdanına döner. Sosyal medya siparişi kısmen teslim edilirse, teslim edilmeyen kısmın ücreti iade edilir.',
      }),
    },
    {
      q: L(lang, { fa: 'خدمات «به‌زودی» کی فعال می‌شوند؟', en: 'When will the “Soon” services open?', ar: 'متى تتوفر الخدمات الموسومة «قريباً»؟', ru: 'Когда заработают сервисы с пометкой «Скоро»?', tr: '“Yakında” hizmetleri ne zaman açılacak?' }),
      a: L(lang, {
        fa: 'در حال آماده‌کردن اشتراک‌های ویژه و شارژ سیم‌کارت هستیم. روزی که فعال شوند، در پنل خبرت می‌کنیم.',
        en: 'We’re finishing the setup for premium subscriptions and SIM top-ups. You’ll get a notification in your panel the day they go live.',
        ar: 'نعمل على تجهيز الاشتراكات المميزة وشحن الشرائح، وسنخبرك بإشعار في لوحتك يوم إطلاقها.',
        ru: 'Мы заканчиваем подключение премиум-подписок и пополнения сим-карт. В день запуска вы получите уведомление в панели.',
        tr: 'Premium abonelikleri ve SIM kontör yüklemeyi hazırlamayı bitiriyoruz. Yayına girdikleri gün panelinde bildirim alacaksın.',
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

  useEffect(() => {
    document.title = L(lang, {
      fa: 'یک‌تپ | شماره مجازی، رشد شبکه‌های اجتماعی و حساب‌های دیجیتال',
      en: 'YekTap — Virtual numbers, social media growth and digital accounts',
      ar: 'YekTap — أرقام افتراضية ونمو على الشبكات الاجتماعية وحسابات رقمية',
      ru: 'YekTap — виртуальные номера, продвижение в соцсетях и цифровые аккаунты',
      tr: 'YekTap — Sanal numaralar, sosyal medya büyümesi ve dijital hesaplar',
    });
  }, [lang]);

  // "Your digital world, / all in YekTap." — the second clause carries the accent.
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

  return (
    <div class="landing-page" ref={rootRef}>
      <a class="landing-skip" href="#main">
        {L(lang, { fa: 'رفتن به محتوا', en: 'Skip to content', ar: 'انتقل إلى المحتوى', ru: 'К содержимому', tr: 'İçeriğe geç' })}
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
            <img class="lp-brand-icon" src={appIcon} alt="" width={36} height={36} />
            <span class="lp-brand-name">{tr(lang, 'brand')}</span>
            <span class="lp-brand-tag">{tr(lang, 'brand_sub')}</span>
          </a>

          <div class="lp-header-actions">
            <nav class="lp-nav" aria-label={L(lang, { fa: 'بخش‌های صفحه', en: 'Page sections', ar: 'أقسام الصفحة', ru: 'Разделы страницы', tr: 'Sayfa bölümleri' })}>
              <a href="#services">{tr(lang, 'services_nav')}</a>
              <a href="#faq">{tr(lang, 'faq_nav')}</a>
            </nav>
            <LangSwitcher />
            <button
              type="button"
              class="lp-icon-btn"
              aria-label={theme === 'dark' ? L(lang, { fa: 'حالت روشن', en: 'Light mode', ar: 'الوضع الفاتح', ru: 'Светлая тема', tr: 'Açık tema' }) : L(lang, { fa: 'حالت تیره', en: 'Dark mode', ar: 'الوضع الداكن', ru: 'Тёмная тема', tr: 'Koyu tema' })}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>
            <button type="button" class="lp-header-cta" onClick={() => navigate(ctaTarget)}>
              {user ? tr(lang, 'open_panel') : tr(lang, 'sign_in')}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ---------- Hero ---------- */}
        <section class="lp-hero" aria-labelledby="landing-hero-title">
          <div class="lp-tile" aria-hidden="true">
            <img src={appIcon} alt="" width={132} height={132} fetchpriority="high" />
          </div>

          <p class="lp-eyebrow">
            <span class="lp-eyebrow-rule" aria-hidden="true" />
            {tr(lang, 'hero_eyebrow')}
            <span class="lp-eyebrow-rule" aria-hidden="true" />
          </p>

          <h1 id="landing-hero-title" class="lp-hero-title">
            <span>{tightPunct(h1Lead)}</span>
            {h1Accent && <span class="lp-hero-accent">{tightPunct(h1Accent)}</span>}
          </h1>

          <p class="lp-hero-lead">{tr(lang, 'hero_p')}</p>

          <div class="lp-dock">
            <button type="button" class="lp-dock-btn is-primary" onClick={() => navigate(user ? '/panel' : '/register')}>
              <span class="lp-dock-icon" aria-hidden="true"><GlobeIcon size={20} /></span>
              <span class="lp-dock-text">
                <small>{L(lang, { fa: 'در مرورگر', en: 'On the web', ar: 'على الويب', ru: 'В браузере', tr: 'Web’de' })}</small>
                <strong>{user ? tr(lang, 'hero_cta_primary') : tr(lang, 'hero_cta_secondary')}</strong>
              </span>
            </button>
            <a class="lp-dock-btn" href={botUrl} target="_blank" rel="noopener noreferrer">
              <span class="lp-dock-icon lp-tg" aria-hidden="true"><PlatformIcon id="telegram" size={19} /></span>
              <span class="lp-dock-text">
                <small>{L(lang, { fa: 'در تلگرام', en: 'In Telegram', ar: 'في تيليجرام', ru: 'В Telegram', tr: 'Telegram’da' })}</small>
                <strong>{L(lang, { fa: 'ربات یک‌تپ', en: 'YekTap bot', ar: 'بوت YekTap', ru: 'Бот YekTap', tr: 'YekTap botu' })}</strong>
              </span>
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
        </section>

        {/* ---------- Numbers ---------- */}
        <section class="lp-wrap" aria-label={L(lang, { fa: 'یک‌تپ در یک نگاه', en: 'YekTap at a glance', ar: 'YekTap في لمحة', ru: 'YekTap в цифрах', tr: 'Bir bakışta YekTap' })} data-reveal>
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
        <section id="services" class="lp-section lp-wrap" aria-labelledby="landing-services-title">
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
                    class={`lp-card ${svc.soon ? 'is-soon' : ''}`}
                    disabled={svc.soon}
                    onClick={() => navigate(user ? svc.route : '/register')}
                  >
                    <span class="lp-card-top">
                      <span class={`lp-card-icon accent-${svc.accent}`}>
                        <ServiceCategoryIcon id={svc.id} size={24} />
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
                ar: 'من التسجيل إلى أول طلب في دقائق.',
                ru: 'От регистрации до первого заказа — за пару минут.',
                tr: 'Kayıttan ilk siparişe birkaç dakikada.',
              }))}
            </h2>
          </div>
          <ol class="lp-steps" role="list" data-reveal>
            {steps.map((st, i) => (
              <li key={st.title} class="lp-step">
                <span class="lp-step-num" aria-hidden="true">{num(String(i + 1))}</span>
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
              {L(lang, { fa: 'پیش از شروع، این‌ها را بدان', en: 'Good to know before you start', ar: 'ما يفيدك معرفته قبل البدء', ru: 'Что полезно знать заранее', tr: 'Başlamadan önce bilmen gerekenler' })}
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
          <div class="lp-contact" data-reveal>
            <div class="lp-contact-id">
              <h2>
                {user
                  ? L(lang, { fa: 'از همان‌جا که بودی ادامه بده', en: 'Pick up where you left off', ar: 'تابع من حيث توقفت', ru: 'Продолжайте с того места, где остановились', tr: 'Kaldığın yerden devam et' })
                  : L(lang, { fa: 'با یک حساب رایگان شروع کن', en: 'Start with a free account', ar: 'ابدأ بحساب مجاني', ru: 'Начните с бесплатного аккаунта', tr: 'Ücretsiz bir hesapla başla' })}
              </h2>
              <p>
                {L(lang, {
                  fa: 'ثبت‌نام کمتر از یک دقیقه طول می‌کشد؛ هر وقت آماده بودی کیف پولت را شارژ کن.',
                  en: 'Sign-up takes less than a minute. Top up whenever you’re ready.',
                  ar: 'التسجيل يستغرق أقل من دقيقة، واشحن محفظتك متى شئت.',
                  ru: 'Регистрация занимает меньше минуты, а пополнить кошелёк можно когда удобно.',
                  tr: 'Kayıt bir dakikadan kısa sürer; bakiyeni istediğin zaman yükle.',
                })}
              </p>
            </div>
            <div class="lp-contact-links">
              <button type="button" class="lp-contact-link is-primary" onClick={() => navigate(user ? '/panel' : '/register')}>
                <GlobeIcon size={18} />
                <span>{user ? tr(lang, 'open_panel') : tr(lang, 'hero_cta_secondary')}</span>
              </button>
              <a class="lp-contact-link" href={botUrl} target="_blank" rel="noopener noreferrer">
                <span class="lp-tg"><PlatformIcon id="telegram" size={18} /></span>
                <span>{L(lang, { fa: 'ربات تلگرام', en: 'Telegram bot', ar: 'بوت تيليجرام', ru: 'Бот в Telegram', tr: 'Telegram botu' })}</span>
              </a>
              <button type="button" class="lp-contact-link" onClick={() => navigate('/login')}>
                <LockIcon size={17} />
                <span>{tr(lang, 'sign_in')}</span>
              </button>
            </div>
          </div>

          <div class="lp-footer-bottom">
            <span class="lp-footer-brand">
              <img src={appIcon} alt="" width={24} height={24} />
              <strong>{tr(lang, 'brand')}</strong>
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
