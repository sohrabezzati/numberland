import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, formatMoneyCents } from '../../i18n';
import { CopyIcon, RefreshIcon } from '../../components/Icons';

export function OrdersPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'cancelled'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const vnOrders = bootstrap?.orders || [];
  const smmOrders = bootstrap?.smmOrders || [];
  const digitalOrders = bootstrap?.digitalOrders || [];

  const activeVnIds = vnOrders
    .filter((o) => o.status === 'WAIT_CODE' || o.status === 'WAIT_RESEND')
    .map((o) => o.activationId);

  useEffect(() => {
    if (activeVnIds.length === 0) return;
    const iv = setInterval(async () => {
      for (const id of activeVnIds.slice(0, 3)) {
        await api.post('/api/numbers/status', { activationId: id }).catch(() => {});
      }
      await refreshBootstrap();
    }, 5500);
    return () => clearInterval(iv);
  }, [activeVnIds.join(','), refreshBootstrap]);

  const matchesFilter = (status: string) => {
    if (filter === 'all') return true;
    const st = status.toUpperCase();
    if (filter === 'active') return ['WAIT_CODE', 'WAIT_RESEND', 'PENDING', 'PAID', 'IN PROGRESS', 'PROCESSING'].includes(st);
    if (filter === 'done') return ['OK', 'COMPLETE', 'COMPLETED', 'DELIVERED'].includes(st);
    return st.includes('CANCEL') || st.includes('PARTIAL') || st.includes('FAIL');
  };

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(label);
    } catch {}
  };

  const checkVn = async (activationId: string) => {
    setBusyId(activationId);
    try {
      const res = await api.post<{ state: string; code?: string | null }>('/api/numbers/status', { activationId });
      await refreshBootstrap();
      showToast(res.code ? `OTP: ${res.code}` : `Status: ${res.state}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check failed');
    } finally {
      setBusyId(null);
    }
  };

  const vnAction = async (activationId: string, status: 3 | 6 | 8) => {
    setBusyId(activationId);
    try {
      await api.post('/api/numbers/action', { activationId, status });
      await refreshBootstrap();
      showToast(
        status === 8
          ? isFa
            ? 'سفارش لغو و بازپرداخت شد'
            : 'Cancelled & refunded'
          : status === 6
            ? isFa
              ? 'سفارش تکمیل شد'
              : 'Marked complete'
            : isFa
              ? 'درخواست پیامک بعدی ارسال شد'
              : 'Requested next SMS'
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const checkSmm = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string }>('/api/smm/status', { providerOrderId });
      await refreshBootstrap();
      showToast(`${isFa ? 'وضعیت' : 'Status'}: ${res.status}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check failed');
    } finally {
      setBusyId(null);
    }
  };

  const manageSmm = async (providerOrderId: string, action: 'refill' | 'cancel') => {
    setBusyId(providerOrderId);
    try {
      await api.post('/api/smm/manage', { providerOrderId, action });
      await refreshBootstrap();
      showToast(action === 'refill' ? (isFa ? 'درخواست جبران ثبت شد' : 'Refill requested') : isFa ? 'درخواست لغو ثبت شد' : 'Cancel requested');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  const checkDigital = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string }>('/api/digital/status', { providerOrderId });
      await refreshBootstrap();
      showToast(`${isFa ? 'وضعیت' : 'Status'}: ${res.status}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Check failed');
    } finally {
      setBusyId(null);
    }
  };

  const filteredVn = vnOrders.filter((o) => matchesFilter(o.status));
  const filteredSmm = smmOrders.filter((o) => matchesFilter(o.status));
  const filteredDigital = digitalOrders.filter((o) => matchesFilter(o.status));

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_orders')}</h1>
          <p>{isFa ? 'پیگیری زنده کدهای OTP شماره مجازی و سفارش‌های شبکه‌های اجتماعی' : 'Track Virtual Number OTP codes and Social Media orders in real time'}</p>
        </div>

        <div class="seg-bar" style={{ marginBottom: 0 }}>
          {[
            { id: 'all', label: isFa ? 'همه' : 'All' },
            { id: 'active', label: isFa ? 'فعال' : 'Active' },
            { id: 'done', label: isFa ? 'تکمیل‌شده' : 'Completed' },
            { id: 'cancelled', label: isFa ? 'لغوشده' : 'Cancelled' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              class={`seg-btn ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id as typeof filter)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filteredVn.length === 0 && filteredSmm.length === 0 && filteredDigital.length === 0 ? (
        <div class="card empty-box">{tr(lang, 'no_orders_yet')}</div>
      ) : (
        <div class="list-stack" style={{ gap: '14px' }}>
          {filteredDigital.length > 0 && (
            <section class="card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
                {tr(lang, 'digital_title')} ({filteredDigital.length})
              </h2>
              <div class="list-stack">
                {filteredDigital.map((d) => (
                  <div key={d.providerOrderId} class="item-row" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong>{d.productName}</strong>
                          <span class={`badge ${d.status === 'delivered' ? 'badge-live' : d.status === 'failed' ? 'badge-danger' : 'badge-sky'}`}>
                            {d.status}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '3px' }} dir="ltr">
                          #{d.providerOrderId.slice(0, 10)} · ×{d.quantity} ·{' '}
                          {d.paymentMethod === 'points'
                            ? `${d.pointsSpent} ${tr(lang, 'pts')}`
                            : formatMoneyCents(d.retailCents, currency, afnPerUsd, lang)}
                        </div>
                      </div>
                      {d.status !== 'delivered' && (
                        <button type="button" class="btn btn-soft btn-sm" disabled={busyId === d.providerOrderId} onClick={() => checkDigital(d.providerOrderId)}>
                          <RefreshIcon size={13} />
                          <span>{isFa ? 'بررسی تحویل' : 'Check Delivery'}</span>
                        </button>
                      )}
                    </div>
                    {d.deliveredKeys.length > 0 && (
                      <div class="list-stack" style={{ gap: '6px' }}>
                        {d.deliveredKeys.map((k, idx) => (
                          <div key={idx} class="key-vault" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span dir="ltr">{k}</span>
                            <button type="button" class="btn btn-soft btn-sm" aria-label="Copy credential" onClick={() => copyText(k, isFa ? 'کپی شد' : 'Copied')}>
                              <CopyIcon size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
          {filteredVn.length > 0 && (
            <section class="card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
                {tr(lang, 'vn_title')} ({filteredVn.length})
              </h2>
              <div class="list-stack">
                {filteredVn.map((o) => {
                  const phone = `+${o.phoneNumber.replace(/^\+/, '')}`;
                  const isActive = o.status === 'WAIT_CODE' || o.status === 'WAIT_RESEND' || o.status === 'OK';
                  return (
                    <div key={o.activationId} class="item-row">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '15px' }} dir="ltr">{phone}</strong>
                          <button type="button" class="btn btn-soft btn-sm" onClick={() => copyText(phone, isFa ? 'شماره کپی شد' : 'Number copied')}>
                            <CopyIcon size={12} />
                          </button>
                          <span class={`badge ${o.status === 'OK' || o.status === 'COMPLETE' ? 'badge-live' : o.status === 'CANCEL' ? 'badge-danger' : 'badge-sky'}`}>
                            {o.status}
                          </span>
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '4px' }}>
                          {o.serviceName} · {o.countryName} ·{' '}
                          {o.paymentMethod === 'points'
                            ? `${o.pointsSpent} ${tr(lang, 'pts')}`
                            : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}
                        </div>
                        {o.smsCode && (
                          <div style={{ marginTop: '8px', display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 12px', borderRadius: '8px', background: 'var(--emerald-soft)', color: 'var(--emerald)', fontWeight: 900 }}>
                            <span>OTP: <span dir="ltr">{o.smsCode}</span></span>
                            <button type="button" class="btn btn-soft btn-sm" onClick={() => copyText(o.smsCode!, isFa ? 'کد OTP کپی شد' : 'OTP copied')}>
                              <CopyIcon size={12} />
                            </button>
                          </div>
                        )}
                      </div>

                      {isActive && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          <button type="button" class="btn btn-soft btn-sm" disabled={busyId === o.activationId} onClick={() => checkVn(o.activationId)}>
                            <RefreshIcon size={13} />
                            <span>{tr(lang, 'refresh')}</span>
                          </button>
                          {o.smsCode && (
                            <>
                              <button type="button" class="btn btn-soft btn-sm" disabled={busyId === o.activationId} onClick={() => vnAction(o.activationId, 3)}>
                                {isFa ? 'پیامک بعدی' : 'Next SMS'}
                              </button>
                              <button type="button" class="btn btn-emerald btn-sm" disabled={busyId === o.activationId} onClick={() => vnAction(o.activationId, 6)}>
                                {isFa ? 'تکمیل' : 'Complete'}
                              </button>
                            </>
                          )}
                          {!o.smsCode && (
                            <button type="button" class="btn btn-danger btn-sm" disabled={busyId === o.activationId} onClick={() => vnAction(o.activationId, 8)}>
                              {isFa ? 'لغو و بازگشت وجه' : 'Cancel & Refund'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {filteredSmm.length > 0 && (
            <section class="card">
              <h2 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
                {tr(lang, 'social_title')} ({filteredSmm.length})
              </h2>
              <div class="list-stack">
                {filteredSmm.map((s) => (
                  <div key={s.providerOrderId} class="item-row">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <strong dir="ltr">#{s.providerOrderId}</strong>
                        <span class="badge badge-sky">{s.status}</span>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '13.5px', marginTop: '3px' }}>
                        {isFa ? s.serviceNameFa : s.serviceNameEn}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '2px', wordBreak: 'break-all' }} dir="ltr">
                        {s.link} · ×{s.quantity.toLocaleString()}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                      <strong style={{ fontSize: '13px' }}>
                        {s.paymentMethod === 'points'
                          ? `${s.pointsSpent} ${tr(lang, 'pts')}`
                          : formatMoneyCents(s.retailCents, currency, afnPerUsd, lang)}
                      </strong>
                      <button type="button" class="btn btn-soft btn-sm" disabled={busyId === s.providerOrderId} onClick={() => checkSmm(s.providerOrderId)}>
                        <RefreshIcon size={13} />
                      </button>
                      {s.refillAllowed && (
                        <button type="button" class="btn btn-emerald btn-sm" disabled={busyId === s.providerOrderId} onClick={() => manageSmm(s.providerOrderId, 'refill')}>
                          {isFa ? 'جبران' : 'Refill'}
                        </button>
                      )}
                      {s.cancelAllowed && (
                        <button type="button" class="btn btn-danger btn-sm" disabled={busyId === s.providerOrderId} onClick={() => manageSmm(s.providerOrderId, 'cancel')}>
                          {isFa ? 'لغو' : 'Cancel'}
                        </button>
                      )}
                    </div>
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

