import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import type { DigitalProductItem } from '../../types';
import { tr, L, formatMoneyUsd, formatMoneyCents } from '../../i18n';
import { MonitorIcon, SearchIcon, RefreshIcon, CopyIcon, CheckIcon } from '../../components/Icons';

interface DigitalCatalogRes {
  categories: Array<{ id: string; labelEn: string; labelFa: string }>;
  items: DigitalProductItem[];
  total: number;
  markupPercent: number;
  configured: boolean;
}

function ProductThumb({ src, alt }: { src: string | null; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span class="svc-icon-box accent-emerald" style={{ width: '48px', height: '48px', borderRadius: '12px' }}>
        <MonitorIcon size={22} />
      </span>
    );
  }
  return <img src={src} alt={alt} class="digital-thumb" loading="lazy" onError={() => setBroken(true)} />;
}

export function DigitalAccountsPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';

  const [tab, setTab] = useState<'catalog' | 'orders'>('catalog');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<DigitalCatalogRes | null>(null);

  const [selected, setSelected] = useState<DigitalProductItem | null>(null);
  const [qty, setQty] = useState(1);
  const [emails, setEmails] = useState<string[]>(['']);
  const [buying, setBuying] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(query), 220);
    return () => clearTimeout(t);
  }, [query]);

  // Ignore responses that arrive after a newer request (fast filter/search changes).
  const latestReq = useRef(0);

  const loadCatalog = useCallback(
    async (forceRefresh = false) => {
      const reqId = ++latestReq.current;
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          category,
          inStockOnly: String(inStockOnly),
        });
        if (debouncedQ) qs.set('query', debouncedQ);
        if (forceRefresh) qs.set('refresh', '1');
        const data = await api.get<DigitalCatalogRes>(`/api/digital/catalog?${qs.toString()}`);
        if (reqId !== latestReq.current) return;
        setCatalog(data);
      } catch (err: unknown) {
        if (reqId === latestReq.current) showError(err);
      } finally {
        if (reqId === latestReq.current) setLoading(false);
      }
    },
    [category, debouncedQ, inStockOnly, showError]
  );

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  const openProduct = (p: DigitalProductItem) => {
    setSelected(p);
    setQty(1);
    setEmails(['']);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateQty = (next: number) => {
    const clamped = Math.max(1, Math.min(20, Math.round(next) || 1));
    setQty(clamped);
    setEmails((prev) => {
      const copy = [...prev];
      while (copy.length < clamped) copy.push('');
      return copy.slice(0, clamped);
    });
  };

  const buyProduct = async (paymentMethod: 'wallet' | 'points') => {
    if (!selected) return;
    if (selected.requiresEmailActivation) {
      const valid = emails.slice(0, qty).every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()));
      if (!valid) {
        showToast(L(lang, { fa: 'لطفاً ایمیل معتبر برای فعال‌سازی وارد کنید', en: 'Enter a valid email address for activation', ar: 'أدخل بريدًا إلكترونيًا صالحًا للتفعيل', ru: 'Введите корректный email для активации', tr: 'Etkinleştirme için geçerli bir e-posta adresi girin' }));
        return;
      }
    }

    setBuying(true);
    try {
      const payload: Record<string, unknown> = {
        productId: selected.id,
        quantity: qty,
        paymentMethod,
      };
      if (selected.requiresEmailActivation) {
        if (qty === 1) payload.email = emails[0].trim();
        else payload.emails = emails.slice(0, qty).map((e) => e.trim());
      }
      const res = await api.post<{ status: string }>('/api/digital/buy', payload);
      await refreshBootstrap();
      setSelected(null);
      setTab('orders');
      showToast(
        res.status === 'delivered'
          ? L(lang, { fa: 'حساب دیجیتال با موفقیت تحویل شد!', en: 'Account delivered instantly!', ar: 'تم تسليم الحساب فورًا!', ru: 'Аккаунт выдан мгновенно!', tr: 'Hesap anında teslim edildi!' })
          : L(lang, { fa: 'سفارش فعال‌سازی ثبت شد!', en: 'Activation order placed!', ar: 'تم تقديم طلب التفعيل!', ru: 'Заказ на активацию оформлен!', tr: 'Etkinleştirme siparişi oluşturuldu!' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBuying(false);
    }
  };

  const checkOrder = async (providerOrderId: string) => {
    setCheckingId(providerOrderId);
    try {
      const res = await api.post<{ status: string }>('/api/digital/status', { providerOrderId });
      await refreshBootstrap();
      showToast(`${L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' })}: ${res.status}`);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setCheckingId(null);
    }
  };

  const copyKey = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(L(lang, { fa: 'اطلاعات حساب کپی شد', en: 'Credentials copied', ar: 'تم نسخ بيانات الحساب', ru: 'Данные аккаунта скопированы', tr: 'Hesap bilgileri kopyalandı' }));
    } catch {}
  };

  const digitalOrders = bootstrap?.digitalOrders || [];
  const totalUsd = selected ? selected.retailPriceUsd * qty : 0;
  const totalPts = selected ? selected.requiredPoints * qty : 0;

  if (selected) {
    return (
      <div>
        <div class="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => setSelected(null)}>
              {L(lang, { fa: '→ بازگشت به فروشگاه', en: '← Back to Store', ar: '→ العودة إلى المتجر', ru: '← Назад в магазин', tr: '← Mağazaya dön' })}
            </button>
            <div>
              <h1>{selected.name}</h1>
              <p>{L(lang, { fa: 'مشخصات محصول و تکمیل سفارش', en: 'Product details & instant checkout', ar: 'تفاصيل المنتج والدفع الفوري', ru: 'Описание товара и быстрое оформление', tr: 'Ürün detayları ve hızlı ödeme' })}</p>
            </div>
          </div>
        </div>

        <div class="two-col" style={{ alignItems: 'start' }}>
          <section class="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <ProductThumb src={selected.imageUrl} alt={selected.name} />
              <div>
                <div style={{ fontSize: '18px', fontWeight: 900 }}>{selected.name}</div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                  <span class={`badge ${selected.requiresEmailActivation ? 'badge-sky' : 'badge-live'}`}>
                    {selected.requiresEmailActivation
                      ? L(lang, { fa: 'فعال‌سازی روی ایمیل شما', en: 'Email Activation', ar: 'التفعيل عبر البريد الإلكتروني', ru: 'Активация по email', tr: 'E-posta ile etkinleştirme' })
                      : L(lang, { fa: 'تحویل آنی کلید / اکانت', en: 'Instant Delivery', ar: 'تسليم فوري', ru: 'Мгновенная выдача', tr: 'Anında teslimat' })}
                  </span>
                  {selected.sold > 0 && (
                    <span class="badge badge-muted">{selected.sold.toLocaleString()}+ {L(lang, { fa: 'فروش', en: 'sold', ar: 'مبيعات', ru: 'продано', tr: 'satıldı' })}</span>
                  )}
                </div>
              </div>
            </div>

            {selected.description ? (
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '14px',
                  background: 'var(--surface-2)',
                  border: '1px solid var(--hairline)',
                  fontSize: '13px',
                  lineHeight: 1.75,
                  color: 'var(--ink-2)',
                  whiteSpace: 'pre-line',
                }}
                dir="ltr"
              >
                {selected.description}
              </div>
            ) : (
              <div class="empty-box">{L(lang, { fa: 'تحویل خودکار بلافاصله پس از پرداخت.', en: 'Automated delivery immediately after checkout.', ar: 'تسليم تلقائي فور إتمام الدفع.', ru: 'Автоматическая выдача сразу после оплаты.', tr: 'Ödemeden hemen sonra otomatik teslimat.' })}</div>
            )}
          </section>

          <section class="card" style={{ position: 'sticky', top: '84px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 800 }}>
              {L(lang, { fa: 'تکمیل سفارش', en: 'Checkout', ar: 'إتمام الطلب', ru: 'Оформление заказа', tr: 'Ödeme' })}
            </h2>

            <div class="list-stack" style={{ gap: '14px' }}>
              <div class="field" style={{ marginBottom: 0 }}>
                <label>{L(lang, { fa: 'تعداد', en: 'Quantity', ar: 'الكمية', ru: 'Количество', tr: 'Miktar' })}</label>
                <input
                  class="input"
                  type="number"
                  dir="ltr"
                  min={1}
                  max={20}
                  value={qty}
                  onInput={(e) => updateQty(Number((e.target as HTMLInputElement).value))}
                />
              </div>

              {selected.requiresEmailActivation && (
                <div class="list-stack" style={{ gap: '8px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sky-600)' }}>
                    {selected.activationPrompt || (L(lang, { fa: 'ایمیل خود را برای فعال‌سازی اشتراک وارد کنید:', en: 'Enter the email address for activation:', ar: 'أدخل البريد الإلكتروني للتفعيل:', ru: 'Введите email для активации:', tr: 'Etkinleştirme için e-posta adresini girin:' }))}
                  </div>
                  {emails.slice(0, qty).map((val, idx) => (
                    <input
                      key={idx}
                      class="input"
                      type="email"
                      dir="ltr"
                      required
                      placeholder={qty > 1 ? `Email #${idx + 1}` : 'your-email@gmail.com'}
                      value={val}
                      onInput={(e) => {
                        const next = [...emails];
                        next[idx] = (e.target as HTMLInputElement).value;
                        setEmails(next);
                      }}
                    />
                  ))}
                </div>
              )}

              <div class="item-row" style={{ background: 'var(--sky-50)', borderColor: 'var(--sky-200)' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>{L(lang, { fa: 'مبلغ کل', en: 'Total Price', ar: 'السعر الإجمالي', ru: 'Итого', tr: 'Toplam tutar' })}</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--sky-600)' }}>
                    {formatMoneyUsd(totalUsd, currency, afnPerUsd, lang)}
                  </div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>{L(lang, { fa: 'معادل امتیاز', en: 'Or Points', ar: 'أو بالنقاط', ru: 'Или баллами', tr: 'Veya puan' })}</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--emerald)' }}>
                    {totalPts.toLocaleString()} {tr(lang, 'pts')}
                  </div>
                </div>
              </div>

              <div class="list-stack" style={{ gap: '8px' }}>
                <button type="button" class="btn btn-navy" style={{ width: '100%', height: '44px' }} disabled={buying} onClick={() => buyProduct('wallet')}>
                  {tr(lang, 'pay_wallet')}
                </button>
                <button type="button" class="btn btn-emerald" style={{ width: '100%', height: '44px' }} disabled={buying} onClick={() => buyProduct('points')}>
                  {tr(lang, 'pay_points')}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'digital_title')}</h1>
          <p>{tr(lang, 'digital_sub')}</p>
        </div>
        <div class="seg-bar" style={{ marginBottom: 0 }}>
          <button type="button" class={`seg-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
            {L(lang, { fa: 'فروشگاه', en: 'Store', ar: 'المتجر', ru: 'Магазин', tr: 'Mağaza' })}
          </button>
          <button type="button" class={`seg-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            {L(lang, { fa: 'اکانت‌های من', en: 'My Accounts', ar: 'حساباتي', ru: 'Мои аккаунты', tr: 'Hesaplarım' })} ({digitalOrders.length})
          </button>
        </div>
      </div>

      {tab === 'catalog' ? (
        <>
          <div class="chip-strip">
            {(catalog?.categories || [
              { id: 'all', labelEn: 'All', labelFa: 'همه' },
              { id: 'ai', labelEn: 'AI & APIs', labelFa: 'هوش مصنوعی' },
              { id: 'vpn', labelEn: 'VPN & Proxy', labelFa: 'وی‌پی‌ان و پروکسی' },
              { id: 'design', labelEn: 'Design & Video', labelFa: 'طراحی و ویدیو' },
              { id: 'streaming', labelEn: 'Streaming', labelFa: 'فیلم و موزیک' },
              { id: 'productivity', labelEn: 'Productivity', labelFa: 'اداری و ایمیل' },
              { id: 'dev', labelEn: 'Dev & Cloud', labelFa: 'برنامه‌نویسی' },
            ]).map((c) => (
              <button
                key={c.id}
                type="button"
                class={`chip-btn ${category === c.id ? 'active' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                <span>{isFa ? c.labelFa : c.labelEn}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <input
                class="input"
                placeholder={L(lang, { fa: 'جستجو (مثلاً ChatGPT، CapCut، Canva، VPN)…', en: 'Search (e.g. ChatGPT, CapCut, Canva, VPN)…', ar: 'ابحث (مثل ChatGPT، CapCut، Canva، VPN)…', ru: 'Поиск (напр. ChatGPT, CapCut, Canva, VPN)…', tr: 'Ara (ör. ChatGPT, CapCut, Canva, VPN)…' })}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
              <span style={{ position: 'absolute', top: '13px', insetInlineEnd: '12px', color: 'var(--ink-3)', pointerEvents: 'none' }}>
                <SearchIcon size={15} />
              </span>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
              <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly((e.target as HTMLInputElement).checked)} />
              <span>{L(lang, { fa: 'فقط موجود', en: 'In stock only', ar: 'المتوفر فقط', ru: 'Только в наличии', tr: 'Yalnızca stoktakiler' })}</span>
            </label>

            <button type="button" class="btn btn-soft btn-sm" onClick={() => loadCatalog(true)}>
              <RefreshIcon size={14} />
              <span>{tr(lang, 'refresh')}</span>
            </button>
          </div>

          {!loading && catalog && !catalog.configured ? (
            <div class="card empty-box">
              {L(lang, { fa: 'درگاه حساب‌های دیجیتال (ProdSeller) هنوز تنظیم نشده است. مدیر می‌تواند از پنل مدیریت کلید API را وارد کند.', en: 'Digital Accounts gateway (ProdSeller) is not configured yet. Set the API key in Admin -> Settings.', ar: 'لم يتم إعداد بوابة الحسابات الرقمية (ProdSeller) بعد. أدخل مفتاح API من الإدارة ← الإعدادات.', ru: 'Шлюз цифровых аккаунтов (ProdSeller) ещё не настроен. Укажите API-ключ в разделе Админ -> Настройки.', tr: 'Dijital hesap ağ geçidi (ProdSeller) henüz yapılandırılmadı. API anahtarını Yönetim -> Ayarlar bölümünden girin.' })}
            </div>
          ) : loading ? (
            <div class="card empty-box">{L(lang, { fa: 'در حال بارگذاری محصولات…', en: 'Loading digital accounts…', ar: 'جارٍ تحميل الحسابات الرقمية…', ru: 'Загрузка цифровых аккаунтов…', tr: 'Dijital hesaplar yükleniyor…' })}</div>
          ) : !catalog || catalog.items.length === 0 ? (
            <div class="card empty-box">{L(lang, { fa: 'محصولی با این فیلتر یافت نشد.', en: 'No products matched your filter.', ar: 'لا توجد منتجات مطابقة للتصفية.', ru: 'Нет товаров по вашему фильтру.', tr: 'Filtreyle eşleşen ürün bulunamadı.' })}</div>
          ) : (
            <div class="digital-grid">
              {catalog.items.map((p) => (
                <div key={p.id} class={`digital-card ${!p.inStock ? 'is-oos' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <ProductThumb src={p.imageUrl} alt={p.name} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 900, fontSize: '14.5px', lineHeight: 1.4 }}>{p.name}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '6px' }}>
                        {!p.inStock ? (
                          <span class="badge badge-danger">{L(lang, { fa: 'ناموجود', en: 'Out of Stock', ar: 'غير متوفر', ru: 'Нет в наличии', tr: 'Stokta yok' })}</span>
                        ) : p.requiresEmailActivation ? (
                          <span class="badge badge-sky">{L(lang, { fa: 'فعال‌سازی روی ایمیل', en: 'Email Activation', ar: 'التفعيل عبر البريد الإلكتروني', ru: 'Активация по email', tr: 'E-posta ile etkinleştirme' })}</span>
                        ) : (
                          <span class="badge badge-live">{L(lang, { fa: 'تحویل آنی', en: 'Instant Key', ar: 'مفتاح فوري', ru: 'Мгновенный ключ', tr: 'Anında anahtar' })}</span>
                        )}
                        {p.sold > 0 && (
                          <span class="badge badge-muted">{p.sold.toLocaleString()}+ {L(lang, { fa: 'فروش', en: 'sold', ar: 'مبيعات', ru: 'продано', tr: 'satıldı' })}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {p.description && (
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: 'var(--ink-3)',
                        lineHeight: 1.55,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {p.description}
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--hairline)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 900, fontSize: '16px', color: 'var(--sky-600)' }}>
                        {formatMoneyUsd(p.retailPriceUsd, currency, afnPerUsd, lang)}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>
                        {p.requiredPoints.toLocaleString()} {tr(lang, 'pts')}
                      </div>
                    </div>
                    <button
                      type="button"
                      class="btn btn-navy btn-sm"
                      disabled={!p.inStock}
                      onClick={() => openProduct(p)}
                    >
                      {p.inStock ? L(lang, { fa: 'مشاهده و خرید', en: 'View & Buy', ar: 'عرض وشراء', ru: 'Подробнее и купить', tr: 'İncele ve satın al' }) : L(lang, { fa: 'ناموجود', en: 'Sold Out', ar: 'نفدت الكمية', ru: 'Распродано', tr: 'Tükendi' })}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div class="list-stack">
          {digitalOrders.length === 0 ? (
            <div class="card empty-box">{tr(lang, 'no_orders_yet')}</div>
          ) : (
            digitalOrders.map((o) => (
              <div key={o.providerOrderId} class="card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <ProductThumb src={o.productImage} alt={o.productName} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>{o.productName}</strong>
                        <span class={`badge ${o.status === 'delivered' ? 'badge-live' : o.status === 'failed' ? 'badge-danger' : 'badge-sky'}`}>
                          {o.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '3px' }} dir="ltr">
                        #{o.providerOrderId.slice(0, 10)} · ×{o.quantity} ·{' '}
                        {o.paymentMethod === 'points'
                          ? `${o.pointsSpent} ${tr(lang, 'pts')}`
                          : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}
                      </div>
                    </div>
                  </div>

                  {o.status !== 'delivered' && (
                    <button
                      type="button"
                      class="btn btn-soft btn-sm"
                      disabled={checkingId === o.providerOrderId}
                      onClick={() => checkOrder(o.providerOrderId)}
                    >
                      <RefreshIcon size={13} />
                      <span>{L(lang, { fa: 'بررسی تحویل', en: 'Check Delivery', ar: 'التحقق من التسليم', ru: 'Проверить выдачу', tr: 'Teslimatı kontrol et' })}</span>
                    </button>
                  )}
                </div>

                {o.activationEmails.length > 0 && (
                  <div style={{ fontSize: '12px', color: 'var(--ink-2)', marginTop: '10px' }} dir="ltr">
                    {L(lang, { fa: 'ایمیل فعال‌سازی', en: 'Activation email', ar: 'بريد التفعيل', ru: 'Email для активации', tr: 'Aktivasyon e-postası' })}: <strong>{o.activationEmails.join(', ')}</strong>
                  </div>
                )}

                {o.deliveredKeys.length > 0 && (
                  <div class="list-stack" style={{ gap: '6px', marginTop: '8px' }}>
                    {o.deliveredKeys.map((k, idx) => (
                      <div key={idx} class="key-vault" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                        <span dir="ltr">{k}</span>
                        <button type="button" class="btn btn-soft btn-sm" aria-label={L(lang, { fa: 'کپی اطلاعات', en: 'Copy credential', ar: 'نسخ بيانات الدخول', ru: 'Копировать данные', tr: 'Bilgiyi kopyala' })} onClick={() => copyKey(k)}>
                          <CopyIcon size={13} />
                          <span>{L(lang, { fa: 'کپی', en: 'Copy', ar: 'نسخ', ru: 'Копировать', tr: 'Kopyala' })}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {o.activationInstructions.length > 0 && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--emerald-soft)',
                      color: 'var(--emerald)',
                      fontSize: '12.5px',
                      lineHeight: 1.6,
                    }}
                  >
                    {o.activationInstructions.map((line, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <CheckIcon size={14} />
                        <span>{line}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
