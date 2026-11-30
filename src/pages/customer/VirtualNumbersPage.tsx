import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyUsd, localizeError } from '../../i18n';
import { RefreshIcon } from '../../components/Icons';

interface LiveCountryOffer {
  id: string;
  name: string;
  flag: string;
  retailPrice: number | null;
  requiredPoints: number | null;
  phones: number;
}

export function VirtualNumbersPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap, navigate, route } = useStore();

  const [mode, setMode] = useState<'manual' | 'smart'>('manual');
  const [serviceCode, setServiceCode] = useState(() => new URLSearchParams(window.location.search).get('service') || 'tg');
  const [countrySearch, setCountrySearch] = useState('');
  const [servicePickerOpen, setServicePickerOpen] = useState(false);
  const [serviceSearch, setServiceSearch] = useState('');

  const [offers, setOffers] = useState<LiveCountryOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [gatewayErr, setGatewayErr] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<LiveCountryOffer | null>(null);
  const [buying, setBuying] = useState(false);

  const services = bootstrap?.services || [];
  const popularServices = bootstrap?.popularServices || [];
  const activeService = useMemo(
    () => services.find((s) => s.code === serviceCode) || { code: serviceCode, name: serviceCode.toUpperCase(), emoji: '' },
    [services, serviceCode]
  );

  // Monotonic request id: a slow response for a previously selected service must never
  // overwrite the prices of the service the user is looking at now.
  const latestReq = useRef(0);
  const confirmRef = useRef<HTMLDivElement>(null);

  const loadPrices = async (code: string) => {
    const reqId = ++latestReq.current;
    setLoading(true);
    setGatewayErr(null);
    // Prices shown in the confirm card must always belong to the current service.
    setSelectedOffer(null);
    try {
      const res = await api.get<{ countries: LiveCountryOffer[] }>(`/api/numbers/prices?serviceCode=${encodeURIComponent(code)}`);
      if (reqId !== latestReq.current) return;
      setOffers(res.countries || []);
    } catch (err: unknown) {
      if (reqId !== latestReq.current) return;
      setOffers([]);
      setGatewayErr(localizeError(err, lang).message);
    } finally {
      if (reqId === latestReq.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadPrices(serviceCode);
  }, [serviceCode]);

  // Follow ?service= changes (e.g. picking a service from the search modal while already here).
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('service');
    if (fromUrl && fromUrl !== serviceCode) setServiceCode(fromUrl);
  }, [route]);

  // The confirm card renders above the list: bring it into view when an offer is picked.
  useEffect(() => {
    if (selectedOffer) {
      requestAnimationFrame(() => confirmRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }
  }, [selectedOffer]);

  const filteredOffers = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return offers;
    return offers.filter((o) => o.name.toLowerCase().includes(q) || o.id === q);
  }, [offers, countrySearch]);

  const smartPicks = useMemo(() => {
    const valid = offers.filter((o) => o.phones > 0 && o.retailPrice !== null);
    if (valid.length === 0) return [];
    const recommended = valid[0];
    const cheapest = [...valid].sort((a, b) => (a.retailPrice ?? 999) - (b.retailPrice ?? 999))[0];
    const mostStock = [...valid].sort((a, b) => b.phones - a.phones)[0];
    return [
      { key: 'rec', tag: L(lang, { fa: 'پیشنهادی', en: 'Recommended', ar: 'موصى به', ru: 'Рекомендуем', tr: 'Önerilen' }), item: recommended },
      { key: 'cheap', tag: L(lang, { fa: 'ارزان‌ترین', en: 'Cheapest', ar: 'الأرخص', ru: 'Дешевле всего', tr: 'En ucuz' }), item: cheapest },
      { key: 'stock', tag: L(lang, { fa: 'بیشترین موجودی', en: 'Most Stock', ar: 'الأكثر توفرًا', ru: 'Больше всего', tr: 'En çok stok' }), item: mostStock },
    ];
  }, [offers, lang]);

  const buyNumber = async (offer: LiveCountryOffer, paymentMethod: 'wallet' | 'points') => {
    setBuying(true);
    try {
      const res = await api.post<{ phoneNumber: string }>('/api/numbers/buy', {
        serviceCode,
        countryId: offer.id,
        paymentMethod,
      });
      await refreshBootstrap();
      setSelectedOffer(null);
      showToast(L(lang, { fa: `شماره +${res.phoneNumber} فعال شد!`, en: `Number +${res.phoneNumber} activated!`, ar: `تم تفعيل الرقم +${res.phoneNumber}!`, ru: `Номер +${res.phoneNumber} активирован!`, tr: `Numara +${res.phoneNumber} etkinleştirildi!` }), 'success');
      navigate('/panel/orders');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBuying(false);
    }
  };

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return services.slice(0, 60);
    return services.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)).slice(0, 60);
  }, [services, serviceSearch]);

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'vn_title')}</h1>
          <p>{tr(lang, 'vn_sub')}</p>
        </div>
        <div class="seg-bar" style={{ marginBottom: 0 }}>
          <button type="button" class={`seg-btn ${mode === 'manual' ? 'active' : ''}`} onClick={() => setMode('manual')}>
            {tr(lang, 'tab_manual')}
          </button>
          <button type="button" class={`seg-btn ${mode === 'smart' ? 'active' : ''}`} onClick={() => setMode('smart')}>
            {tr(lang, 'tab_smart')}
          </button>
        </div>
      </div>

      <div class="card" style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '12px' }}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>
              {L(lang, { fa: 'سرویس انتخاب‌شده', en: 'Selected App / Service', ar: 'التطبيق / الخدمة المحددة', ru: 'Выбранное приложение / сервис', tr: 'Seçili uygulama / hizmet' })}
            </div>
            <div style={{ fontSize: '17px', fontWeight: 900 }}>{activeService.name}</div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => setServicePickerOpen((v) => !v)}>
              {servicePickerOpen
                ? L(lang, { fa: 'بستن لیست', en: 'Hide Apps', ar: 'إخفاء التطبيقات', ru: 'Скрыть приложения', tr: 'Uygulamaları gizle' })
                : L(lang, { fa: `همه سرویس‌ها (${services.length})`, en: `All Apps (${services.length})`, ar: `كل التطبيقات (${services.length})`, ru: `Все приложения (${services.length})`, tr: `Tüm uygulamalar (${services.length})` })}
            </button>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => loadPrices(serviceCode)}>
              <RefreshIcon size={14} />
              <span>{tr(lang, 'refresh')}</span>
            </button>
          </div>
        </div>

        <div class="chip-strip" style={{ marginBottom: servicePickerOpen ? '12px' : 0 }}>
          {popularServices.slice(0, 12).map((s) => (
            <button
              key={s.code}
              type="button"
              class={`chip-btn ${serviceCode === s.code ? 'active' : ''}`}
              onClick={() => setServiceCode(s.code)}
            >
              <span>{s.name}</span>
            </button>
          ))}
        </div>

        {servicePickerOpen && (
          <div style={{ paddingTop: '12px', borderTop: '1px solid var(--hairline)' }}>
            <input
              class="input"
              style={{ marginBottom: '10px' }}
              placeholder={L(lang, { fa: 'جستجو در +۶۰۰ سرویس…', en: 'Search 600+ apps…', ar: 'ابحث في أكثر من 600 تطبيق…', ru: 'Поиск среди 600+ приложений…', tr: '600+ uygulamada ara…' })}
              value={serviceSearch}
              onInput={(e) => setServiceSearch((e.target as HTMLInputElement).value)}
            />
            <div style={{ maxHeight: '220px', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '6px' }}>
              {filteredServices.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  class="item-row"
                  style={{ padding: '8px 10px' }}
                  onClick={() => {
                    setServiceCode(s.code);
                    setServicePickerOpen(false);
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '12.5px' }}>{s.name}</span>
                  <span class="badge badge-muted">{s.code}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedOffer && (
        <section ref={confirmRef} class="card" aria-live="polite" style={{ marginBottom: '16px', borderColor: 'var(--sky-200)', background: 'var(--sky-50)', scrollMarginTop: 'calc(72px + var(--safe-top))' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <div style={{ fontSize: '12px', color: 'var(--ink-3)', fontWeight: 700 }}>
                {L(lang, { fa: 'تکمیل خرید شماره مجازی', en: 'Confirm Virtual Number', ar: 'تأكيد شراء الرقم الافتراضي', ru: 'Подтвердить покупку номера', tr: 'Sanal numarayı onayla' })}
              </div>
              <div style={{ fontSize: '17px', fontWeight: 900 }}>
                {activeService.name} · {selectedOffer.name}
              </div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sky-600)', marginTop: '3px' }}>
                {formatMoneyUsd(selectedOffer.retailPrice ?? 0, currency, afnPerUsd, lang)} ·{' '}
                <span style={{ color: 'var(--emerald)' }}>
                  {selectedOffer.requiredPoints} {tr(lang, 'pts')}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button type="button" class="btn btn-navy" disabled={buying} onClick={() => buyNumber(selectedOffer, 'wallet')}>
                {tr(lang, 'pay_wallet')}
              </button>
              <button type="button" class="btn btn-emerald" disabled={buying} onClick={() => buyNumber(selectedOffer, 'points')}>
                {tr(lang, 'pay_points')}
              </button>
              <button type="button" class="btn btn-soft" onClick={() => setSelectedOffer(null)}>
                {L(lang, { fa: 'انصراف', en: 'Cancel', ar: 'إلغاء', ru: 'Отмена', tr: 'İptal' })}
              </button>
            </div>
          </div>
        </section>
      )}

      {gatewayErr ? (
        <div class="card empty-box" style={{ color: 'var(--danger)' }}>
          {gatewayErr}
        </div>
      ) : loading ? (
        <div class="card empty-box">{L(lang, { fa: 'در حال دریافت قیمت‌های زنده…', en: 'Fetching live country pricing…', ar: 'جارٍ جلب الأسعار المباشرة للدول…', ru: 'Загрузка актуальных цен по странам…', tr: 'Canlı ülke fiyatları alınıyor…' })}</div>
      ) : mode === 'smart' ? (
        <div class="services-grid">
          {smartPicks.length === 0 ? (
            <div class="card empty-box">{L(lang, { fa: 'موجودی فعالی یافت نشد.', en: 'No live stock available for this service.', ar: 'لا يوجد مخزون متاح لهذه الخدمة.', ru: 'Для этого сервиса нет доступных номеров.', tr: 'Bu hizmet için mevcut stok yok.' })}</div>
          ) : (
            smartPicks.map((pick) => (
              <div key={pick.key} class="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span class="badge badge-sky">{pick.tag}</span>
                  <span class="badge badge-live">{pick.item.phones.toLocaleString()} {L(lang, { fa: 'موجود', en: 'in stock', ar: 'متوفر', ru: 'в наличии', tr: 'stokta' })}</span>
                </div>
                <div style={{ fontSize: '17px', fontWeight: 900 }}>{pick.item.name}</div>
                <div style={{ fontSize: '19px', fontWeight: 900, color: 'var(--sky-600)' }}>
                  {formatMoneyUsd(pick.item.retailPrice ?? 0, currency, afnPerUsd, lang)}
                  <span style={{ fontSize: '12px', color: 'var(--ink-3)', marginInlineStart: '8px' }}>
                    · {pick.item.requiredPoints} {tr(lang, 'pts')}
                  </span>
                </div>
                <button type="button" class="btn btn-navy" onClick={() => setSelectedOffer(pick.item)}>
                  {L(lang, { fa: 'خرید فوری', en: 'Quick Buy', ar: 'شراء سريع', ru: 'Быстрая покупка', tr: 'Hızlı satın al' })}
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div class="card">
          <div style={{ marginBottom: '14px' }}>
            <input
              class="input"
              placeholder={L(lang, { fa: 'جستجوی کشور…', en: 'Filter countries…', ar: 'تصفية الدول…', ru: 'Фильтр стран…', tr: 'Ülkeleri filtrele…' })}
              value={countrySearch}
              onInput={(e) => setCountrySearch((e.target as HTMLInputElement).value)}
            />
          </div>

          {filteredOffers.length === 0 ? (
            <div class="empty-box">{L(lang, { fa: 'کشوری با موجودی فعال یافت نشد.', en: 'No countries with active stock found.', ar: 'لم يتم العثور على دول بها مخزون متاح.', ru: 'Страны с доступными номерами не найдены.', tr: 'Aktif stoğu olan ülke bulunamadı.' })}</div>
          ) : (
            <div class="list-stack">
              {filteredOffers.slice(0, 60).map((offer) => (
                <div key={offer.id} class="item-row">
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '14px' }}>{offer.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>
                      {offer.phones.toLocaleString()} {L(lang, { fa: 'شماره موجود', en: 'numbers available', ar: 'رقم متاح', ru: 'номеров доступно', tr: 'numara mevcut' })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ textAlign: 'end' }}>
                      <div style={{ fontWeight: 900, fontSize: '14.5px', color: 'var(--sky-600)' }}>
                        {formatMoneyUsd(offer.retailPrice ?? 0, currency, afnPerUsd, lang)}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>
                        {offer.requiredPoints} {tr(lang, 'pts')}
                      </div>
                    </div>
                    <button type="button" class="btn btn-navy btn-sm" onClick={() => setSelectedOffer(offer)}>
                      {L(lang, { fa: 'خرید', en: 'Buy', ar: 'شراء', ru: 'Купить', tr: 'Satın al' })}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

