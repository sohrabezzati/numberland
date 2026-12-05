import { useState, useEffect, useMemo, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyUsd, formatMoneyCents, localizeError, countryName, appName } from '../../i18n';
import { haptic } from '../../telegram';
import { CloseIcon, RefreshIcon, SearchIcon, ChevronDownIcon, BoltIcon } from '../../components/Icons';
import { SkeletonRows, VnActiveCard, isVnLive, durationLabel } from './customerUi';
import { Sheet } from '../../components/Sheet';
import { EmptyArt } from '../../components/brand/EmptyArt';
import { AppAvatar, AppPicker, OperatorPicker, RentPeriodPicker } from './numbersUi';
import { ProductLogo } from '../../components/ProductLogo';

interface LiveCountryOffer {
  id: string;
  name: string;
  flag: string;
  retailPrice: number | null;
  retailCents?: number | null;
  requiredPoints: number | null;
  phones: number;
}

interface RentOption {
  hours: number;
  retailCents: number;
  requiredPoints: number;
  stock: number;
}

/** Stock level → semantic pill tone. */
const stockTone = (n: number) => (n >= 100 ? 'success' : n >= 10 ? 'warning' : 'danger');

export function VirtualNumbersPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap, navigate, route } = useStore();

  const [mode, setMode] = useState<'manual' | 'smart' | 'rent'>('manual');
  const [serviceCode, setServiceCode] = useState(() => new URLSearchParams(window.location.search).get('service') || 'tg');
  const [countrySearch, setCountrySearch] = useState('');
  const [servicePickerOpen, setServicePickerOpen] = useState(false);

  const [offers, setOffers] = useState<LiveCountryOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [gatewayErr, setGatewayErr] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<LiveCountryOffer | null>(null);
  const [buying, setBuying] = useState(false);
  // Rentals: country → duration options (loaded when the Rent tab is open).
  const [rentMap, setRentMap] = useState<Record<string, RentOption[]> | null>(null);
  const [rentLoading, setRentLoading] = useState(false);
  const [rentHours, setRentHours] = useState<number | null>(null);
  // Operator choice for the selected country ('' = any).
  const [operators, setOperators] = useState<string[]>([]);
  const [operator, setOperator] = useState('');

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
    setRentMap(null);
  }, [serviceCode]);

  const latestRentReq = useRef(0);
  const loadRent = async (code: string) => {
    const reqId = ++latestRentReq.current;
    setRentLoading(true);
    setGatewayErr(null);
    setSelectedOffer(null);
    try {
      const res = await api.get<Record<string, RentOption[]>>(`/api/numbers/rent-prices?serviceCode=${encodeURIComponent(code)}`);
      if (reqId === latestRentReq.current) setRentMap(res || {});
    } catch (err: unknown) {
      if (reqId !== latestRentReq.current) return;
      setRentMap({});
      setGatewayErr(localizeError(err, lang).message);
    } finally {
      if (reqId === latestRentReq.current) setRentLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'rent' && rentMap === null) loadRent(serviceCode);
    setSelectedOffer(null);
  }, [mode, serviceCode]);

  // Operators for the picked country (optional choice; "any" by default).
  useEffect(() => {
    setOperator('');
    setOperators([]);
    if (!selectedOffer) return;
    let alive = true;
    api
      .get<string[]>(`/api/numbers/operators?countryId=${encodeURIComponent(selectedOffer.id)}`)
      .then((list) => alive && setOperators(Array.isArray(list) ? list : []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [selectedOffer?.id]);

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

  const rentOffers = useMemo(() => {
    if (!rentMap) return [] as Array<LiveCountryOffer & { nameEn: string; options: RentOption[] }>;
    const countries = bootstrap?.countries || [];
    return Object.entries(rentMap)
      .map(([id, options]) => {
        const c = countries.find((x) => x.id === id);
        const cheapest = options.reduce((a, b) => (b.retailCents < a.retailCents ? b : a), options[0]);
        return {
          id,
          nameEn: c?.name || `#${id}`,
          name: countryName(c?.flag || '', c?.name || `#${id}`, lang),
          flag: c?.flag || '',
          retailPrice: cheapest ? cheapest.retailCents / 100 : null,
          retailCents: cheapest?.retailCents ?? null,
          requiredPoints: cheapest?.requiredPoints ?? null,
          phones: options.reduce((n, o) => Math.max(n, o.stock), 0),
          options,
        };
      })
      .filter((o) => o.options.length > 0)
      .sort((a, b) => (a.retailCents ?? 0) - (b.retailCents ?? 0));
  }, [rentMap, bootstrap?.countries, lang]);

  const selectedRent = mode === 'rent' && selectedOffer ? rentOffers.find((o) => o.id === selectedOffer.id) : undefined;
  const rentChoice = selectedRent ? selectedRent.options.find((o) => o.hours === rentHours) || selectedRent.options[0] : undefined;

  const filteredOffers = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    const list = mode === 'rent' ? rentOffers : localOffers;
    if (!q) return list;
    return list.filter((o) => o.name.toLowerCase().includes(q) || o.nameEn.toLowerCase().includes(q) || o.id === q);
  }, [localOffers, rentOffers, mode, countrySearch]);

  const smartPicks = useMemo(() => {
    const valid = localOffers.filter((o) => o.phones > 0 && o.retailPrice !== null);
    if (valid.length === 0) return [];
    const recommended = valid[0];
    const cheapest = [...valid].sort((a, b) => (a.retailPrice ?? 999) - (b.retailPrice ?? 999))[0];
    const mostStock = [...valid].sort((a, b) => b.phones - a.phones)[0];
    return [
      {
        key: 'rec',
        tag: L(lang, { fa: 'پیشنهاد ما', en: 'Recommended' }),
        hint: L(lang, { fa: 'بهترین تعادل قیمت و موجودی', en: 'Best balance of price and stock' }),
        item: recommended,
      },
      {
        key: 'cheap',
        tag: L(lang, { fa: 'ارزان‌ترین', en: 'Cheapest' }),
        hint: L(lang, { fa: 'کمترین قیمت همین حالا', en: 'Lowest price right now' }),
        item: cheapest,
      },
      {
        key: 'stock',
        tag: L(lang, { fa: 'بیشترین موجودی', en: 'Most stock' }),
        hint: L(lang, { fa: 'بیشترین شانس دریافت پیامک', en: 'Most numbers to choose from' }),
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
        operator: operator || undefined,
        durationHours: mode === 'rent' && rentChoice ? rentChoice.hours : undefined,
      });
      await refreshBootstrap();
      setSelectedOffer(null);
      haptic('success');
      showToast(
        L(lang, {
          fa: `شماره +${res.phoneNumber} آماده است — منتظر پیامک باش`,
          en: `Number +${res.phoneNumber} is ready — waiting for SMS`,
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


  const pickService = (code: string) => {
    if (code !== serviceCode) haptic('selection');
    setServiceCode(code);
  };

  const price = (o: LiveCountryOffer) =>
    o.retailCents != null ? formatMoneyCents(o.retailCents, currency, afnPerUsd, lang) : formatMoneyUsd(o.retailPrice ?? 0, currency, afnPerUsd, lang);
  const pts = (o: LiveCountryOffer) => `${o.requiredPoints ?? '—'} ${tr(lang, 'pts')}`;
  // In the confirm card a rental shows the chosen duration's price.
  const confirmPrice = (o: LiveCountryOffer) => (rentChoice ? formatMoneyCents(rentChoice.retailCents, currency, afnPerUsd, lang) : price(o));
  const confirmPts = (o: LiveCountryOffer) => (rentChoice ? `${rentChoice.requiredPoints} ${tr(lang, 'pts')}` : pts(o));
  const stockLabel = (n: number) =>
    `${n.toLocaleString('en-US')} ${L(lang, { fa: 'موجود', en: 'in stock' })}`;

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
        <section class="cx-live" aria-label={L(lang, { fa: 'شماره‌های فعال', en: 'Active numbers' })}>
          <div class="cx-live-head">
            <h2 class="cx-section-title">
              <span class="cx-live-dot" aria-hidden="true" />
              <span>{L(lang, { fa: 'شماره‌های فعال تو', en: 'Your active numbers' })}</span>
            </h2>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/panel/orders')}>
              {L(lang, { fa: 'پیگیری زنده', en: 'Live tracking' })}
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
            <AppAvatar service={activeService} lang={lang} size={44} />
            <div>
              <div class="cx-eyebrow">{L(lang, { fa: 'شماره برای کدام اپ؟', en: 'Number for which app?' })}</div>
              <div class="cx-picker-name">{appName(activeService.name, lang)}</div>
            </div>
          </div>
          <div class="cx-actions">
            <button
              type="button"
              class="btn btn-soft btn-sm"
              aria-haspopup="dialog"
              onClick={() => setServicePickerOpen(true)}
            >
              <span>{L(lang, { fa: 'همه اپ‌ها', en: 'All apps' })}</span>
              <ChevronDownIcon size={14} />
            </button>
            <button
              type="button"
              class="btn btn-soft btn-sm"
              disabled={loading}
              aria-label={L(lang, { fa: 'به‌روزرسانی قیمت‌ها', en: 'Refresh prices' })}
                onClick={() => (mode === 'rent' ? loadRent(serviceCode) : loadPrices(serviceCode))}
            >
              <span class={loading || rentLoading ? 'cx-spin' : ''}>
                <RefreshIcon size={14} />
              </span>
            </button>
          </div>
        </div>

        {popularServices.length > 0 && (
          <div class="cx-chip-scroll" role="group" aria-label={L(lang, { fa: 'اپ‌های پرطرفدار', en: 'Popular apps' })}>
            {popularServices.slice(0, 12).map((s) => (
              <button
                key={s.code}
                type="button"
                aria-pressed={serviceCode === s.code}
                class={`chip-btn ${serviceCode === s.code ? 'active' : ''}`}
                onClick={() => pickService(s.code)}
              >
                <ProductLogo name={s.name} emoji={s.emoji} size={22} />
                <span>{appName(s.name, lang)}</span>
              </button>
            ))}
          </div>
        )}

      </section>

      <Sheet
        open={servicePickerOpen}
        onClose={() => setServicePickerOpen(false)}
        title={L(lang, { fa: 'انتخاب اپ', en: 'Choose an app' })}
        subtitle={L(lang, {
          fa: 'اپی را که می‌خواهی برایش شماره بگیری انتخاب کن.',
          en: 'Pick the app you need a number for.',
        })}
      >
        <AppPicker
          services={services}
          popular={popularServices}
          current={serviceCode}
          lang={lang}
          onPick={(code) => {
            pickService(code);
            setServicePickerOpen(false);
          }}
        />
      </Sheet>

      {/* Mode tabs */}
      <div class="cx-tabs is-three" role="tablist" aria-label={tr(lang, 'vn_title')}>
        {(['manual', 'smart', 'rent'] as const).map((m) => (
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
            <span>{m === 'rent' ? L(lang, { fa: 'اجاره شماره', en: 'Rent a number' }) : tr(lang, m === 'manual' ? 'tab_manual' : 'tab_smart')}</span>
          </button>
        ))}
      </div>

      {selectedOffer && (
        <section ref={confirmRef} class="card cx-confirm" aria-live="polite">
          <div class="cx-confirm-head">
            <div>
              <div class="cx-eyebrow">{L(lang, { fa: 'تأیید خرید', en: 'Confirm purchase' })}</div>
              <div class="cx-confirm-title">
                {selectedOffer.flag && <span aria-hidden="true">{selectedOffer.flag} </span>}
                {appName(activeService.name, lang)} · {selectedOffer.name}
              </div>
            </div>
            <button
              type="button"
              class="icon-btn"
              aria-label={L(lang, { fa: 'انصراف', en: 'Cancel' })}
              disabled={buying}
              onClick={() => setSelectedOffer(null)}
            >
              <CloseIcon size={15} />
            </button>
          </div>

          {selectedRent && (
            <RentPeriodPicker
              options={selectedRent.options}
              value={rentChoice?.hours ?? null}
              onChange={setRentHours}
              money={{ currency, afnPerUsd, lang }}
            />
          )}
          {operators.length > 1 && <OperatorPicker operators={operators} value={operator} onChange={setOperator} lang={lang} />}

          <div class="cx-confirm-grid">
            <div class="cx-pay-option">
              <span class="cx-eyebrow">{L(lang, { fa: 'با کیف پول', en: 'With wallet' })}</span>
              <span class="cx-price-lg num">{confirmPrice(selectedOffer)}</span>
              <span class="cx-muted">
                {L(lang, { fa: 'موجودی', en: 'Balance' })}: <span class="num">{formatMoneyCents(balanceCents, currency, afnPerUsd, lang)}</span>
              </span>
              <button type="button" class="btn btn-navy" disabled={buying} onClick={() => buyNumber(selectedOffer, 'wallet')}>
                {buying ? L(lang, { fa: 'در حال خرید…', en: 'Buying…' }) : tr(lang, 'pay_wallet')}
              </button>
            </div>
            <div class="cx-pay-option">
              <span class="cx-eyebrow">{L(lang, { fa: 'با امتیاز', en: 'With points' })}</span>
              <span class="cx-price-lg num is-points">{confirmPts(selectedOffer)}</span>
              <span class="cx-muted">
                {L(lang, { fa: 'امتیاز تو', en: 'You have' })}: <span class="num">{pointsBalance.toLocaleString('en-US')} {tr(lang, 'pts')}</span>
              </span>
              <button type="button" class="btn btn-emerald" disabled={buying} onClick={() => buyNumber(selectedOffer, 'points')}>
                {tr(lang, 'pay_points')}
              </button>
            </div>
          </div>
          <p class="cx-otp-note">
            {selectedRent
              ? L(lang, {
                  fa: 'شماره اجاره‌ای در تمام مدت اجاره همه پیامک‌ها را دریافت می‌کند و قابل تمدید است. تا ۴۰ دقیقه اول قابل لغو با بازگشت کامل وجه است.',
                  en: 'A rented number receives every SMS for the whole period and can be extended. Cancel within the first 40 minutes for a full refund.',
                })
              : L(lang, {
                  fa: 'اگر پیامکی نرسد، می‌توانی لغو کنی و مبلغ کامل برمی‌گردد.',
                  en: 'No SMS? Cancel anytime before a code arrives for a full refund.',
                })}
          </p>
        </section>
      )}

      {gatewayErr ? (
        <section class="card empty-state cx-empty is-error" role="alert">
          <EmptyArt kind="error" />
          <h2>{L(lang, { fa: 'قیمت‌ها دریافت نشد', en: 'Couldn’t load prices' })}</h2>
          <p>{gatewayErr}</p>
          <div class="cx-actions is-center">
            <button type="button" class="btn btn-navy" onClick={() => (mode === 'rent' ? loadRent(serviceCode) : loadPrices(serviceCode))}>
              <RefreshIcon size={14} />
              <span>{L(lang, { fa: 'تلاش دوباره', en: 'Try again' })}</span>
            </button>
          </div>
        </section>
      ) : loading || (mode === 'rent' && (rentLoading || rentMap === null)) ? (
        <section class="card">
          <SkeletonRows count={5} label={L(lang, { fa: 'در حال دریافت قیمت‌های زنده…', en: 'Loading live prices…' })} />
        </section>
      ) : mode === 'smart' ? (
        smartPicks.length === 0 ? (
          <section class="card empty-state cx-empty">
            <EmptyArt kind="numbers" />
            <h2>{L(lang, { fa: 'فعلاً شماره‌ای برای این اپ نیست', en: 'No numbers for this app right now' })}</h2>
            <p>{L(lang, { fa: 'چند دقیقه بعد دوباره سر بزن یا اپ دیگری انتخاب کن.', en: 'Check back in a few minutes or pick another app.' })}</p>
            <div class="cx-actions is-center">
              <button type="button" class="btn btn-soft" onClick={() => setServicePickerOpen(true)}>
                {L(lang, { fa: 'انتخاب اپ دیگر', en: 'Choose another app' })}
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
                  {L(lang, { fa: 'دریافت شماره', en: 'Get this number' })}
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
              placeholder={L(lang, { fa: 'جستجوی کشور…', en: 'Search countries…' })}
              value={countrySearch}
              onInput={(e) => setCountrySearch((e.target as HTMLInputElement).value)}
            />
          </label>

          {filteredOffers.length === 0 ? (
            <div class="empty-state compact cx-empty">
              <EmptyArt kind={countrySearch.trim() ? 'search' : 'numbers'} compact />
              <p>
                {countrySearch.trim()
                  ? L(lang, { fa: 'کشوری با این نام پیدا نشد.', en: 'No country matches your search.' })
                  : L(lang, { fa: 'فعلاً برای این اپ شماره‌ای موجود نیست.', en: 'No numbers in stock for this app right now.' })}
              </p>
              {countrySearch.trim() ? (
                <button type="button" class="btn btn-soft btn-sm" onClick={() => setCountrySearch('')}>
                  {L(lang, { fa: 'پاک کردن جستجو', en: 'Clear search' })}
                </button>
              ) : (
                <button type="button" class="btn btn-soft btn-sm" onClick={() => setServicePickerOpen(true)}>
                  {L(lang, { fa: 'انتخاب اپ دیگر', en: 'Choose another app' })}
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
                      <span class="num">
                        {mode === 'rent' && 'options' in offer
                          ? L(lang, { fa: `از ${price(offer)}`, en: `from ${price(offer)}` })
                          : price(offer)}
                      </span>
                      <span class="cx-muted num">
                        {mode === 'rent' && 'options' in offer
                          ? (offer as { options: RentOption[] }).options.map((o) => durationLabel(o.hours, lang)).slice(0, 3).join(' · ')
                          : pts(offer)}
                      </span>
                    </div>
                    <button
                      type="button"
                      class="btn btn-navy btn-sm"
                      onClick={() => {
                        haptic('light');
                        setRentHours(null);
                        setSelectedOffer(offer);
                      }}
                    >
                      {mode === 'rent' ? L(lang, { fa: 'اجاره', en: 'Rent' }) : L(lang, { fa: 'خرید', en: 'Buy' })}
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
