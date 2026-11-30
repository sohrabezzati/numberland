import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import type { SmmServiceItem } from '../../types';
import { tr, L, formatMoneyUsd, formatMoneyCents } from '../../i18n';
import { PlatformIcon, RefreshIcon, SearchIcon } from '../../components/Icons';

interface CatalogRes {
  platforms: Array<{ id: string; labelEn: string; labelFa: string }>;
  categories: Array<{ categoryEn: string; categoryFa: string; count: number }>;
  items: SmmServiceItem[];
  total: number;
  page: number;
  totalPages: number;
  markupPercent: number;
  configured: boolean;
}

export function SocialMediaPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';

  const [tab, setTab] = useState<'order' | 'orders'>('order');
  const [platform, setPlatform] = useState('all');
  const [categoryEn, setCategoryEn] = useState('');
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(query);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<CatalogRes | null>(null);

  const [selected, setSelected] = useState<SmmServiceItem | null>(null);
  const [link, setLink] = useState('');
  const [qty, setQty] = useState(100);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(query);
      setPage(0);
    }, 260);
    return () => clearTimeout(t);
  }, [query]);

  // Ignore responses that arrive after a newer request (fast filter/search changes).
  const latestReq = useRef(0);

  const loadCatalog = useCallback(async () => {
    const reqId = ++latestReq.current;
      setLoading(true);
    try {
      const qs = new URLSearchParams({
        platform,
        page: String(page),
        pageSize: '18',
        lang: isFa ? 'fa' : 'en',
      });
      if (categoryEn) qs.set('categoryEn', categoryEn);
      if (debouncedQ) qs.set('query', debouncedQ);
      const data = await api.get<CatalogRes>(`/api/smm/catalog?${qs.toString()}`);
      if (reqId !== latestReq.current) return;
      setCatalog(data);
    } catch (err: unknown) {
      if (reqId === latestReq.current) showError(err);
    } finally {
      if (reqId === latestReq.current) setLoading(false);
    }
  }, [platform, categoryEn, debouncedQ, page, isFa, showToast]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openOrder = (svc: SmmServiceItem) => {
    setSelected(svc);
    setLink('');
    setQty(Math.max(svc.minQty, Math.min(svc.maxQty, Math.max(100, svc.minQty))));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const calcPriceUsd = (svc: SmmServiceItem, q: number) => Math.max(0.01, (svc.retailRatePer1000 * q) / 1000);
  const calcPoints = (svc: SmmServiceItem, q: number) => {
    const ptsPerUsd = bootstrap?.config?.pointsPerUsd || 100;
    return Math.max(1, Math.ceil(calcPriceUsd(svc, q) * ptsPerUsd));
  };

  const placeOrder = async (paymentMethod: 'wallet' | 'points') => {
    if (!selected) return;
    if (link.trim().length < 3) {
      showToast(L(lang, { fa: 'لطفاً لینک یا نام کاربری را وارد کنید', en: 'Enter a valid link or username', ar: 'أدخل رابطًا أو اسم مستخدم صالحًا', ru: 'Введите корректную ссылку или имя пользователя', tr: 'Geçerli bir bağlantı veya kullanıcı adı girin' }));
      return;
    }
    setBuying(true);
    try {
      const res = await api.post<{ providerOrderId: string }>('/api/smm/buy', {
        serviceId: selected.serviceId,
        link: link.trim(),
        quantity: qty,
        paymentMethod,
      });
      await refreshBootstrap();
      setSelected(null);
      setTab('orders');
      showToast(L(lang, { fa: `سفارش #${res.providerOrderId} ثبت شد`, en: `Order #${res.providerOrderId} placed!`, ar: `تم تقديم الطلب #${res.providerOrderId}!`, ru: `Заказ #${res.providerOrderId} оформлен!`, tr: `Sipariş #${res.providerOrderId} oluşturuldu!` }), 'success');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBuying(false);
    }
  };

  const checkStatus = async (providerOrderId: string) => {
    try {
      const res = await api.post<{ status: string }>('/api/smm/status', { providerOrderId });
      await refreshBootstrap();
      showToast(`${L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' })}: ${res.status}`);
    } catch (err: unknown) {
      showError(err);
    }
  };

  const [managingId, setManagingId] = useState<string | null>(null);

  const manageOrder = async (providerOrderId: string, action: 'refill' | 'cancel') => {
    if (
      action === 'cancel' &&
      !window.confirm(
        L(lang, {
          fa: 'درخواست لغو این سفارش ارسال شود؟',
          en: 'Request cancellation of this order?',
          ar: 'طلب إلغاء هذا الطلب؟',
          ru: 'Запросить отмену заказа?',
          tr: 'Bu siparişin iptali istensin mi?',
        })
      )
    ) {
      return;
    }
    setManagingId(providerOrderId);
    try {
      await api.post('/api/smm/manage', { providerOrderId, action });
      await refreshBootstrap();
      showToast(
        action === 'refill'
          ? L(lang, { fa: 'درخواست جبران ثبت شد', en: 'Refill requested', ar: 'تم طلب إعادة التعبئة', ru: 'Докрутка запрошена', tr: 'Yenileme istendi' })
          : L(lang, { fa: 'درخواست لغو ثبت شد', en: 'Cancel requested', ar: 'تم طلب الإلغاء', ru: 'Отмена запрошена', tr: 'İptal istendi' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setManagingId(null);
    }
  };

  const smmOrders = bootstrap?.smmOrders || [];

  if (selected) {
    return (
      <div>
        <div class="page-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => setSelected(null)}>
              {L(lang, { fa: '→ بازگشت به سرویس‌ها', en: '← Back to Services', ar: '→ العودة إلى الخدمات', ru: '← Назад к услугам', tr: '← Hizmetlere dön' })}
            </button>
            <div>
              <h1>#{selected.serviceId} · {isFa ? selected.nameFa : selected.nameEn}</h1>
              <p>{isFa ? selected.categoryFa : selected.categoryEn}</p>
            </div>
          </div>
        </div>

        <div class="two-col" style={{ alignItems: 'start' }}>
          <section class="card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
              <span class="badge badge-muted">#{selected.serviceId}</span>
              <span class="badge badge-sky">{isFa ? selected.categoryFa : selected.categoryEn}</span>
              {selected.refill && <span class="badge badge-live">{L(lang, { fa: 'دارای جبران ریزش', en: 'Refill Included', ar: 'تشمل إعادة التعبئة', ru: 'С докруткой', tr: 'Yenileme dahil' })}</span>}
            </div>
            <h2 style={{ margin: '0 0 10px', fontSize: '17px', fontWeight: 900, lineHeight: 1.5 }}>
              {isFa ? selected.nameFa : selected.nameEn}
            </h2>
            <div style={{ fontSize: '13px', color: 'var(--ink-2)', lineHeight: 1.8 }}>
              <div>{L(lang, { fa: 'نرخ هر ۱٬۰۰۰ عدد:', en: 'Rate per 1,000:', ar: 'السعر لكل 1,000:', ru: 'Цена за 1 000:', tr: '1.000 adet fiyatı:' })} <strong>{formatMoneyUsd(selected.retailRatePer1000, currency, afnPerUsd, lang)}</strong></div>
              <div>{L(lang, { fa: 'حداقل سفارش:', en: 'Min quantity:', ar: 'الحد الأدنى للكمية:', ru: 'Мин. количество:', tr: 'Min. miktar:' })} <strong>{selected.minQty.toLocaleString()}</strong></div>
              <div>{L(lang, { fa: 'حداکثر سفارش:', en: 'Max quantity:', ar: 'الحد الأقصى للكمية:', ru: 'Макс. количество:', tr: 'Maks. miktar:' })} <strong>{selected.maxQty.toLocaleString()}</strong></div>
            </div>
          </section>

          <section class="card">
            <h2 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: 800 }}>
              {L(lang, { fa: 'ثبت سفارش', en: 'Place Order', ar: 'تقديم الطلب', ru: 'Оформить заказ', tr: 'Sipariş ver' })}
            </h2>
            <div class="list-stack" style={{ gap: '14px' }}>
              <div class="field" style={{ marginBottom: 0 }}>
                <label>{L(lang, { fa: 'لینک پست، کانال یا نام کاربری', en: 'Target Link or Username', ar: 'الرابط المستهدف أو اسم المستخدم', ru: 'Ссылка или имя пользователя', tr: 'Hedef bağlantı veya kullanıcı adı' })}</label>
                <input
                  class="input"
                  dir="ltr"
                  placeholder="https://t.me/... or @username"
                  value={link}
                  onInput={(e) => setLink((e.target as HTMLInputElement).value)}
                />
              </div>

              <div class="field" style={{ marginBottom: 0 }}>
                <label>
                  {L(lang, { fa: `تعداد (${selected.minQty.toLocaleString()} تا ${selected.maxQty.toLocaleString()})`, en: `Quantity (${selected.minQty.toLocaleString()} – ${selected.maxQty.toLocaleString()})`, ar: `الكمية (${selected.minQty.toLocaleString()} – ${selected.maxQty.toLocaleString()})`, ru: `Количество (${selected.minQty.toLocaleString()} – ${selected.maxQty.toLocaleString()})`, tr: `Miktar (${selected.minQty.toLocaleString()} – ${selected.maxQty.toLocaleString()})` })}
                </label>
                <input
                  class="input"
                  type="number"
                  dir="ltr"
                  min={selected.minQty}
                  max={selected.maxQty}
                  value={qty}
                  onInput={(e) => setQty(Number((e.target as HTMLInputElement).value) || selected.minQty)}
                />
                <div class="chip-strip" style={{ marginTop: '8px', marginBottom: 0 }}>
                  {[100, 500, 1000, 5000]
                    .filter((n) => n >= selected.minQty && n <= selected.maxQty)
                    .map((n) => (
                      <button key={n} type="button" class={`chip-btn ${qty === n ? 'active' : ''}`} onClick={() => setQty(n)}>
                        {n.toLocaleString()}
                      </button>
                    ))}
                </div>
              </div>

              <div class="item-row" style={{ background: 'var(--sky-50)', borderColor: 'var(--sky-200)' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>{L(lang, { fa: 'مبلغ کل', en: 'Total Price', ar: 'السعر الإجمالي', ru: 'Итого', tr: 'Toplam tutar' })}</div>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: 'var(--sky-600)' }}>
                    {formatMoneyUsd(calcPriceUsd(selected, qty), currency, afnPerUsd, lang)}
                  </div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>{L(lang, { fa: 'معادل امتیاز', en: 'Or Points', ar: 'أو بالنقاط', ru: 'Или баллами', tr: 'Veya puan' })}</div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--emerald)' }}>
                    {calcPoints(selected, qty).toLocaleString()} {tr(lang, 'pts')}
                  </div>
                </div>
              </div>

              <div class="list-stack" style={{ gap: '8px' }}>
                <button type="button" class="btn btn-navy" style={{ width: '100%', height: '44px' }} disabled={buying} onClick={() => placeOrder('wallet')}>
                  {tr(lang, 'pay_wallet')}
                </button>
                <button type="button" class="btn btn-emerald" style={{ width: '100%', height: '44px' }} disabled={buying} onClick={() => placeOrder('points')}>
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
          <h1>{tr(lang, 'social_title')}</h1>
          <p>{tr(lang, 'social_sub')}</p>
        </div>
        <div class="seg-bar" style={{ marginBottom: 0 }}>
          <button type="button" class={`seg-btn ${tab === 'order' ? 'active' : ''}`} onClick={() => setTab('order')}>
            {tr(lang, 'tab_order')}
          </button>
          <button type="button" class={`seg-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            {tr(lang, 'tab_orders')} ({smmOrders.length})
          </button>
        </div>
      </div>

      {tab === 'order' ? (
        <>
          <div class="chip-strip">
            {(catalog?.platforms || [
              { id: 'all', labelEn: 'All', labelFa: 'همه' },
              { id: 'telegram', labelEn: 'Telegram', labelFa: 'تلگرام' },
              { id: 'instagram', labelEn: 'Instagram', labelFa: 'اینستاگرام' },
              { id: 'tiktok', labelEn: 'TikTok', labelFa: 'تیک‌تاک' },
              { id: 'youtube', labelEn: 'YouTube', labelFa: 'یوتیوب' },
              { id: 'twitter', labelEn: 'X / Twitter', labelFa: 'توییتر / X' },
              { id: 'facebook', labelEn: 'Facebook', labelFa: 'فیسبوک' },
            ]).map((p) => (
              <button
                key={p.id}
                type="button"
                class={`chip-btn ${platform === p.id ? 'active' : ''}`}
                onClick={() => {
                  setPlatform(p.id);
                  setCategoryEn('');
                  setPage(0);
                }}
              >
                <PlatformIcon id={p.id} size={14} />
                <span>{isFa ? p.labelFa : p.labelEn}</span>
              </button>
            ))}
          </div>

          <div class="two-col" style={{ marginBottom: '16px' }}>
            <div style={{ position: 'relative' }}>
              <input
                class="input"
                placeholder={L(lang, { fa: 'جستجو به فارسی یا انگلیسی (مثلاً ممبر تلگرام، فالوور)…', en: 'Search services (e.g. Telegram members, Instagram)…', ar: 'ابحث عن الخدمات (مثل أعضاء Telegram، Instagram)…', ru: 'Поиск услуг (напр. подписчики Telegram, Instagram)…', tr: 'Hizmet ara (ör. Telegram üyeleri, Instagram)…' })}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
              <span style={{ position: 'absolute', top: '13px', insetInlineEnd: '12px', color: 'var(--ink-3)', pointerEvents: 'none' }}>
                <SearchIcon size={15} />
              </span>
            </div>

            <select
              class="select"
              value={categoryEn}
              onChange={(e) => {
                setCategoryEn((e.target as HTMLSelectElement).value);
                setPage(0);
              }}
            >
              <option value="">{tr(lang, 'all_categories')}</option>
              {(catalog?.categories || []).map((c) => (
                <option key={c.categoryEn} value={c.categoryEn}>
                  {isFa ? c.categoryFa : c.categoryEn} ({c.count})
                </option>
              ))}
            </select>
          </div>

          {!loading && catalog && !catalog.configured && catalog.items.length === 0 ? (
            <div class="card empty-box">
              {L(lang, { fa: 'کاتالوگ شبکه‌های اجتماعی هنوز همگام‌سازی نشده است. مدیر سایت می‌تواند از پنل مدیریت کلید ProSMM را وارد و همگام‌سازی کند.', en: 'Social Media catalog has not been synced yet. An admin can configure the ProSMM API key and click Sync Catalog in Admin.', ar: 'لم تتم مزامنة كتالوج وسائل التواصل الاجتماعي بعد. يمكن للمسؤول إعداد مفتاح ProSMM API ثم الضغط على مزامنة الكتالوج في لوحة الإدارة.', ru: 'Каталог соцсетей ещё не синхронизирован. Администратор может указать API-ключ ProSMM и нажать «Синхронизировать каталог» в админ-панели.', tr: 'Sosyal medya kataloğu henüz senkronize edilmedi. Bir yönetici ProSMM API anahtarını ayarlayıp Yönetim panelinde Kataloğu Senkronize Et düğmesine basabilir.' })}
            </div>
          ) : loading ? (
            <div class="card empty-box">{L(lang, { fa: 'در حال بارگذاری سرویس‌ها…', en: 'Loading services…', ar: 'جارٍ تحميل الخدمات…', ru: 'Загрузка услуг…', tr: 'Hizmetler yükleniyor…' })}</div>
          ) : catalog && catalog.items.length === 0 ? (
            <div class="card empty-box">{L(lang, { fa: 'سرویسی با این فیلتر یافت نشد.', en: 'No services matched your filter.', ar: 'لا توجد خدمات مطابقة للتصفية.', ru: 'Нет услуг по вашему фильтру.', tr: 'Filtreyle eşleşen hizmet bulunamadı.' })}</div>
          ) : (
            <>
              <div class="list-stack">
                {(catalog?.items || []).map((svc) => (
                  <div key={svc.serviceId} class="card" style={{ padding: '16px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <div style={{ flex: '1 1 320px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                          <span class="badge badge-muted">#{svc.serviceId}</span>
                          <span class="badge badge-sky">{isFa ? svc.categoryFa : svc.categoryEn}</span>
                          {svc.refill && <span class="badge badge-live">{L(lang, { fa: 'دارای جبران', en: 'Refill', ar: 'إعادة تعبئة', ru: 'Докрутка', tr: 'Yenileme' })}</span>}
                        </div>
                        <div style={{ fontWeight: 800, fontSize: '14.5px', lineHeight: 1.5 }}>
                          {isFa ? svc.nameFa : svc.nameEn}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '4px' }}>
                          {L(lang, { fa: `حداقل ${svc.minQty.toLocaleString()} · حداکثر ${svc.maxQty.toLocaleString()}`, en: `Min ${svc.minQty.toLocaleString()} · Max ${svc.maxQty.toLocaleString()}`, ar: `الحد الأدنى ${svc.minQty.toLocaleString()} · الحد الأقصى ${svc.maxQty.toLocaleString()}`, ru: `Мин. ${svc.minQty.toLocaleString()} · Макс. ${svc.maxQty.toLocaleString()}`, tr: `Min. ${svc.minQty.toLocaleString()} · Maks. ${svc.maxQty.toLocaleString()}` })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ textAlign: 'end' }}>
                          <div style={{ fontWeight: 900, fontSize: '15px', color: 'var(--sky-600)' }}>
                            {formatMoneyUsd(svc.retailRatePer1000, currency, afnPerUsd, lang)}
                          </div>
                          <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>
                            {tr(lang, 'per_1k')} · {svc.pointsPer1000} {tr(lang, 'pts')}
                          </div>
                        </div>
                        <button type="button" class="btn btn-navy btn-sm" onClick={() => openOrder(svc)}>
                          {tr(lang, 'btn_order')}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {catalog && catalog.totalPages > 1 && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '16px' }}>
                  <button type="button" class="btn btn-soft btn-sm" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                    {L(lang, { fa: 'قبلی', en: 'Prev', ar: 'السابق', ru: 'Назад', tr: 'Önceki' })}
                  </button>
                  <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--ink-2)' }}>
                    {page + 1} / {catalog.totalPages} ({catalog.total.toLocaleString()})
                  </span>
                  <button
                    type="button"
                    class="btn btn-soft btn-sm"
                    disabled={page >= catalog.totalPages - 1}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {L(lang, { fa: 'بعدی', en: 'Next', ar: 'التالي', ru: 'Далее', tr: 'Sonraki' })}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <div class="list-stack">
          {smmOrders.length === 0 ? (
            <div class="card empty-box">{tr(lang, 'no_orders_yet')}</div>
          ) : (
            smmOrders.map((o) => (
              <div key={o.providerOrderId} class="card" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <strong dir="ltr">#{o.providerOrderId}</strong>
                      <span class="badge badge-sky">{o.status}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>{isFa ? o.serviceNameFa : o.serviceNameEn}</div>
                    <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '3px', wordBreak: 'break-all' }} dir="ltr">
                      {o.link} · ×{o.quantity.toLocaleString()} {o.remains ? `· ${L(lang, { fa: 'باقی‌مانده', en: 'remains', ar: 'المتبقي', ru: 'осталось', tr: 'kalan' })}: ${o.remains}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 800, fontSize: '13px' }}>
                      {o.paymentMethod === 'points'
                        ? `${o.pointsSpent} ${tr(lang, 'pts')}`
                        : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}
                    </span>
                    <button type="button" class="btn btn-soft btn-sm" onClick={() => checkStatus(o.providerOrderId)}>
                      <RefreshIcon size={13} />
                      <span>{tr(lang, 'refresh')}</span>
                    </button>
                    {o.refillAllowed && (
                      <button type="button" class="btn btn-emerald btn-sm" disabled={managingId === o.providerOrderId} onClick={() => manageOrder(o.providerOrderId, 'refill')}>
                        {L(lang, { fa: 'جبران', en: 'Refill', ar: 'إعادة تعبئة', ru: 'Докрутить', tr: 'Yenile' })}
                      </button>
                    )}
                    {o.cancelAllowed && (
                      <button type="button" class="btn btn-danger btn-sm" disabled={managingId === o.providerOrderId} onClick={() => manageOrder(o.providerOrderId, 'cancel')}>
                        {L(lang, { fa: 'لغو', en: 'Cancel', ar: 'إلغاء', ru: 'Отменить', tr: 'İptal et' })}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

