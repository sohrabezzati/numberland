import type { ComponentChildren } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyCents, pickFaEn, pickI18n } from '../../i18n';
import { haptic } from '../../telegram';
import { MegaphoneIcon, MonitorIcon, PhoneIcon, RefreshIcon } from '../../components/Icons';
import {
  CopyButton,
  SkeletonRows,
  StatusBadge,
  VnActiveCard,
  VnReuseButton,
  formatWhen,
  isVnLive,
  refundText as fmtRefund,
  statusText,
  vnPhone,
  type RefundInfo,
} from './customerUi';
import { EmptyArt } from '../../components/brand/EmptyArt';
import { ProductLogo, guessBrand } from '../../components/ProductLogo';

type Kind = 'all' | 'vn' | 'smm' | 'digital';
type StatusFilter = 'all' | 'active' | 'done' | 'cancelled';

export function OrdersPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap, navigate } = useStore();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [kind, setKind] = useState<Kind>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const vnOrders = bootstrap?.orders || [];
  const smmOrders = bootstrap?.smmOrders || [];
  const digitalOrders = bootstrap?.digitalOrders || [];

  const activeVnIds = vnOrders
    .filter((o) => o.status === 'WAIT_CODE' || o.status === 'WAIT_RESEND')
    .map((o) => o.activationId);
  const activeKey = activeVnIds.join(',');
  const pollIds = useRef<string[]>(activeVnIds);
  pollIds.current = activeVnIds;

  const refundText = (r: RefundInfo) => fmtRefund(r, lang, currency, afnPerUsd);
  const money = (method: string, pts: number, cents: number) =>
    method === 'points' ? `${pts} ${tr(lang, 'pts')}` : formatMoneyCents(cents, currency, afnPerUsd, lang);

  // Live SMS polling for waiting numbers: self-rescheduling (never overlaps), paused while the
  // Mini App is hidden, and the full bootstrap is reloaded only when something actually changed.
  useEffect(() => {
    if (!activeKey) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible') {
        let changed = false;
        for (const id of pollIds.current.slice(0, 3)) {
          try {
            const res = await api.post<{ state: string; isNewCode?: boolean; code?: string | null } & RefundInfo>(
              '/api/numbers/status',
              { activationId: id }
            );
            if (res.isNewCode && res.code) {
              changed = true;
              haptic('success');
              showToast(`${L(lang, { fa: 'کد تأیید رسید', en: 'Code received' })}: ${res.code}`, 'success');
            } else if (res.state && res.state !== 'WAIT_CODE' && res.state !== 'WAIT_RESEND') {
              changed = true;
              const refund = refundText(res);
              if (refund) {
                showToast(
                  `${L(lang, { fa: 'زمان شماره تمام شد و مبلغ برگشت داده شد', en: 'Number expired — refunded' })} ${refund}`,
                  'info'
                );
              }
            }
          } catch {
            /* transient: retry on next tick */
          }
        }
        if (changed) await refreshBootstrap();
      }
      if (!stopped) timer = setTimeout(tick, 6000);
    };
    timer = setTimeout(tick, 6000);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [activeKey, refreshBootstrap]);

  const matchesFilter = (status: string) => {
    if (filter === 'all') return true;
    const st = status.toUpperCase();
    if (filter === 'active') return ['WAIT_CODE', 'WAIT_RESEND', 'PENDING', 'PAID', 'IN PROGRESS', 'PROCESSING'].includes(st);
    if (filter === 'done') return ['OK', 'COMPLETE', 'COMPLETED', 'DELIVERED'].includes(st);
    return st.includes('CANCEL') || st.includes('PARTIAL') || st.includes('FAIL');
  };

  const checkSmm = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string } & RefundInfo>('/api/smm/status', { providerOrderId });
      await refreshBootstrap();
      const refund = refundText(res);
      showToast(`${statusText(lang, res.status)}${refund ? ` · ${refund}` : ''}`);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const manageSmm = async (providerOrderId: string, action: 'refill' | 'cancel') => {
    if (
      action === 'cancel' &&
      !window.confirm(
        L(lang, {
          fa: 'درخواست لغو این سفارش ارسال شود؟ بخش انجام‌نشده بازپرداخت می‌شود.',
          en: 'Request cancellation? Any undelivered part will be refunded.',
        })
      )
    ) {
      return;
    }
    haptic('medium');
    setBusyId(providerOrderId);
    try {
      await api.post('/api/smm/manage', { providerOrderId, action });
      await refreshBootstrap();
      showToast(
        action === 'refill'
          ? L(lang, { fa: 'درخواست جبران ریزش ثبت شد', en: 'Refill requested' })
          : L(lang, { fa: 'درخواست لغو ثبت شد', en: 'Cancellation requested' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const checkDigital = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string } & RefundInfo>('/api/digital/status', { providerOrderId });
      await refreshBootstrap();
      const refund = refundText(res);
      showToast(`${statusText(lang, res.status)}${refund ? ` · ${refund}` : ''}`);
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const refreshAll = async () => {
    haptic('light');
    setRefreshing(true);
    try {
      await refreshBootstrap();
    } finally {
      setRefreshing(false);
    }
  };

  const filteredVn = vnOrders.filter((o) => matchesFilter(o.status));
  const filteredSmm = smmOrders.filter((o) => matchesFilter(o.status));
  const filteredDigital = digitalOrders.filter((o) => matchesFilter(o.status));
  const showVn = kind === 'all' || kind === 'vn';
  const showSmm = kind === 'all' || kind === 'smm';
  const showDigital = kind === 'all' || kind === 'digital';
  const visibleCount = (showVn ? filteredVn.length : 0) + (showSmm ? filteredSmm.length : 0) + (showDigital ? filteredDigital.length : 0);
  const totalCount = vnOrders.length + smmOrders.length + digitalOrders.length;

  const kinds: Array<{ id: Kind; label: string; count: number }> = [
    { id: 'all', label: L(lang, { fa: 'همه', en: 'All' }), count: filteredVn.length + filteredSmm.length + filteredDigital.length },
    { id: 'vn', label: tr(lang, 'vn_title'), count: filteredVn.length },
    { id: 'smm', label: tr(lang, 'social_title'), count: filteredSmm.length },
    { id: 'digital', label: tr(lang, 'digital_title'), count: filteredDigital.length },
  ];
  const statuses: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: L(lang, { fa: 'همه وضعیت‌ها', en: 'Any status' }) },
    { id: 'active', label: L(lang, { fa: 'در جریان', en: 'Active' }) },
    { id: 'done', label: L(lang, { fa: 'تکمیل‌شده', en: 'Completed' }) },
    { id: 'cancelled', label: L(lang, { fa: 'لغو/ناموفق', en: 'Cancelled / failed' }) },
  ];

  const sectionHead = (icon: ComponentChildren, title: string, count: number) => (
    <h2 class="cx-section-title">
      <span class="cx-section-icon" aria-hidden="true">{icon}</span>
      <span>{title}</span>
      <span class="cx-count num">{count}</span>
    </h2>
  );

  const loadingLabel = L(lang, { fa: 'در حال بارگذاری سفارش‌ها…', en: 'Loading orders…' });

  return (
    <div class="cx-page page-orders">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_orders')}</h1>
          <p>
            {L(lang, {
              fa: 'همه سفارش‌هایت یک‌جا؛ کد پیامک‌ها به‌صورت زنده می‌رسند.',
              en: 'All your orders in one place — SMS codes arrive live.',
            })}
          </p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" disabled={refreshing || !bootstrap} onClick={refreshAll}>
          <span class={refreshing ? 'cx-spin' : ''}>
            <RefreshIcon size={14} />
          </span>
          <span>{tr(lang, 'refresh')}</span>
        </button>
      </div>

      <div class="cx-tabs" role="tablist" aria-label={tr(lang, 'nav_orders')}>
        {kinds.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            class={`cx-tab ${kind === k.id ? 'is-active' : ''}`}
            onClick={() => {
              if (kind !== k.id) haptic('selection');
              setKind(k.id);
            }}
          >
            <span>{k.label}</span>
            <span class="cx-count num">{k.count}</span>
          </button>
        ))}
      </div>

      <div class="chip-strip cx-status-chips" role="group" aria-label={L(lang, { fa: 'فیلتر وضعیت', en: 'Status filter' })}>
        {statuses.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            class={`chip-btn ${filter === f.id ? 'active' : ''}`}
            onClick={() => {
              if (filter !== f.id) haptic('selection');
              setFilter(f.id);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!bootstrap ? (
        <section class="card">
          <SkeletonRows label={loadingLabel} />
        </section>
      ) : visibleCount === 0 ? (
        <section class="card empty-state cx-empty">
          <EmptyArt kind={totalCount === 0 ? 'orders' : 'search'} />
          <h2>
            {totalCount === 0
              ? L(lang, { fa: 'هنوز سفارشی نداری', en: 'No orders yet' })
              : L(lang, { fa: 'سفارشی با این فیلتر نیست', en: 'Nothing matches this filter' })}
          </h2>
          <p>
            {totalCount === 0
              ? L(lang, { fa: 'اولین شماره مجازی یا سفارش شبکه اجتماعی‌ات را ثبت کن؛ وضعیتش را اینجا دنبال کن.', en: 'Get your first virtual number or social boost — you’ll track it right here.' })
              : L(lang, { fa: 'فیلتر دیگری را امتحان کن.', en: 'Try another filter.' })}
          </p>
          <div class="cx-actions is-center">
            {totalCount === 0 ? (
              <>
                <button type="button" class="btn btn-navy" onClick={() => navigate('/panel/numbers')}>
                  {L(lang, { fa: 'خرید شماره مجازی', en: 'Get a number' })}
                </button>
                <button type="button" class="btn btn-soft" onClick={() => navigate('/panel/social')}>
                  {tr(lang, 'social_title')}
                </button>
              </>
            ) : (
              <button
                type="button"
                class="btn btn-soft"
                onClick={() => {
                  setFilter('all');
                  setKind('all');
                }}
              >
                {L(lang, { fa: 'نمایش همه سفارش‌ها', en: 'Show all orders' })}
              </button>
            )}
          </div>
        </section>
      ) : (
        <div class="cx-stack">
          {showVn && filteredVn.length > 0 && (
            <section class="card cx-section">
              {sectionHead(<PhoneIcon size={16} />, tr(lang, 'vn_title'), filteredVn.length)}
              <div class="cx-stack is-tight">
                {filteredVn.map((o) =>
                  isVnLive(o) ? (
                    <VnActiveCard key={o.activationId} order={o} />
                  ) : (
                    <div key={o.activationId} class="cx-order">
                      <ProductLogo name={o.serviceName} size={40} />
                      <div class="cx-order-main">
                        <div class="cx-order-title">
                          <bdi class="num" dir="ltr">{vnPhone(o)}</bdi>
                          <StatusBadge lang={lang} status={o.status} />
                        </div>
                        <div class="cx-order-sub">
                          {o.countryFlag && <span aria-hidden="true">{o.countryFlag} </span>}
                          {o.serviceName} · {o.countryName}
                          {o.createdAt ? <> · <span class="num">{formatWhen(o.createdAt, lang)}</span></> : null}
                        </div>
                        {o.smsCode && (
                          <div class="cx-code-chip">
                            <bdi class="num" dir="ltr">{o.smsCode}</bdi>
                            <CopyButton text={o.smsCode} variant="ghost" label={L(lang, { fa: 'کپی کد', en: 'Copy code' })} />
                          </div>
                        )}
                      </div>
                      <div class="cx-order-side">
                        <span class="cx-amount num">{money(o.paymentMethod, o.pointsSpent, o.retailCents)}</span>
                        {o.refunded && (
                          <span class="badge badge-neutral">{L(lang, { fa: 'بازپرداخت شد', en: 'Refunded' })}</span>
                        )}
                        <VnReuseButton order={o} />
                      </div>
                    </div>
                  )
                )}
              </div>
            </section>
          )}

          {showSmm && filteredSmm.length > 0 && (
            <section class="card cx-section">
              {sectionHead(<MegaphoneIcon size={16} />, tr(lang, 'social_title'), filteredSmm.length)}
              <div class="cx-stack is-tight">
                {filteredSmm.map((s) => (
                  <div key={s.providerOrderId} class="cx-order">
                    <ProductLogo name={pickI18n(lang, s.title, pickFaEn(lang, s.serviceNameFa, s.serviceNameEn))} brand={guessBrand(s.serviceNameEn, s.categoryEn)} size={40} />
                    <div class="cx-order-main">
                      <div class="cx-order-title">
                        <span>{pickI18n(lang, s.title, pickFaEn(lang, s.serviceNameFa, s.serviceNameEn))}</span>
                        <StatusBadge lang={lang} status={s.status} />
                      </div>
                      <div class="cx-order-sub">
                        <bdi class="num" dir="ltr">#{s.providerOrderId}</bdi> · <span class="num">×{s.quantity.toLocaleString('en-US')}</span>
                        {s.createdAt ? <> · <span class="num">{formatWhen(s.createdAt, lang)}</span></> : null}
                      </div>
                      <bdi class="cx-link" dir="ltr">{s.link}</bdi>
                      {(s.startCount || s.remains) && (
                        <div class="cx-order-sub">
                          {s.startCount ? <>{L(lang, { fa: 'شروع', en: 'Start' })}: <span class="num">{s.startCount}</span></> : null}
                          {s.startCount && s.remains ? ' · ' : null}
                          {s.remains ? <>{L(lang, { fa: 'باقی‌مانده', en: 'Remaining' })}: <span class="num">{s.remains}</span></> : null}
                        </div>
                      )}
                    </div>
                    <div class="cx-order-side">
                      <span class="cx-amount num">{money(s.paymentMethod, s.pointsSpent, s.retailCents)}</span>
                      <div class="cx-actions">
                        <button
                          type="button"
                          class="btn btn-soft btn-sm"
                          disabled={busyId === s.providerOrderId}
                          onClick={() => checkSmm(s.providerOrderId)}
                        >
                          <RefreshIcon size={13} />
                          <span>{L(lang, { fa: 'بررسی وضعیت', en: 'Check status' })}</span>
                        </button>
                        {s.refillAllowed && (
                          <button type="button" class="btn btn-emerald btn-sm" disabled={busyId === s.providerOrderId} onClick={() => manageSmm(s.providerOrderId, 'refill')}>
                            {L(lang, { fa: 'جبران ریزش', en: 'Refill' })}
                          </button>
                        )}
                        {s.cancelAllowed && (
                          <button type="button" class="btn btn-danger btn-sm" disabled={busyId === s.providerOrderId} onClick={() => manageSmm(s.providerOrderId, 'cancel')}>
                            {L(lang, { fa: 'لغو سفارش', en: 'Cancel order' })}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {showDigital && filteredDigital.length > 0 && (
            <section class="card cx-section">
              {sectionHead(<MonitorIcon size={16} />, tr(lang, 'digital_title'), filteredDigital.length)}
              <div class="cx-stack is-tight">
                {filteredDigital.map((d) => (
                  <div key={d.providerOrderId} class="cx-order is-block">
                    <div class="cx-order-row">
                      <ProductLogo name={pickI18n(lang, d.title, d.productName)} src={d.productImage} size={40} />
                      <div class="cx-order-main">
                        <div class="cx-order-title">
                          <span>{pickI18n(lang, d.title, d.productName)}</span>
                          <StatusBadge lang={lang} status={d.status} />
                        </div>
                        <div class="cx-order-sub">
                          <bdi class="num" dir="ltr">#{d.providerOrderId.slice(0, 10)}</bdi> · <span class="num">×{d.quantity}</span> ·{' '}
                          <span class="num">{money(d.paymentMethod, d.pointsSpent, d.retailCents)}</span>
                          {d.createdAt ? <> · <span class="num">{formatWhen(d.createdAt, lang)}</span></> : null}
                        </div>
                      </div>
                      {d.status !== 'delivered' && (
                        <button type="button" class="btn btn-soft btn-sm" disabled={busyId === d.providerOrderId} onClick={() => checkDigital(d.providerOrderId)}>
                          <RefreshIcon size={13} />
                          <span>{L(lang, { fa: 'بررسی تحویل', en: 'Check delivery' })}</span>
                        </button>
                      )}
                    </div>
                    {d.deliveredKeys.length > 0 && (
                      <div class="cx-vault">
                        <div class="cx-vault-label">
                          {L(lang, { fa: 'اطلاعات حساب', en: 'Your credentials' })}
                        </div>
                        {d.deliveredKeys.map((k, idx) => (
                          <div key={idx} class="cx-vault-row">
                            <bdi class="cx-vault-key mono" dir="ltr">{k}</bdi>
                            <CopyButton text={k} label={L(lang, { fa: 'کپی اطلاعات', en: 'Copy' })} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
