import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { ProductCopy } from '../../components/ProductCopy';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import type { DigitalProductItem, LangCode } from '../../types';
import { tr, L, pickFaEn, pickI18n, fmtNum, formatMoneyUsd, formatMoneyCents } from '../../i18n';
import { haptic } from '../../telegram';
import { MonitorIcon, SearchIcon, RefreshIcon, CheckIcon, BoltIcon, LockIcon, PlusIcon } from '../../components/Icons';
import { CopyButton, EmptyState, SkeletonCards, TONE_BADGE, fmtDateTime, useCopy, type Tone } from './commerceUi';
import { ProductLogo } from '../../components/ProductLogo';

interface DigitalCatalogRes {
  categories: Array<{ id: string; label?: string; labelEn: string; labelFa: string }>;
  items: DigitalProductItem[];
  total: number;
  markupPercent: number;
  configured: boolean;
}

const FALLBACK_CATEGORIES: DigitalCatalogRes['categories'] = [
  { id: 'all', labelEn: 'All', labelFa: 'همه' },
  { id: 'ai', labelEn: 'AI & APIs', labelFa: 'هوش مصنوعی' },
  { id: 'vpn', labelEn: 'VPN & Proxy', labelFa: 'وی‌پی‌ان و پروکسی' },
  { id: 'design', labelEn: 'Design & Video', labelFa: 'طراحی و ویدیو' },
  { id: 'streaming', labelEn: 'Streaming', labelFa: 'فیلم و موزیک' },
  { id: 'productivity', labelEn: 'Productivity', labelFa: 'اداری و ایمیل' },
  { id: 'dev', labelEn: 'Dev & Cloud', labelFa: 'برنامه‌نویسی' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function digitalStatus(raw: string, lang: LangCode): { label: string; tone: Tone } {
  const s = String(raw || '').toLowerCase();
  if (s === 'delivered' || s === 'completed')
    return { label: L(lang, { fa: 'تحویل شد', en: 'Delivered' }), tone: 'success' };
  if (s === 'failed' || s === 'cancelled' || s === 'canceled')
    return { label: L(lang, { fa: 'ناموفق', en: 'Failed' }), tone: 'danger' };
  if (s === 'refunded')
    return { label: L(lang, { fa: 'بازپرداخت‌شده', en: 'Refunded' }), tone: 'neutral' };
  if (s === 'pending' || s === 'processing')
    return { label: L(lang, { fa: 'در حال آماده‌سازی', en: 'Processing' }), tone: 'info' };
  return { label: raw || '—', tone: 'neutral' };
}

function ProductThumb({ src, alt, size = 'md' }: { src: string | null; alt: string; size?: 'md' | 'lg' }) {
  return <ProductLogo name={alt} src={src} size={size === 'lg' ? 60 : 48} />;
}

function DeliveryBadge({ lang, emailActivation }: { lang: LangCode; emailActivation: boolean }) {
  return emailActivation ? (
    <span class="badge badge-sky cm-badge-icon">
      <LockIcon size={12} />
      <span>{L(lang, { fa: 'فعال‌سازی روی ایمیل شما', en: 'Activated on your email' })}</span>
    </span>
  ) : (
    <span class="badge badge-live cm-badge-icon">
      <BoltIcon size={12} />
      <span>{L(lang, { fa: 'تحویل آنی', en: 'Instant delivery' })}</span>
    </span>
  );
}

export function DigitalAccountsPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();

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
  const [emailsTouched, setEmailsTouched] = useState<boolean[]>([]);
  const [buying, setBuying] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const { copiedId, copy } = useCopy();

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
          lang,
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
    [category, debouncedQ, inStockOnly, lang, showError]
  );

  useEffect(() => {
    loadCatalog(false);
  }, [loadCatalog]);

  const openProduct = (p: DigitalProductItem) => {
    haptic('light');
    setSelected(p);
    setQty(1);
    setEmails(['']);
    setEmailsTouched([]);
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

  const emailError = L(lang, {
    fa: 'یک ایمیل معتبر وارد کنید (مثل name@gmail.com).',
    en: 'Enter a valid email, e.g. name@gmail.com.',
  });

  const buyProduct = async (paymentMethod: 'wallet' | 'points') => {
    if (!selected) return;
    if (selected.requiresEmailActivation) {
      const valid = emails.slice(0, qty).every((e) => EMAIL_RE.test(e.trim()));
      if (!valid) {
        setEmailsTouched(emails.slice(0, qty).map(() => true));
        haptic('warning');
        showToast(
          L(lang, {
            fa: 'برای فعال‌سازی، ایمیل معتبر وارد کنید.',
            en: 'Enter a valid email address for activation.',
          })
        );
        return;
      }
    }

    setBuying(true);
    try {
      const payload: Record<string, unknown> = {
        ...(selected.itemId !== undefined ? { itemId: selected.itemId } : {}),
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
      haptic('success');
      showToast(
        res.status === 'delivered'
          ? L(lang, { fa: 'تحویل شد! اطلاعات حساب در «اکانت‌های من» است.', en: 'Delivered! Find it in My accounts.' })
          : L(lang, { fa: 'سفارش فعال‌سازی ثبت شد. نتیجه را در «اکانت‌های من» دنبال کنید.', en: 'Activation order placed. Track it in My accounts.' }),
        'success'
      );
    } catch (err: unknown) {
      haptic('error');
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
      showToast(`${L(lang, { fa: 'وضعیت', en: 'Status' })}: ${digitalStatus(res.status, lang).label}`);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setCheckingId(null);
    }
  };

  const copyKey = async (text: string, id: string) => {
    const ok = await copy(text, id);
    if (!ok) {
      showToast(L(lang, { fa: 'کپی نشد؛ متن را نگه دارید و دستی کپی کنید.', en: 'Couldn’t copy. Long-press the text to copy it.' }), 'warning');
    }
  };

  const toggleReveal = (id: string) => {
    haptic('selection');
    setRevealed((r) => ({ ...r, [id]: !r[id] }));
  };

  const digitalOrders = bootstrap?.digitalOrders || [];
  const totalUsd = selected ? selected.retailPriceUsd * qty : 0;
  const totalPts = selected ? selected.requiredPoints * qty : 0;
  const pts = tr(lang, 'pts');
  const money = (usd: number) => formatMoneyUsd(usd, currency, afnPerUsd, lang);

  // ── Product detail / checkout ───────────────────────────────────────────────
  if (selected) {
    return (
      <div class="digi-page">
        <div class="page-header">
          <div class="cm-head-row">
            <button type="button" class="btn btn-soft btn-sm cm-back" onClick={() => setSelected(null)}>
              <span class="cm-back-arrow" aria-hidden="true">←</span>
              <span>{L(lang, { fa: 'فروشگاه', en: 'Store' })}</span>
            </button>
            <div class="cm-head-text">
              <h1 dir="auto">{selected.name}</h1>
              <p>{L(lang, { fa: 'جزئیات محصول و پرداخت', en: 'Product details & checkout' })}</p>
            </div>
          </div>
        </div>

        <div class="two-col cm-detail-grid">
          <section class="card">
            <div class="cm-product-head">
              <ProductThumb src={selected.imageUrl} alt={selected.name} size="lg" />
              <div class="cm-product-head-text">
                <h2 class="cm-svc-title" dir="auto">{selected.name}</h2>
                <div class="cm-badges">
                  <DeliveryBadge lang={lang} emailActivation={selected.requiresEmailActivation} />
                  {selected.sold > 0 && (
                    <span class="badge badge-muted">
                      <bdi class="cm-num" dir="ltr">{fmtNum(selected.sold)}+</bdi> {L(lang, { fa: 'فروش', en: 'sold' })}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {selected.description || selected.tagline ? (
              <ProductCopy tagline={selected.tagline} description={selected.description} highlights={selected.highlights} />
            ) : (
              <p class="cm-hint">
                {selected.requiresEmailActivation
                  ? L(lang, { fa: 'پس از پرداخت، اشتراک روی ایمیلی که وارد می‌کنید فعال می‌شود.', en: 'After payment, the subscription is activated on the email you enter.' })
                  : L(lang, { fa: 'بلافاصله پس از پرداخت، اطلاعات حساب در «اکانت‌های من» نمایش داده می‌شود.', en: 'Your account details appear in My accounts right after payment.' })}
              </p>
            )}
          </section>

          <section class="card cm-checkout">
            <h2 class="cm-card-title">{L(lang, { fa: 'تکمیل خرید', en: 'Checkout' })}</h2>

            <div class="cm-form">
              <div class="field cm-field">
                <label for="digi-qty">{L(lang, { fa: 'تعداد', en: 'Quantity' })}</label>
                <div class="cm-stepper">
                  <button
                    type="button"
                    class="btn btn-soft cm-step-btn"
                    aria-label={L(lang, { fa: 'کم کردن', en: 'Decrease' })}
                    disabled={qty <= 1}
                    onClick={() => {
                      haptic('selection');
                      updateQty(qty - 1);
                    }}
                  >
                    −
                  </button>
                  <input
                    id="digi-qty"
                    class="input cm-num cm-step-input"
                    type="number"
                    dir="ltr"
                    inputMode="numeric"
                    min={1}
                    max={20}
                    value={qty}
                    onInput={(e) => updateQty(Number((e.target as HTMLInputElement).value))}
                  />
                  <button
                    type="button"
                    class="btn btn-soft cm-step-btn"
                    aria-label={L(lang, { fa: 'افزودن', en: 'Increase' })}
                    disabled={qty >= 20}
                    onClick={() => {
                      haptic('selection');
                      updateQty(qty + 1);
                    }}
                  >
                    <PlusIcon size={15} />
                  </button>
                </div>
              </div>

              {selected.requiresEmailActivation && (
                <fieldset class="cm-fieldset">
                  <legend class="cm-legend" dir="auto">
                    {selected.activationPrompt ||
                      L(lang, {
                        fa: 'ایمیلی که اشتراک باید روی آن فعال شود:',
                        en: 'Email to activate the subscription on:',
                      })}
                  </legend>
                  {emails.slice(0, qty).map((val, idx) => {
                    const bad = Boolean(emailsTouched[idx]) && !EMAIL_RE.test(val.trim());
                    const label =
                      qty > 1
                        ? `${L(lang, { fa: 'ایمیل', en: 'Email' })} ${idx + 1}`
                        : L(lang, { fa: 'ایمیل', en: 'Email' });
                    return (
                      <div key={idx} class="cm-field">
                        <input
                          class={`input cm-ltr-input ${bad ? 'is-invalid' : ''}`}
                          type="email"
                          dir="ltr"
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="off"
                          spellcheck={false}
                          required
                          aria-label={label}
                          aria-invalid={bad}
                          placeholder={qty > 1 ? `${label} · name@gmail.com` : 'name@gmail.com'}
                          value={val}
                          onInput={(e) => {
                            const next = [...emails];
                            next[idx] = (e.target as HTMLInputElement).value;
                            setEmails(next);
                          }}
                          onBlur={() =>
                            setEmailsTouched((t) => {
                              const next = [...t];
                              next[idx] = true;
                              return next;
                            })
                          }
                        />
                        {bad && (
                          <div class="cm-field-msg is-error" role="alert">
                            {emailError}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </fieldset>
              )}

              <div class="cm-total" aria-live="polite">
                <div>
                  <div class="cm-total-label">{L(lang, { fa: 'مبلغ کل', en: 'Total' })}</div>
                  <div class="cm-total-value cm-num" dir="auto">{money(totalUsd)}</div>
                  {qty > 1 && (
                    <div class="cm-total-sub">
                      <bdi class="cm-num" dir="ltr">{qty}</bdi> × <bdi class="cm-num" dir="auto">{money(selected.retailPriceUsd)}</bdi>
                    </div>
                  )}
                </div>
                <div class="cm-total-alt">
                  <div class="cm-total-label">{L(lang, { fa: 'یا با امتیاز', en: 'Or with points' })}</div>
                  <div class="cm-total-points cm-num" dir="auto">
                    {fmtNum(totalPts)} {pts}
                  </div>
                </div>
              </div>

              <div class="cm-pay-actions">
                <button type="button" class="btn btn-navy cm-btn-block" disabled={buying} onClick={() => buyProduct('wallet')}>
                  {tr(lang, 'pay_wallet')}
                </button>
                <button type="button" class="btn btn-emerald cm-btn-block" disabled={buying} onClick={() => buyProduct('points')}>
                  {tr(lang, 'pay_points')}
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ── Store / my accounts ─────────────────────────────────────────────────────
  const categories = catalog?.categories || FALLBACK_CATEGORIES;
  const hasFilters = Boolean(query || category !== 'all' || !inStockOnly);

  return (
    <div class="digi-page">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'digital_title')}</h1>
          <p>{tr(lang, 'digital_sub')}</p>
        </div>
        <div class="seg-bar cm-seg" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'catalog'} class={`seg-btn ${tab === 'catalog' ? 'active' : ''}`} onClick={() => setTab('catalog')}>
            {L(lang, { fa: 'فروشگاه', en: 'Store' })}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'orders'} class={`seg-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            {L(lang, { fa: 'اکانت‌های من', en: 'My accounts' })}{' '}
            <span class="cm-count cm-num">{fmtNum(digitalOrders.length)}</span>
          </button>
        </div>
      </div>

      {tab === 'catalog' ? (
        <>
          <div class="cm-chip-scroll" role="tablist" aria-label={L(lang, { fa: 'دسته‌بندی', en: 'Category' })}>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={category === c.id}
                class={`chip-btn ${category === c.id ? 'active' : ''}`}
                onClick={() => {
                  haptic('selection');
                  setCategory(c.id);
                }}
              >
                <span>{c.label || pickFaEn(lang, c.labelFa, c.labelEn)}</span>
              </button>
            ))}
          </div>

          <div class="cm-filters is-inline">
            <div class="cm-search">
              <input
                class="input"
                type="search"
                enterKeyHint="search"
                aria-label={L(lang, { fa: 'جستجوی محصول', en: 'Search products' })}
                placeholder={L(lang, { fa: 'جستجو: ChatGPT، CapCut، Canva، VPN…', en: 'Search: ChatGPT, CapCut, Canva, VPN…' })}
                value={query}
                onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
              />
              <span class="cm-search-icon" aria-hidden="true">
                <SearchIcon size={16} />
              </span>
            </div>

            <label class="cm-toggle">
              <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly((e.target as HTMLInputElement).checked)} />
              <span>{L(lang, { fa: 'فقط موجود', en: 'In stock only' })}</span>
            </label>

            <button
              type="button"
              class="btn btn-soft cm-icon-action"
              aria-label={tr(lang, 'refresh')}
              disabled={loading}
              onClick={() => loadCatalog(true)}
            >
              <RefreshIcon size={15} />
              <span class="cm-hide-xs">{tr(lang, 'refresh')}</span>
            </button>
          </div>

          {!loading && catalog && !catalog.configured ? (
            <EmptyState
              art="soon"
              title={L(lang, { fa: 'فروشگاه به‌زودی باز می‌شود', en: 'Store opening soon' })}
              body={L(lang, {
                fa: 'محصولات دیجیتال هنوز در دسترس نیستند. کمی بعد دوباره سر بزنید.',
                en: 'Digital products aren’t available yet. Please check back a little later.',
              })}
              action={{ label: tr(lang, 'refresh'), onClick: () => loadCatalog(true) }}
            />
          ) : loading ? (
            <SkeletonCards grid count={6} label={L(lang, { fa: 'در حال بارگذاری محصولات…', en: 'Loading products…' })} />
          ) : !catalog || catalog.items.length === 0 ? (
            <EmptyState
              art="search"
              title={L(lang, { fa: 'محصولی پیدا نشد', en: 'No products found' })}
              body={L(lang, {
                fa: 'عبارت دیگری را جستجو کنید یا دسته‌بندی دیگری را ببینید.',
                en: 'Try a different search or browse another category.',
              })}
              action={
                hasFilters
                  ? {
                      label: L(lang, { fa: 'نمایش همه محصولات', en: 'Show all products' }),
                      onClick: () => {
                        setQuery('');
                        setDebouncedQ('');
                        setCategory('all');
                        setInStockOnly(false);
                      },
                    }
                  : undefined
              }
            />
          ) : (
            <div class="digital-grid">
              {catalog.items.map((p) => (
                <article key={p.id} class={`digital-card cm-product ${!p.inStock ? 'is-oos' : ''}`}>
                  <div class="cm-product-top">
                    <ProductThumb src={p.imageUrl} alt={p.name} />
                    <div class="cm-product-info">
                      <h3 class="cm-product-name" dir="auto">{p.name}</h3>
                      <div class="cm-badges">
                        {!p.inStock ? (
                          <span class="badge badge-danger">{L(lang, { fa: 'ناموجود', en: 'Out of stock' })}</span>
                        ) : (
                          <DeliveryBadge lang={lang} emailActivation={p.requiresEmailActivation} />
                        )}
                        {p.sold > 0 && (
                          <span class="badge badge-muted">
                            <bdi class="cm-num" dir="ltr">{fmtNum(p.sold)}+</bdi> {L(lang, { fa: 'فروش', en: 'sold' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {(p.tagline || p.description) && (
                    <p class="cm-product-desc" dir="auto">
                      {p.tagline || p.description}
                    </p>
                  )}

                  <div class="cm-product-foot">
                    <div class="cm-price">
                      <div class="cm-price-main cm-num" dir="auto">{money(p.retailPriceUsd)}</div>
                      <div class="cm-price-sub">
                        <bdi class="cm-num" dir="auto">{fmtNum(p.requiredPoints)} {pts}</bdi>
                      </div>
                    </div>
                    <button type="button" class="btn btn-navy cm-buy-btn" disabled={!p.inStock} onClick={() => openProduct(p)}>
                      {p.inStock
                        ? L(lang, { fa: 'مشاهده و خرید', en: 'View & buy' })
                        : L(lang, { fa: 'تمام شد', en: 'Sold out' })}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <div class="cm-svc-list">
          {digitalOrders.length === 0 ? (
            <EmptyState
              art="accounts"
              title={L(lang, { fa: 'هنوز اکانتی نخریده‌اید', en: 'No accounts yet' })}
              body={L(lang, {
                fa: 'اکانت‌ها و کلیدهایی که می‌خرید اینجا نگه داشته می‌شوند تا هر زمان کپی کنید.',
                en: 'Accounts and keys you buy are kept here, ready to copy anytime.',
              })}
              action={{ label: L(lang, { fa: 'رفتن به فروشگاه', en: 'Go to store' }), onClick: () => setTab('catalog') }}
            />
          ) : (
            digitalOrders.map((o) => {
              const st = digitalStatus(o.status, lang);
              return (
                <article key={o.providerOrderId} class="card cm-order-card">
                  <div class="cm-order-head">
                    <div class="cm-product-top">
                      <ProductThumb src={o.productImage} alt={pickI18n(lang, o.title, o.productName)} />
                      <div class="cm-product-info">
                        <div class="cm-order-name" dir="auto">{pickI18n(lang, o.title, o.productName)}</div>
                        <div class="cm-order-meta">
                          <span class={`badge ${TONE_BADGE[st.tone]}`}>{st.label}</span>
                          <bdi class="cm-num" dir="ltr">#{o.providerOrderId.slice(0, 10)}</bdi>
                          <span>
                            × <bdi class="cm-num" dir="ltr">{o.quantity}</bdi>
                          </span>
                          {o.createdAt ? <span class="cm-num">{fmtDateTime(o.createdAt, lang)}</span> : null}
                        </div>
                      </div>
                    </div>
                    <span class="cm-order-amount cm-num" dir="auto">
                      {o.paymentMethod === 'points' ? `${fmtNum(o.pointsSpent)} ${pts}` : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}
                    </span>
                  </div>

                  {o.activationEmails.length > 0 && (
                    <div class="cm-kv">
                      <span class="cm-kv-label">{L(lang, { fa: 'ایمیل فعال‌سازی', en: 'Activation email' })}</span>
                      <bdi class="cm-kv-value" dir="ltr">
                        {o.activationEmails.join(', ')}
                      </bdi>
                    </div>
                  )}

                  {o.deliveredKeys.length > 0 && (
                    <div class="cm-vault" role="group" aria-label={L(lang, { fa: 'اطلاعات حساب', en: 'Account details' })}>
                      <div class="cm-vault-head">
                        <LockIcon size={14} />
                        <span>
                          {L(lang, {
                            fa: 'اطلاعات حساب — فقط برای شما',
                            en: 'Account details — for your eyes only',
                          })}
                        </span>
                      </div>
                      {o.deliveredKeys.map((k, idx) => {
                        const id = `${o.providerOrderId}:${idx}`;
                        const shown = Boolean(revealed[id]);
                        return (
                          <div key={idx} class="cm-vault-row">
                            <code class={`cm-vault-secret ${shown ? '' : 'is-masked'}`} dir="ltr" aria-hidden={!shown}>
                              {shown ? k : '•'.repeat(Math.min(24, Math.max(8, k.length)))}
                            </code>
                            <div class="cm-vault-actions">
                              <button
                                type="button"
                                class="btn btn-soft cm-vault-btn"
                                aria-pressed={shown}
                                onClick={() => toggleReveal(id)}
                              >
                                {shown
                                  ? L(lang, { fa: 'پنهان', en: 'Hide' })
                                  : L(lang, { fa: 'نمایش', en: 'Show' })}
                              </button>
                              <CopyButton
                                lang={lang}
                                copied={copiedId === id}
                                ariaLabel={L(lang, { fa: 'کپی اطلاعات حساب', en: 'Copy account details' })}
                                onCopy={() => copyKey(k, id)}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {o.activationInstructions.length > 0 && (
                    <ul class="cm-instructions">
                      {o.activationInstructions.map((line, i) => (
                        <li key={i}>
                          <CheckIcon size={14} />
                          <span dir="auto">{line}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {o.status !== 'delivered' && (
                    <div class="cm-order-actions">
                      <button type="button" class="btn btn-soft btn-sm" disabled={checkingId === o.providerOrderId} onClick={() => checkOrder(o.providerOrderId)}>
                        <RefreshIcon size={14} />
                        <span>
                          {checkingId === o.providerOrderId
                            ? L(lang, { fa: 'در حال بررسی…', en: 'Checking…' })
                            : L(lang, { fa: 'بررسی تحویل', en: 'Check delivery' })}
                        </span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
