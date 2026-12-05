import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { ProductCopy } from '../../components/ProductCopy';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import type { LangCode, SmmServiceItem } from '../../types';
import { tr, L, pickFaEn, pickI18n, fmtNum, formatMoneyUsd, formatMoneyCents } from '../../i18n';
import { haptic } from '../../telegram';
import { PlatformIcon, RefreshIcon, SearchIcon, CloseIcon } from '../../components/Icons';
import { EmptyState, SkeletonCards, TONE_BADGE, fmtDateTime, type Tone } from './commerceUi';
import { Select } from '../../components/Select';
import { ProductLogo, guessBrand } from '../../components/ProductLogo';

interface CatalogRes {
  platforms: Array<{ id: string; label?: string; labelEn: string; labelFa: string }>;
  categories: Array<{ categoryEn: string; categoryFa: string; label?: string; count: number }>;
  items: SmmServiceItem[];
  total: number;
  page: number;
  totalPages: number;
  markupPercent: number;
  configured: boolean;
}

const FALLBACK_PLATFORMS: CatalogRes['platforms'] = [
  { id: 'all', labelEn: 'All', labelFa: 'همه' },
  { id: 'telegram', labelEn: 'Telegram', labelFa: 'تلگرام' },
  { id: 'instagram', labelEn: 'Instagram', labelFa: 'اینستاگرام' },
  { id: 'tiktok', labelEn: 'TikTok', labelFa: 'تیک‌تاک' },
  { id: 'youtube', labelEn: 'YouTube', labelFa: 'یوتیوب' },
  { id: 'twitter', labelEn: 'X / Twitter', labelFa: 'توییتر / X' },
  { id: 'facebook', labelEn: 'Facebook', labelFa: 'فیسبوک' },
];

/** Provider statuses arrive as free-form English ("In progress", "Partial", …). */
function smmStatus(raw: string, lang: LangCode): { label: string; tone: Tone } {
  const s = String(raw || '').toLowerCase().replace(/[\s_-]+/g, '');
  if (s === 'completed' || s === 'complete' || s === 'success')
    return { label: L(lang, { fa: 'تکمیل‌شده', en: 'Completed' }), tone: 'success' };
  if (s === 'partial')
    return { label: L(lang, { fa: 'تکمیل ناقص', en: 'Partial' }), tone: 'warning' };
  if (s === 'canceled' || s === 'cancelled' || s === 'fail' || s === 'failed')
    return { label: L(lang, { fa: 'لغوشده', en: 'Cancelled' }), tone: 'danger' };
  if (s === 'refunded')
    return { label: L(lang, { fa: 'بازپرداخت‌شده', en: 'Refunded' }), tone: 'neutral' };
  if (s === 'inprogress' || s === 'processing')
    return { label: L(lang, { fa: 'در حال انجام', en: 'In progress' }), tone: 'info' };
  if (s === 'pending')
    return { label: L(lang, { fa: 'در صف', en: 'Pending' }), tone: 'info' };
  return { label: raw || '—', tone: 'neutral' };
}

export function SocialMediaPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  // The catalog API only knows Persian and English; same value as before (fa → 'fa', others → 'en').
  const catalogLang = lang;
  const brandOf = (s: SmmServiceItem) => guessBrand(s.platform, s.categoryEn, s.nameEn);
  const svcTitle = (s: SmmServiceItem) => s.title || pickFaEn(lang, s.nameFa, s.nameEn);
  const svcGroup = (s: SmmServiceItem) => s.groupLabel || pickFaEn(lang, s.categoryFa, s.categoryEn);
  const svcRef = (s: SmmServiceItem) => s.itemId ?? s.serviceId;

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
  const [linkTouched, setLinkTouched] = useState(false);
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
        lang: catalogLang,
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
  }, [platform, categoryEn, debouncedQ, page, catalogLang, showError]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openOrder = (svc: SmmServiceItem) => {
    haptic('light');
    setSelected(svc);
    setLink('');
    setLinkTouched(false);
    setQty(Math.max(svc.minQty, Math.min(svc.maxQty, Math.max(100, svc.minQty))));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const calcPriceUsd = (svc: SmmServiceItem, q: number) => Math.max(0.01, (svc.retailRatePer1000 * q) / 1000);
  const calcPoints = (svc: SmmServiceItem, q: number) => {
    const ptsPerUsd = bootstrap?.config?.pointsPerUsd || 100;
    return Math.max(1, Math.ceil(calcPriceUsd(svc, q) * ptsPerUsd));
  };

  const linkInvalid = link.trim().length < 3;
  const linkError = L(lang, {
    fa: 'لینک پست یا کانال، یا نام کاربری (مثل ‎@username‎) را وارد کنید.',
    en: 'Enter a post or channel link, or a username like @username.',
  });

  const placeOrder = async (paymentMethod: 'wallet' | 'points') => {
    if (!selected) return;
    if (link.trim().length < 3) {
      setLinkTouched(true);
      haptic('warning');
      showToast(linkError);
      return;
    }
    setBuying(true);
    try {
      const res = await api.post<{ providerOrderId: string }>('/api/smm/buy', {
        ...(selected.itemId !== undefined ? { itemId: selected.itemId } : {}),
        serviceId: selected.serviceId,
        link: link.trim(),
        quantity: qty,
        paymentMethod,
      });
      await refreshBootstrap();
      setSelected(null);
      setTab('orders');
      haptic('success');
      showToast(
        L(lang, {
          fa: `سفارش ‎#${res.providerOrderId}‎ ثبت شد`,
          en: `Order #${res.providerOrderId} placed`,
        }),
        'success'
      );
    } catch (err: unknown) {
      haptic('error');
      showError(err);
    } finally {
      setBuying(false);
    }
  };

  const checkStatus = async (providerOrderId: string) => {
    try {
      const res = await api.post<{ status: string }>('/api/smm/status', { providerOrderId });
      await refreshBootstrap();
      showToast(`${L(lang, { fa: 'وضعیت', en: 'Status' })}: ${smmStatus(res.status, lang).label}`);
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
        })
      )
    ) {
      return;
    }
    setManagingId(providerOrderId);
    try {
      await api.post('/api/smm/manage', { providerOrderId, action });
      await refreshBootstrap();
      haptic('success');
      showToast(
        action === 'refill'
          ? L(lang, { fa: 'درخواست جبران ریزش ثبت شد', en: 'Refill requested' })
          : L(lang, { fa: 'درخواست لغو ثبت شد', en: 'Cancellation requested' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setManagingId(null);
    }
  };

  const resetFilters = () => {
    setQuery('');
    setDebouncedQ('');
    setPlatform('all');
    setCategoryEn('');
    setPage(0);
  };

  const smmOrders = bootstrap?.smmOrders || [];
  const pts = tr(lang, 'pts');
  const money = (usd: number) => formatMoneyUsd(usd, currency, afnPerUsd, lang);

  // ── Order form ──────────────────────────────────────────────────────────────
  if (selected) {
    const qtyOutOfRange = qty < selected.minQty || qty > selected.maxQty;
    const presets = [100, 500, 1000, 5000].filter((n) => n >= selected.minQty && n <= selected.maxQty);
    const showLinkError = linkTouched && linkInvalid;
    return (
      <div class="smm-page">
        <div class="page-header">
          <div class="cm-head-row">
            <button type="button" class="btn btn-soft btn-sm cm-back" onClick={() => setSelected(null)}>
              <span class="cm-back-arrow" aria-hidden="true">←</span>
              <span>{L(lang, { fa: 'سرویس‌ها', en: 'Services' })}</span>
            </button>
            <div class="cm-head-text">
              <h1>{svcTitle(selected)}</h1>
              <p>{svcGroup(selected)}</p>
            </div>
          </div>
        </div>

        <div class="two-col cm-detail-grid">
          <section class="card cm-svc-summary">
            <div class="cm-badges">
              <span class="badge badge-muted cm-num" dir="ltr">#{svcRef(selected)}</span>
              <span class="badge badge-sky">{svcGroup(selected)}</span>
              {selected.refill && (
                <span class="badge badge-live">
                  {L(lang, { fa: 'با جبران ریزش', en: 'Refill included' })}
                </span>
              )}
            </div>
            <div class="cm-svc-head">
              <ProductLogo name={svcTitle(selected)} brand={brandOf(selected)} size={52} />
              <h2 class="cm-svc-title">{svcTitle(selected)}</h2>
            </div>
            <ProductCopy tagline={selected.tagline} description={selected.description} highlights={selected.highlights} />
            <dl class="cm-stats">
              <div class="cm-stat is-accent">
                <dt>{tr(lang, 'per_1k')}</dt>
                <dd class="cm-num" dir="auto">{money(selected.retailRatePer1000)}</dd>
              </div>
              <div class="cm-stat">
                <dt>{L(lang, { fa: 'حداقل', en: 'Min' })}</dt>
                <dd class="cm-num" dir="ltr">{fmtNum(selected.minQty)}</dd>
              </div>
              <div class="cm-stat">
                <dt>{L(lang, { fa: 'حداکثر', en: 'Max' })}</dt>
                <dd class="cm-num" dir="ltr">{fmtNum(selected.maxQty)}</dd>
              </div>
            </dl>
            <p class="cm-hint">
              {L(lang, {
                fa: 'حساب یا پست باید عمومی باشد. تا تکمیل سفارش، نام کاربری را تغییر ندهید.',
                en: 'Keep the account or post public, and don’t change the username until the order completes.',
              })}
            </p>
          </section>

          <section class="card">
            <h2 class="cm-card-title">{L(lang, { fa: 'ثبت سفارش', en: 'Place order' })}</h2>
            <div class="cm-form">
              <div class="field cm-field">
                <label for="smm-link">
                  {L(lang, { fa: 'لینک یا نام کاربری', en: 'Link or username' })}
                </label>
                <input
                  id="smm-link"
                  class={`input cm-ltr-input ${showLinkError ? 'is-invalid' : ''}`}
                  dir="ltr"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellcheck={false}
                  placeholder="https://t.me/…  ·  @username"
                  value={link}
                  aria-invalid={showLinkError}
                  aria-describedby="smm-link-msg"
                  onInput={(e) => setLink((e.target as HTMLInputElement).value)}
                  onBlur={() => setLinkTouched(true)}
                />
                <div id="smm-link-msg" class={`cm-field-msg ${showLinkError ? 'is-error' : ''}`} role={showLinkError ? 'alert' : undefined}>
                  {showLinkError
                    ? linkError
                    : L(lang, {
                        fa: 'لینک کامل پست، کانال یا صفحه را کپی و اینجا بچسبانید.',
                        en: 'Paste the full link to the post, channel or profile.',
                      })}
                </div>
              </div>

              <div class="field cm-field">
                <label for="smm-qty">
                  {L(lang, { fa: 'تعداد', en: 'Quantity' })}
                </label>
                <input
                  id="smm-qty"
                  class={`input cm-ltr-input cm-num ${qtyOutOfRange ? 'is-invalid' : ''}`}
                  type="number"
                  dir="ltr"
                  inputMode="numeric"
                  min={selected.minQty}
                  max={selected.maxQty}
                  value={qty}
                  aria-invalid={qtyOutOfRange}
                  aria-describedby="smm-qty-msg"
                  onInput={(e) => setQty(Number((e.target as HTMLInputElement).value) || selected.minQty)}
                />
                <div id="smm-qty-msg" class={`cm-field-msg ${qtyOutOfRange ? 'is-error' : ''}`}>
                  {L(lang, { fa: 'مجاز:', en: 'Allowed:' })}{' '}
                  <bdi class="cm-num" dir="ltr">
                    {fmtNum(selected.minQty)} – {fmtNum(selected.maxQty)}
                  </bdi>
                </div>
                {presets.length > 0 && (
                  <div class="cm-presets" role="group" aria-label={L(lang, { fa: 'تعداد پیشنهادی', en: 'Quick amounts' })}>
                    {presets.map((n) => (
                      <button
                        key={n}
                        type="button"
                        class={`chip-btn cm-num ${qty === n ? 'active' : ''}`}
                        aria-pressed={qty === n}
                        onClick={() => {
                          haptic('selection');
                          setQty(n);
                        }}
                      >
                        {fmtNum(n)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div class="cm-total" aria-live="polite">
                <div>
                  <div class="cm-total-label">{L(lang, { fa: 'مبلغ کل', en: 'Total' })}</div>
                  <div class="cm-total-value cm-num" dir="auto">{money(calcPriceUsd(selected, qty))}</div>
                  <div class="cm-total-sub">
                    <bdi class="cm-num" dir="ltr">{fmtNum(qty)}</bdi> × <bdi class="cm-num" dir="auto">{money(selected.retailRatePer1000)}</bdi> / 1,000
                  </div>
                </div>
                <div class="cm-total-alt">
                  <div class="cm-total-label">{L(lang, { fa: 'یا با امتیاز', en: 'Or with points' })}</div>
                  <div class="cm-total-points cm-num" dir="auto">
                    {fmtNum(calcPoints(selected, qty))} {pts}
                  </div>
                </div>
              </div>

              <div class="cm-pay-actions">
                <button type="button" class="btn btn-navy cm-btn-block" disabled={buying} onClick={() => placeOrder('wallet')}>
                  {tr(lang, 'pay_wallet')}
                </button>
                <button type="button" class="btn btn-emerald cm-btn-block" disabled={buying} onClick={() => placeOrder('points')}>
                  {tr(lang, 'pay_points')}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ── Catalog / orders ────────────────────────────────────────────────────────
  const platforms = catalog?.platforms || FALLBACK_PLATFORMS;
  const hasFilters = Boolean(query || categoryEn || platform !== 'all');

  return (
    <div class="smm-page">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'social_title')}</h1>
          <p>{tr(lang, 'social_sub')}</p>
        </div>
        <div class="seg-bar cm-seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'order'} class={`seg-btn ${tab === 'order' ? 'active' : ''}`} onClick={() => setTab('order')}>
            {tr(lang, 'tab_order')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'orders'} class={`seg-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            {tr(lang, 'tab_orders')} <span class="cm-count cm-num">{fmtNum(smmOrders.length)}</span>
          </button>
        </div>
      </div>

      {tab === 'order' ? (
        <>
          <div class="cm-chip-scroll" role="tablist" aria-label={L(lang, { fa: 'پلتفرم', en: 'Platform' })}>
            {platforms.map((p) => (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={platform === p.id}
                class={`chip-btn ${platform === p.id ? 'active' : ''}`}
                onClick={() => {
                  haptic('selection');
                  setPlatform(p.id);
                  setCategoryEn('');
                  setPage(0);
                }}
              >
                <PlatformIcon id={p.id} size={15} />
                <span>{p.label || pickFaEn(lang, p.labelFa, p.labelEn)}</span>
              </button>
            ))}
          </div>

          <div class="cm-filters">
            <div class="cm-search">
              <input
                class="input"
                type="search"
                enterKeyHint="search"
                aria-label={L(lang, { fa: 'جستجوی سرویس', en: 'Search services' })}
                placeholder={L(lang, {
                  fa: 'جستجو: ممبر تلگرام، فالوور اینستاگرام…',
                  en: 'Search: Telegram members, Instagram followers…',
                })}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
              <span class="cm-search-icon" aria-hidden="true">
                <SearchIcon size={16} />
              </span>
            </div>

            <Select
              ariaLabel={L(lang, { fa: 'دسته‌بندی', en: 'Category' })}
              value={categoryEn}
              onChange={(v) => {
                setCategoryEn(v);
                setPage(0);
              }}
              menuWidth={300}
              title={L(lang, { fa: 'انتخاب دسته‌بندی', en: 'Choose a category' })}
              options={[
                { value: '', label: tr(lang, 'all_categories') },
                ...(catalog?.categories || []).map((c) => ({
                  value: c.categoryEn,
                  label: c.label || pickFaEn(lang, c.categoryFa, c.categoryEn),
                  hint: fmtNum(c.count),
                })),
              ]}
            />
          </div>

          {!loading && catalog && !catalog.configured && catalog.items.length === 0 ? (
            <EmptyState
              art="soon"
              title={L(lang, { fa: 'این بخش به‌زودی فعال می‌شود', en: 'Coming online soon' })}
              body={L(lang, {
                fa: 'فهرست سرویس‌های شبکه‌های اجتماعی هنوز آماده نیست. کمی بعد دوباره سر بزنید.',
                en: 'The social media catalog isn’t ready yet. Please check back a little later.',
              })}
              action={{ label: tr(lang, 'refresh'), onClick: () => loadCatalog() }}
            />
          ) : loading ? (
            <SkeletonCards count={5} label={L(lang, { fa: 'در حال بارگذاری سرویس‌ها…', en: 'Loading services…' })} />
          ) : catalog && catalog.items.length === 0 ? (
            <EmptyState
              art="search"
              title={L(lang, { fa: 'سرویسی پیدا نشد', en: 'No services found' })}
              body={L(lang, {
                fa: 'عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید.',
                en: 'Try another search term or clear the filters.',
              })}
              action={
                hasFilters
                  ? { label: L(lang, { fa: 'پاک کردن فیلترها', en: 'Clear filters' }), onClick: resetFilters }
                  : undefined
              }
            />
          ) : (
            <>
              <div class="cm-svc-list">
                {(catalog?.items || []).map((svc) => (
                  <article key={svcRef(svc)} class="card cm-svc-card">
                    <ProductLogo name={svcTitle(svc)} brand={brandOf(svc)} size={44} class="cm-svc-logo" />
                    <div class="cm-svc-main">
                      <div class="cm-badges">
                        <span class="badge badge-muted cm-num" dir="ltr">#{svcRef(svc)}</span>
                        <span class="badge badge-sky">{svcGroup(svc)}</span>
                        {svc.refill && <span class="badge badge-live">{L(lang, { fa: 'جبران ریزش', en: 'Refill' })}</span>}
                      </div>
                      <h3 class="cm-svc-name">{svcTitle(svc)}</h3>
                      {svc.tagline && <p class="cm-svc-tagline" dir="auto">{svc.tagline}</p>}
                      <div class="cm-svc-limits">
                        <span>
                          {L(lang, { fa: 'حداقل', en: 'Min' })}{' '}
                          <bdi class="cm-num" dir="ltr">{fmtNum(svc.minQty)}</bdi>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {L(lang, { fa: 'حداکثر', en: 'Max' })}{' '}
                          <bdi class="cm-num" dir="ltr">{fmtNum(svc.maxQty)}</bdi>
                        </span>
                      </div>
                    </div>

                    <div class="cm-svc-buy">
                      <div class="cm-price">
                        <div class="cm-price-main cm-num" dir="auto">{money(svc.retailRatePer1000)}</div>
                        <div class="cm-price-sub">
                          {tr(lang, 'per_1k')} · <bdi class="cm-num" dir="auto">{fmtNum(svc.pointsPer1000)} {pts}</bdi>
                        </div>
                      </div>
                      <button type="button" class="btn btn-navy cm-buy-btn" onClick={() => openOrder(svc)}>
                        {tr(lang, 'btn_order')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {catalog && catalog.totalPages > 1 && (
                <nav class="cm-pager" aria-label={L(lang, { fa: 'صفحه‌ها', en: 'Pages' })}>
                  <button type="button" class="btn btn-soft btn-sm" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                    {L(lang, { fa: 'قبلی', en: 'Previous' })}
                  </button>
                  <span class="cm-pager-info">
                    <bdi class="cm-num" dir="ltr">
                      {page + 1} / {catalog.totalPages}
                    </bdi>
                    <span class="cm-pager-total">
                      {L(lang, { fa: 'مجموع', en: 'Total' })} <bdi class="cm-num" dir="ltr">{fmtNum(catalog.total)}</bdi>
                    </span>
                  </span>
                  <button type="button" class="btn btn-soft btn-sm" disabled={page >= catalog.totalPages - 1} onClick={() => setPage((p) => p + 1)}>
                    {L(lang, { fa: 'بعدی', en: 'Next' })}
                  </button>
                </nav>
              )}
            </>
          )}
        </>
      ) : (
        <div class="cm-svc-list">
          {smmOrders.length === 0 ? (
            <EmptyState
              art="orders"
              title={L(lang, { fa: 'هنوز سفارشی ثبت نکرده‌اید', en: 'No orders yet' })}
              body={tr(lang, 'no_orders_yet')}
              action={{ label: L(lang, { fa: 'مشاهده سرویس‌ها', en: 'Browse services' }), onClick: () => setTab('order') }}
            />
          ) : (
            smmOrders.map((o) => {
              const st = smmStatus(o.status, lang);
              const busy = managingId === o.providerOrderId;
              return (
                <article key={o.providerOrderId} class="card cm-order-card">
                  <div class="cm-order-head">
                    <div class="cm-order-title">
                      <span class={`badge ${TONE_BADGE[st.tone]}`}>{st.label}</span>
                      <span class="cm-order-id cm-num" dir="ltr">#{o.providerOrderId}</span>
                    </div>
                    <span class="cm-order-amount cm-num" dir="auto">
                      {o.paymentMethod === 'points' ? `${fmtNum(o.pointsSpent)} ${pts}` : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}
                    </span>
                  </div>
                  <div class="cm-order-name">{pickI18n(lang, o.title, pickFaEn(lang, o.serviceNameFa, o.serviceNameEn))}</div>
                  <div class="cm-order-link" dir="ltr">{o.link}</div>
                  <div class="cm-order-meta">
                    <span>
                      {L(lang, { fa: 'تعداد', en: 'Qty' })} <bdi class="cm-num" dir="ltr">{fmtNum(o.quantity)}</bdi>
                    </span>
                    {o.remains ? (
                      <span>
                        {L(lang, { fa: 'باقی‌مانده', en: 'Remaining' })} <bdi class="cm-num" dir="ltr">{o.remains}</bdi>
                      </span>
                    ) : null}
                    {o.createdAt ? <span class="cm-num">{fmtDateTime(o.createdAt, lang)}</span> : null}
                  </div>
                  <div class="cm-order-actions">
                    <button type="button" class="btn btn-soft btn-sm" onClick={() => checkStatus(o.providerOrderId)}>
                      <RefreshIcon size={14} />
                      <span>{L(lang, { fa: 'بروزرسانی وضعیت', en: 'Update status' })}</span>
                    </button>
                    {o.refillAllowed && (
                      <button type="button" class="btn btn-emerald btn-sm" disabled={busy} onClick={() => manageOrder(o.providerOrderId, 'refill')}>
                        {L(lang, { fa: 'درخواست جبران', en: 'Request refill' })}
                      </button>
                    )}
                    {o.cancelAllowed && (
                      <button type="button" class="btn btn-danger btn-sm" disabled={busy} onClick={() => manageOrder(o.providerOrderId, 'cancel')}>
                        <CloseIcon size={13} />
                        <span>{L(lang, { fa: 'لغو سفارش', en: 'Cancel order' })}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
