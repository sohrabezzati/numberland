import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyUsd, formatMoneyCents, localizeError, countryName, appName } from '../../i18n';
import { haptic } from '../../telegram';
import { CloseIcon, RefreshIcon, SearchIcon, ChevronDownIcon, BoltIcon } from '../../components/Icons';
import { SkeletonRows, VnActiveCard, isVnLive } from './customerUi';
import { Sheet } from '../../components/Sheet';
import { EmptyArt } from '../../components/brand/EmptyArt';

interface LiveCountryOffer {
  id: string;
  name: string;
  flag: string;
  retailPrice: number | null;
  requiredPoints: number | null;
  phones: number;
}

/** Stock level → semantic pill tone. */
const stockTone = (n: number) => (n >= 100 ? 'success' : n >= 10 ? 'warning' : 'danger');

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
  const liveOrders = (bootstrap?.orders || []).filter(isVnLive).slice(0, 3);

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

  // Country names in the UI language; the provider's English name stays searchable.
  const localOffers = useMemo(
    () => offers.map((o) => ({ ...o, nameEn: o.name, name: countryName(o.flag, o.name, lang) })),
    [offers, lang],
  );

  const filteredOffers = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return localOffers;
    return localOffers.filter((o) => o.name.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q) || o.id === q);
  }, [localOffers, countrySearch]);

  const smartPicks = useMemo(() => {
    const valid = localOffers.filter((o) => o.phones > 0 && o.retailPrice !== null);
    if (valid.length === 0) return [];
    const recommended = valid[0];
    const cheapest = [...valid].sort((a, b) => (a.retailPrice ?? 999) - (b.retailPrice ?? 999))[0];
    const mostStock = [...valid].sort((a, b) => b.phones - a.phones)[0];
    return [
      {
        key: 'rec',
        tag: L(lang, { fa: 'پیشنهاد ما', en: 'Recommended', ar: 'موصى به', ru: 'Рекомендуем', tr: 'Önerilen' }),
        hint: L(lang, { fa: 'بهترین تعادل قیمت و موجودی', en: 'Best balance of price and stock', ar: 'أفضل توازن بين السعر والتوفر', ru: 'Лучшее сочетание цены и наличия', tr: 'Fiyat ve stokta en iyi denge' }),
        item: recommended,
      },
      {
        key: 'cheap',
        tag: L(lang, { fa: 'ارزان‌ترین', en: 'Cheapest', ar: 'الأرخص', ru: 'Дешевле всего', tr: 'En ucuz' }),
        hint: L(lang, { fa: 'کمترین قیمت همین حالا', en: 'Lowest price right now', ar: 'أقل سعر الآن', ru: 'Самая низкая цена сейчас', tr: 'Şu an en düşük fiyat' }),
        item: cheapest,
      },
      {
        key: 'stock',
        tag: L(lang, { fa: 'بیشترین موجودی', en: 'Most stock', ar: 'الأكثر توفرًا', ru: 'Больше всего номеров', tr: 'En çok stok' }),
        hint: L(lang, { fa: 'بیشترین شانس دریافت پیامک', en: 'Most numbers to choose from', ar: 'أكبر عدد من الأرقام المتاحة', ru: 'Самый большой выбор номеров', tr: 'En geniş numara seçeneği' }),
        item: mostStock,
      },
    ];
  }, [localOffers, lang]);

  const buyNumber = async (offer: LiveCountryOffer, paymentMethod: 'wallet' | 'points') => {
    haptic('medium');
    setBuying(true);
    try {
      const res = await api.post<{ phoneNumber: string }>('/api/numbers/buy', {
        serviceCode,
        countryId: offer.id,
        paymentMethod,
      });
      await refreshBootstrap();
      setSelectedOffer(null);
      haptic('success');
      showToast(
        L(lang, {
          fa: `شماره +${res.phoneNumber} آماده است — منتظر پیامک باش`,
          en: `Number +${res.phoneNumber} is ready — waiting for SMS`,
          ar: `الرقم +${res.phoneNumber} جاهز — بانتظار الرسالة`,
          ru: `Номер +${res.phoneNumber} готов — ждём SMS`,
          tr: `+${res.phoneNumber} numarası hazır — SMS bekleniyor`,
        }),
        'success'
      );
      navigate('/panel/orders');
    } catch (err: unknown) {
      haptic('error');
      showError(err);
    } finally {
      setBuying(false);
    }
  };

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return services.slice(0, 60);
    return services
      .filter((s) => s.name.toLowerCase().includes(q) || appName(s.name, lang).toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .slice(0, 60);
  }, [services, serviceSearch]);

  const pickService = (code: string) => {
    if (code !== serviceCode) haptic('selection');
    setServiceCode(code);
  };

  const price = (o: LiveCountryOffer) => formatMoneyUsd(o.retailPrice ?? 0, currency, afnPerUsd, lang);
  const pts = (o: LiveCountryOffer) => `${o.requiredPoints ?? '—'} ${tr(lang, 'pts')}`;
  const stockLabel = (n: number) =>
    `${n.toLocaleString('en-US')} ${L(lang, { fa: 'موجود', en: 'in stock', ar: 'متوفر', ru: 'в наличии', tr: 'stokta' })}`;

  const balanceCents = bootstrap?.wallet?.balanceCents ?? 0;
  const pointsBalance = bootstrap?.wallet?.pointsBalance ?? 0;

  return (
    <div class="cx-page page-numbers">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'vn_title')}</h1>
          <p>{tr(lang, 'vn_sub')}</p>
        </div>
      </div>

      {liveOrders.length > 0 && (
        <section class="cx-live" aria-label={L(lang, { fa: 'شماره‌های فعال', en: 'Active numbers', ar: 'الأرقام النشطة', ru: 'Активные номера', tr: 'Aktif numaralar' })}>
          <div class="cx-live-head">
            <h2 class="cx-section-title">
              <span class="cx-live-dot" aria-hidden="true" />
              <span>{L(lang, { fa: 'شماره‌های فعال تو', en: 'Your active numbers', ar: 'أرقامك النشطة', ru: 'Ваши активные номера', tr: 'Aktif numaraların' })}</span>
            </h2>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/panel/orders')}>
              {L(lang, { fa: 'پیگیری زنده', en: 'Live tracking', ar: 'التتبع المباشر', ru: 'Отслеживать', tr: 'Canlı takip' })}
            </button>
          </div>
          <div class="cx-stack is-tight">
            {liveOrders.map((o) => (
              <VnActiveCard key={o.activationId} order={o} />
            ))}
          </div>
        </section>
      )}

      {/* App / service selector */}
      <section class="card cx-picker">
        <div class="cx-picker-head">
          <div class="cx-picker-current">
            <span class="cx-app-avatar" aria-hidden="true">
              {activeService.emoji || appName(activeService.name, lang).slice(0, 1)}
            </span>
            <div>
              <div class="cx-eyebrow">{L(lang, { fa: 'شماره برای کدام اپ؟', en: 'Number for which app?', ar: 'رقم لأي تطبيق؟', ru: 'Номер для какого приложения?', tr: 'Hangi uygulama için?' })}</div>
              <div class="cx-picker-name">{appName(activeService.name, lang)}</div>
            </div>
          </div>
          <div class="cx-actions">
            <button
              type="button"
              class="btn btn-soft btn-sm"
              aria-haspopup="dialog"
              onClick={() => {
                setServiceSearch('');
                setServicePickerOpen(true);
              }}
            >
              <span>{L(lang, { fa: 'همه اپ‌ها', en: 'All apps', ar: 'كل التطبيقات', ru: 'Все приложения', tr: 'Tüm uygulamalar' })}</span>
              <ChevronDownIcon size={14} />
            </button>
            <button
              type="button"
              class="btn btn-soft btn-sm"
              disabled={loading}
              aria-label={L(lang, { fa: 'به‌روزرسانی قیمت‌ها', en: 'Refresh prices', ar: 'تحديث الأسعار', ru: 'Обновить цены', tr: 'Fiyatları yenile' })}
              onClick={() => loadPrices(serviceCode)}
            >
              <span class={loading ? 'cx-spin' : ''}>
                <RefreshIcon size={14} />
              </span>
            </button>
          </div>
        </div>

        {popularServices.length > 0 && (
          <div class="cx-chip-scroll" role="group" aria-label={L(lang, { fa: 'اپ‌های پرطرفدار', en: 'Popular apps', ar: 'تطبيقات شائعة', ru: 'Популярные', tr: 'Popüler uygulamalar' })}>
            {popularServices.slice(0, 12).map((s) => (
              <button
                key={s.code}
                type="button"
                aria-pressed={serviceCode === s.code}
                class={`chip-btn ${serviceCode === s.code ? 'active' : ''}`}
                onClick={() => pickService(s.code)}
              >
                {s.emoji && <span aria-hidden="true">{s.emoji}</span>}
                <span>{appName(s.name, lang)}</span>
              </button>
            ))}
          </div>
        )}

      </section>

      <Sheet
        open={servicePickerOpen}
        onClose={() => setServicePickerOpen(false)}
        title={L(lang, { fa: 'انتخاب اپ', en: 'Choose an app', ar: 'اختر التطبيق', ru: 'Выберите приложение', tr: 'Uygulama seç' })}
        subtitle={L(lang, {
          fa: `${services.length.toLocaleString('en-US')} اپ؛ با نام انگلیسی هم می‌توانی جستجو کنی.`,
          en: `${services.length.toLocaleString('en-US')} apps to choose from.`,
          ar: `${services.length.toLocaleString('en-US')} تطبيقًا؛ يمكنك البحث بالاسم الإنجليزي أيضًا.`,
          ru: `Приложений: ${services.length.toLocaleString('en-US')}.`,
          tr: `${services.length.toLocaleString('en-US')} uygulama arasından seç.`,
        })}
      >
        <div class="cx-app-sheet">
            <label class="cx-search">
              <SearchIcon size={16} />
              <input
                class="input"
                type="search"
                placeholder={L(lang, {
                  fa: `جستجو در ${services.length.toLocaleString('en-US')} اپ…`,
                  en: `Search ${services.length.toLocaleString('en-US')} apps…`,
                  ar: `ابحث في ${services.length.toLocaleString('en-US')} تطبيق…`,
                  ru: `Поиск среди ${services.length.toLocaleString('en-US')} приложений…`,
                  tr: `${services.length.toLocaleString('en-US')} uygulamada ara…`,
                })}
                value={serviceSearch}
                onInput={(e) => setServiceSearch((e.target as HTMLInputElement).value)}
              />
            </label>
            {filteredServices.length === 0 ? (
              <div class="empty-state compact cx-empty">
                <EmptyArt kind="search" compact />
                <p>{L(lang, { fa: 'اپی با این نام پیدا نشد. نام انگلیسی را امتحان کن.', en: 'No app found. Try the English name.', ar: 'لم يتم العثور على التطبيق. جرّب الاسم بالإنجليزية.', ru: 'Ничего не найдено. Попробуйте английское название.', tr: 'Uygulama bulunamadı. İngilizce adını dene.' })}</p>
              </div>
            ) : (
              <div class="cx-app-grid">
                {filteredServices.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    class={`cx-app-tile ${serviceCode === s.code ? 'is-active' : ''}`}
                    onClick={() => {
                      pickService(s.code);
                      setServicePickerOpen(false);
                    }}
                  >
                    <span class="cx-app-tile-name">
                      {s.emoji && <span aria-hidden="true">{s.emoji} </span>}
                      {appName(s.name, lang)}
                    </span>
                    <span class="cx-code-tag num" dir="ltr">{s.code}</span>
                  </button>
                ))}
              </div>
            )}
        </div>
      </Sheet>

      {/* Mode tabs */}
      <div class="cx-tabs is-two" role="tablist" aria-label={tr(lang, 'vn_title')}>
        {(['manual', 'smart'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            class={`cx-tab ${mode === m ? 'is-active' : ''}`}
            onClick={() => {
              if (mode !== m) haptic('selection');
              setMode(m);
            }}
          >
            {m === 'smart' && <BoltIcon size={14} />}
            <span>{tr(lang, m === 'manual' ? 'tab_manual' : 'tab_smart')}</span>
          </button>
        ))}
      </div>

      {selectedOffer && (
        <section ref={confirmRef} class="card cx-confirm" aria-live="polite">
          <div class="cx-confirm-head">
            <div>
              <div class="cx-eyebrow">{L(lang, { fa: 'تأیید خرید', en: 'Confirm purchase', ar: 'تأكيد الشراء', ru: 'Подтверждение покупки', tr: 'Satın almayı onayla' })}</div>
              <div class="cx-confirm-title">
                {selectedOffer.flag && <span aria-hidden="true">{selectedOffer.flag} </span>}
                {appName(activeService.name, lang)} · {selectedOffer.name}
              </div>
            </div>
            <button
              type="button"
              class="icon-btn"
              aria-label={L(lang, { fa: 'انصراف', en: 'Cancel', ar: 'إلغاء', ru: 'Отмена', tr: 'Vazgeç' })}
              disabled={buying}
              onClick={() => setSelectedOffer(null)}
            >
              <CloseIcon size={15} />
            </button>
          </div>

          <div class="cx-confirm-grid">
            <div class="cx-pay-option">
              <span class="cx-eyebrow">{L(lang, { fa: 'با کیف پول', en: 'With wallet', ar: 'من المحفظة', ru: 'С баланса', tr: 'Cüzdanla' })}</span>
              <span class="cx-price-lg num">{price(selectedOffer)}</span>
              <span class="cx-muted">
                {L(lang, { fa: 'موجودی', en: 'Balance', ar: 'الرصيد', ru: 'Баланс', tr: 'Bakiye' })}: <span class="num">{formatMoneyCents(balanceCents, currency, afnPerUsd, lang)}</span>
              </span>
              <button type="button" class="btn btn-navy" disabled={buying} onClick={() => buyNumber(selectedOffer, 'wallet')}>
                {buying ? L(lang, { fa: 'در حال خرید…', en: 'Buying…', ar: 'جارٍ الشراء…', ru: 'Покупаем…', tr: 'Satın alınıyor…' }) : tr(lang, 'pay_wallet')}
              </button>
            </div>
            <div class="cx-pay-option">
              <span class="cx-eyebrow">{L(lang, { fa: 'با امتیاز', en: 'With points', ar: 'بالنقاط', ru: 'Баллами', tr: 'Puanla' })}</span>
              <span class="cx-price-lg num is-points">{pts(selectedOffer)}</span>
              <span class="cx-muted">
                {L(lang, { fa: 'امتیاز تو', en: 'You have', ar: 'نقاطك', ru: 'У вас', tr: 'Puanın' })}: <span class="num">{pointsBalance.toLocaleString('en-US')} {tr(lang, 'pts')}</span>
              </span>
              <button type="button" class="btn btn-emerald" disabled={buying} onClick={() => buyNumber(selectedOffer, 'points')}>
                {tr(lang, 'pay_points')}
              </button>
            </div>
          </div>
          <p class="cx-otp-note">
            {L(lang, {
              fa: 'اگر پیامکی نرسد، می‌توانی لغو کنی و مبلغ کامل برمی‌گردد.',
              en: 'No SMS? Cancel anytime before a code arrives for a full refund.',
              ar: 'لم تصلك رسالة؟ يمكنك الإلغاء قبل وصول الرمز واسترداد المبلغ كاملًا.',
              ru: 'Нет SMS? Отмените до получения кода — деньги вернутся полностью.',
              tr: 'SMS gelmezse kod gelmeden iptal edip tutarın tamamını geri alabilirsin.',
            })}
          </p>
        </section>
      )}

      {gatewayErr ? (
        <section class="card empty-state cx-empty is-error" role="alert">
          <EmptyArt kind="error" />
          <h2>{L(lang, { fa: 'قیمت‌ها دریافت نشد', en: 'Couldn’t load prices', ar: 'تعذّر تحميل الأسعار', ru: 'Не удалось загрузить цены', tr: 'Fiyatlar yüklenemedi' })}</h2>
          <p>{gatewayErr}</p>
          <div class="cx-actions is-center">
            <button type="button" class="btn btn-navy" onClick={() => loadPrices(serviceCode)}>
              <RefreshIcon size={14} />
              <span>{L(lang, { fa: 'تلاش دوباره', en: 'Try again', ar: 'أعد المحاولة', ru: 'Повторить', tr: 'Tekrar dene' })}</span>
            </button>
          </div>
        </section>
      ) : loading ? (
        <section class="card">
          <SkeletonRows count={5} label={L(lang, { fa: 'در حال دریافت قیمت‌های زنده…', en: 'Loading live prices…', ar: 'جارٍ تحميل الأسعار المباشرة…', ru: 'Загружаем актуальные цены…', tr: 'Canlı fiyatlar yükleniyor…' })} />
        </section>
      ) : mode === 'smart' ? (
        smartPicks.length === 0 ? (
          <section class="card empty-state cx-empty">
            <EmptyArt kind="numbers" />
            <h2>{L(lang, { fa: 'فعلاً شماره‌ای برای این اپ نیست', en: 'No numbers for this app right now', ar: 'لا توجد أرقام لهذا التطبيق حاليًا', ru: 'Сейчас нет номеров для этого приложения', tr: 'Bu uygulama için şu an numara yok' })}</h2>
            <p>{L(lang, { fa: 'چند دقیقه بعد دوباره سر بزن یا اپ دیگری انتخاب کن.', en: 'Check back in a few minutes or pick another app.', ar: 'عُد بعد دقائق أو اختر تطبيقًا آخر.', ru: 'Загляните через пару минут или выберите другое приложение.', tr: 'Birkaç dakika sonra tekrar bak ya da başka bir uygulama seç.' })}</p>
            <div class="cx-actions is-center">
              <button type="button" class="btn btn-soft" onClick={() => setServicePickerOpen(true)}>
                {L(lang, { fa: 'انتخاب اپ دیگر', en: 'Choose another app', ar: 'اختر تطبيقًا آخر', ru: 'Выбрать другое', tr: 'Başka uygulama seç' })}
              </button>
            </div>
          </section>
        ) : (
          <div class="cx-smart-grid">
            {smartPicks.map((pick) => (
              <article key={pick.key} class={`card cx-smart-card ${pick.key === 'rec' ? 'is-featured' : ''}`}>
                <div class="cx-smart-top">
                  <span class="badge badge-info">{pick.tag}</span>
                  <span class={`cx-pill is-${stockTone(pick.item.phones)} num`}>{stockLabel(pick.item.phones)}</span>
                </div>
                <div class="cx-smart-country">
                  {pick.item.flag && <span class="cx-flag" aria-hidden="true">{pick.item.flag}</span>}
                  <span>{pick.item.name}</span>
                </div>
                <div class="cx-muted">{pick.hint}</div>
                <div class="cx-smart-price">
                  <span class="cx-price-lg num">{price(pick.item)}</span>
                  <span class="cx-muted num">{pts(pick.item)}</span>
                </div>
                <button
                  type="button"
                  class="btn btn-navy"
                  onClick={() => {
                    haptic('light');
                    setSelectedOffer(pick.item);
                  }}
                >
                  {L(lang, { fa: 'دریافت شماره', en: 'Get this number', ar: 'احصل على الرقم', ru: 'Взять номер', tr: 'Numarayı al' })}
                </button>
              </article>
            ))}
          </div>
        )
      ) : (
        <section class="card cx-countries">
          <label class="cx-search">
            <SearchIcon size={16} />
            <input
              class="input"
              type="search"
              placeholder={L(lang, { fa: 'جستجوی کشور…', en: 'Search countries…', ar: 'ابحث عن دولة…', ru: 'Поиск страны…', tr: 'Ülke ara…' })}
              value={countrySearch}
              onInput={(e) => setCountrySearch((e.target as HTMLInputElement).value)}
            />
          </label>

          {filteredOffers.length === 0 ? (
            <div class="empty-state compact cx-empty">
              <EmptyArt kind={countrySearch.trim() ? 'search' : 'numbers'} compact />
              <p>
                {countrySearch.trim()
                  ? L(lang, { fa: 'کشوری با این نام پیدا نشد.', en: 'No country matches your search.', ar: 'لا توجد دولة مطابقة لبحثك.', ru: 'Страна не найдена.', tr: 'Aramanla eşleşen ülke yok.' })
                  : L(lang, { fa: 'فعلاً برای این اپ شماره‌ای موجود نیست.', en: 'No numbers in stock for this app right now.', ar: 'لا توجد أرقام متاحة لهذا التطبيق حاليًا.', ru: 'Сейчас нет номеров для этого приложения.', tr: 'Bu uygulama için şu an stokta numara yok.' })}
              </p>
              {countrySearch.trim() ? (
                <button type="button" class="btn btn-soft btn-sm" onClick={() => setCountrySearch('')}>
                  {L(lang, { fa: 'پاک کردن جستجو', en: 'Clear search', ar: 'مسح البحث', ru: 'Сбросить поиск', tr: 'Aramayı temizle' })}
                </button>
              ) : (
                <button type="button" class="btn btn-soft btn-sm" onClick={() => setServicePickerOpen(true)}>
                  {L(lang, { fa: 'انتخاب اپ دیگر', en: 'Choose another app', ar: 'اختر تطبيقًا آخر', ru: 'Выбрать другое', tr: 'Başka uygulama seç' })}
                </button>
              )}
            </div>
          ) : (
            <ul class="cx-offer-list">
              {filteredOffers.slice(0, 60).map((offer) => (
                <li key={offer.id} class={`cx-offer ${selectedOffer?.id === offer.id ? 'is-selected' : ''}`}>
                  <div class="cx-offer-country">
                    {offer.flag && <span class="cx-flag" aria-hidden="true">{offer.flag}</span>}
                    <div>
                      <div class="cx-offer-name">{offer.name}</div>
                      <span class={`cx-pill is-${stockTone(offer.phones)} num`}>{stockLabel(offer.phones)}</span>
                    </div>
                  </div>
                  <div class="cx-offer-buy">
                    <div class="cx-offer-price">
                      <span class="num">{price(offer)}</span>
                      <span class="cx-muted num">{pts(offer)}</span>
                    </div>
                    <button
                      type="button"
                      class="btn btn-navy btn-sm"
                      onClick={() => {
                        haptic('light');
                        setSelectedOffer(offer);
                      }}
                    >
                      {L(lang, { fa: 'خرید', en: 'Buy', ar: 'شراء', ru: 'Купить', tr: 'Satın al' })}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
