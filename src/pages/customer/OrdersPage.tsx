import { useState, useEffect, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyCents } from '../../i18n';
import { haptic } from '../../telegram';
import { CopyIcon, RefreshIcon } from '../../components/Icons';

type RefundInfo = { refundedCents?: number; refundedPoints?: number };

export function OrdersPage() {
  const { bootstrap, lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';
  const [filter, setFilter] = useState<'all' | 'active' | 'done' | 'cancelled'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const vnOrders = bootstrap?.orders || [];
  const smmOrders = bootstrap?.smmOrders || [];
  const digitalOrders = bootstrap?.digitalOrders || [];

  const activeVnIds = vnOrders
    .filter((o) => o.status === 'WAIT_CODE' || o.status === 'WAIT_RESEND')
    .map((o) => o.activationId);
  const activeKey = activeVnIds.join(',');
  const pollIds = useRef<string[]>(activeVnIds);
  pollIds.current = activeVnIds;

  const refundText = (r: RefundInfo) =>
    r.refundedPoints
      ? `+${r.refundedPoints.toLocaleString('en-US')} ${tr(lang, 'pts')}`
      : r.refundedCents
        ? `+${formatMoneyCents(r.refundedCents, currency, afnPerUsd, lang)}`
        : '';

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
              showToast(`OTP: ${res.code}`, 'success');
            } else if (res.state && res.state !== 'WAIT_CODE' && res.state !== 'WAIT_RESEND') {
              changed = true;
              const refund = refundText(res);
              if (refund) {
                showToast(
                  `${L(lang, { fa: 'شماره منقضی شد و بازپرداخت انجام شد', en: 'Number expired and was refunded', ar: 'انتهت صلاحية الرقم وتم الاسترداد', ru: 'Номер истёк, средства возвращены', tr: 'Numaranın süresi doldu ve iade edildi' })} ${refund}`,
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

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      haptic('light');
      showToast(label, 'success');
    } catch {}
  };

  const statusLabel = L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' });

  const checkVn = async (activationId: string) => {
    setBusyId(activationId);
    try {
      const res = await api.post<{ state: string; code?: string | null } & RefundInfo>('/api/numbers/status', { activationId });
      await refreshBootstrap();
      const refund = refundText(res);
      showToast(res.code ? `OTP: ${res.code}` : `${statusLabel}: ${res.state}${refund ? ` · ${refund}` : ''}`, res.code ? 'success' : 'info');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const vnAction = async (activationId: string, status: 3 | 6 | 8) => {
    if (
      status === 8 &&
      !window.confirm(
        L(lang, {
          fa: 'این شماره لغو و مبلغ آن بازگردانده شود؟',
          en: 'Cancel this number and refund it?',
          ar: 'إلغاء هذا الرقم واسترداد المبلغ؟',
          ru: 'Отменить номер и вернуть средства?',
          tr: 'Bu numara iptal edilip iade edilsin mi?',
        })
      )
    ) {
      return;
    }
    setBusyId(activationId);
    try {
      const res = await api.post<RefundInfo>('/api/numbers/action', { activationId, status });
      await refreshBootstrap();
      const refund = refundText(res || {});
      showToast(
        status === 8
          ? `${L(lang, { fa: 'سفارش لغو شد', en: 'Cancelled', ar: 'تم الإلغاء', ru: 'Отменено', tr: 'İptal edildi' })}${refund ? ` · ${refund}` : ''}`
          : status === 6
            ? L(lang, { fa: 'سفارش تکمیل شد', en: 'Marked complete', ar: 'تم الإكمال', ru: 'Отмечено как выполненное', tr: 'Tamamlandı olarak işaretlendi' })
            : L(lang, { fa: 'درخواست پیامک بعدی ارسال شد', en: 'Requested next SMS', ar: 'تم طلب رسالة SMS التالية', ru: 'Запрошено следующее SMS', tr: 'Sonraki SMS istendi' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusyId(null);
    }
  };

  const checkSmm = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string } & RefundInfo>('/api/smm/status', { providerOrderId });
      await refreshBootstrap();
      const refund = refundText(res);
      showToast(`${statusLabel}: ${res.status}${refund ? ` · ${refund}` : ''}`);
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
    setBusyId(providerOrderId);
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
      setBusyId(null);
    }
  };

  const checkDigital = async (providerOrderId: string) => {
    setBusyId(providerOrderId);
    try {
      const res = await api.post<{ status: string } & RefundInfo>('/api/digital/status', { providerOrderId });
      await refreshBootstrap();
      const refund = refundText(res);
      showToast(`${statusLabel}: ${res.status}${refund ? ` · ${refund}` : ''}`);
    } catch (err: unknown) {
      showError(err);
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
          <p>{L(lang, { fa: 'پیگیری زنده کدهای OTP شماره مجازی و سفارش‌های شبکه‌های اجتماعی', en: 'Track Virtual Number OTP codes and Social Media orders in real time', ar: 'تتبّع رموز OTP للأرقام الافتراضية وطلبات وسائل التواصل الاجتماعي مباشرةً', ru: 'Отслеживайте OTP-коды виртуальных номеров и заказы для соцсетей в реальном времени', tr: 'Sanal numara OTP kodlarını ve sosyal medya siparişlerini anlık takip edin' })}</p>
        </div>

        <div class="seg-bar" style={{ marginBottom: 0 }}>
          {[
            { id: 'all', label: L(lang, { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' }) },
            { id: 'active', label: L(lang, { fa: 'فعال', en: 'Active', ar: 'نشطة', ru: 'Активные', tr: 'Aktif' }) },
            { id: 'done', label: L(lang, { fa: 'تکمیل‌شده', en: 'Completed', ar: 'مكتملة', ru: 'Завершённые', tr: 'Tamamlanan' }) },
            { id: 'cancelled', label: L(lang, { fa: 'لغوشده', en: 'Cancelled', ar: 'ملغاة', ru: 'Отменённые', tr: 'İptal edilen' }) },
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
                          <span>{L(lang, { fa: 'بررسی تحویل', en: 'Check Delivery', ar: 'التحقق من التسليم', ru: 'Проверить доставку', tr: 'Teslimatı kontrol et' })}</span>
                        </button>
                      )}
                    </div>
                    {d.deliveredKeys.length > 0 && (
                      <div class="list-stack" style={{ gap: '6px' }}>
                        {d.deliveredKeys.map((k, idx) => (
                          <div key={idx} class="key-vault" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span dir="ltr">{k}</span>
                            <button type="button" class="btn btn-soft btn-sm" aria-label={L(lang, { fa: 'کپی اطلاعات', en: 'Copy credential', ar: 'نسخ بيانات الدخول', ru: 'Копировать данные', tr: 'Bilgiyi kopyala' })} onClick={() => copyText(k, L(lang, { fa: 'کپی شد', en: 'Copied', ar: 'تم النسخ', ru: 'Скопировано', tr: 'Kopyalandı' }))}>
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
                          <button type="button" class="btn btn-soft btn-sm" onClick={() => copyText(phone, L(lang, { fa: 'شماره کپی شد', en: 'Number copied', ar: 'تم نسخ الرقم', ru: 'Номер скопирован', tr: 'Numara kopyalandı' }))}>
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
                            <button type="button" class="btn btn-soft btn-sm" onClick={() => copyText(o.smsCode!, L(lang, { fa: 'کد OTP کپی شد', en: 'OTP copied', ar: 'تم نسخ رمز OTP', ru: 'OTP-код скопирован', tr: 'OTP kopyalandı' }))}>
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
                                {L(lang, { fa: 'پیامک بعدی', en: 'Next SMS', ar: 'SMS التالية', ru: 'Следующее SMS', tr: 'Sonraki SMS' })}
                              </button>
                              <button type="button" class="btn btn-emerald btn-sm" disabled={busyId === o.activationId} onClick={() => vnAction(o.activationId, 6)}>
                                {L(lang, { fa: 'تکمیل', en: 'Complete', ar: 'إنهاء', ru: 'Завершить', tr: 'Tamamla' })}
                              </button>
                            </>
                          )}
                          {!o.smsCode && (
                            <button type="button" class="btn btn-danger btn-sm" disabled={busyId === o.activationId} onClick={() => vnAction(o.activationId, 8)}>
                              {L(lang, { fa: 'لغو و بازگشت وجه', en: 'Cancel & Refund', ar: 'إلغاء واسترداد', ru: 'Отменить и вернуть средства', tr: 'İptal et ve iade al' })}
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
                          {L(lang, { fa: 'جبران', en: 'Refill', ar: 'تعويض', ru: 'Восстановить', tr: 'Telafi' })}
                        </button>
                      )}
                      {s.cancelAllowed && (
                        <button type="button" class="btn btn-danger btn-sm" disabled={busyId === s.providerOrderId} onClick={() => manageSmm(s.providerOrderId, 'cancel')}>
                          {L(lang, { fa: 'لغو', en: 'Cancel', ar: 'إلغاء', ru: 'Отменить', tr: 'İptal' })}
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

