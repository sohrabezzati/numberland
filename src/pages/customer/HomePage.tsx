import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY, type PlatformServiceDef } from '../../data/servicesRegistry';
import { api } from '../../api/client';
import { tr, L, formatMoneyCents } from '../../i18n';
import {
  ServiceCategoryIcon,
  GiftIcon,
  CopyIcon,
  PlusIcon,
  CloseIcon,
  ArrowUpRightIcon,
  CheckIcon,
} from '../../components/Icons';

export function HomePage() {
  const { user, bootstrap, lang, currency, afnPerUsd, navigate, showToast, showError, refreshBootstrap } = useStore();
  const isFa = lang === 'fa';

  const [dismissedPromoId, setDismissedPromoId] = useState<number | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [soonSvc, setSoonSvc] = useState<PlatformServiceDef | null>(null);

  const promo = bootstrap?.featuredPromo && bootstrap.featuredPromo.id !== dismissedPromoId ? bootstrap.featuredPromo : null;
  const pts = bootstrap?.wallet?.pointsBalance ?? 0;

  const recentOrders = [
    ...(bootstrap?.orders || []).slice(0, 4).map((o) => ({
      id: `vn-${o.id}`,
      title: `${o.serviceName} · ${o.countryName}`,
      sub: `+${o.phoneNumber.replace(/^\+/, '')}`,
      status: o.status,
      amount: o.paymentMethod === 'points' ? `${o.pointsSpent} ${tr(lang, 'pts')}` : formatMoneyCents(o.retailCents, currency, afnPerUsd, lang),
      createdAt: o.createdAt,
    })),
    ...(bootstrap?.smmOrders || []).slice(0, 4).map((s) => ({
      id: `smm-${s.providerOrderId}`,
      title: isFa ? s.serviceNameFa : s.serviceNameEn,
      sub: `#${s.providerOrderId} · ×${s.quantity}`,
      status: s.status,
      amount: s.paymentMethod === 'points' ? `${s.pointsSpent} ${tr(lang, 'pts')}` : formatMoneyCents(s.retailCents, currency, afnPerUsd, lang),
      createdAt: s.createdAt || 0,
    })),
    ...(bootstrap?.digitalOrders || []).slice(0, 4).map((d) => ({
      id: `dig-${d.providerOrderId}`,
      title: d.productName,
      sub: `#${d.providerOrderId.slice(0, 8)} · ×${d.quantity}`,
      status: d.status,
      amount: d.paymentMethod === 'points' ? `${d.pointsSpent} ${tr(lang, 'pts')}` : formatMoneyCents(d.retailCents, currency, afnPerUsd, lang),
      createdAt: d.createdAt || 0,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  const redeemFeatured = async () => {
    if (!promo) return;
    setRedeeming(true);
    try {
      await api.post('/api/promos/redeem', { code: promo.code });
      await refreshBootstrap();
      showToast(L(lang, { fa: `کد هدیه ${promo.code} با موفقیت اعمال شد!`, en: `Gift code ${promo.code} redeemed!`, ar: `تم استخدام رمز الهدية ${promo.code}!`, ru: `Подарочный код ${promo.code} активирован!`, tr: `${promo.code} hediye kodu kullanıldı!` }), 'success');
    } catch (err: unknown) {
      showError(err);
    } finally {
      setRedeeming(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(L(lang, { fa: 'کد کپی شد', en: 'Code copied', ar: 'تم نسخ الرمز', ru: 'Код скопирован', tr: 'Kod kopyalandı' }));
    } catch {}
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'greeting', { name: user?.name || '' })}</h1>
          <p>{tr(lang, 'home_sub')}</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button type="button" class="btn btn-navy" onClick={() => navigate('/panel/wallet')}>
            <PlusIcon size={15} />
            <span>{tr(lang, 'topup_balance')}</span>
          </button>
          <button type="button" class="btn btn-emerald" onClick={() => navigate('/panel/wallet')}>
            <GiftIcon size={15} />
            <span>{tr(lang, 'invite_earn', { pts: pts.toLocaleString() })}</span>
          </button>
        </div>
      </div>

      {promo && (
        <div class="promo-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span class="svc-icon-box accent-sky" style={{ width: '42px', height: '42px' }}>
              <GiftIcon size={20} />
            </span>
            <div>
              <div style={{ fontWeight: 900, fontSize: '14.5px' }}>
                {isFa ? promo.titleFa : promo.titleEn}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-2)', marginTop: '2px' }}>
                {promo.rewardType === 'wallet'
                  ? `+${formatMoneyCents(promo.rewardValue, currency, afnPerUsd, lang)}`
                  : `+${promo.rewardValue.toLocaleString()} ${tr(lang, 'pts')}`}{' '}
                · <strong dir="ltr">{promo.code}</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" class="btn btn-soft btn-sm" onClick={() => copyCode(promo.code)}>
              <CopyIcon size={13} />
              <span>{tr(lang, 'copy_code')}</span>
            </button>
            <button type="button" class="btn btn-primary btn-sm" disabled={redeeming} onClick={redeemFeatured}>
              {tr(lang, 'redeem_now')}
            </button>
            <button
              type="button"
              class="icon-btn"
              style={{ width: '40px', height: '40px' }}
              aria-label="Dismiss"
              onClick={() => setDismissedPromoId(promo.id)}
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>
      )}

      <div class="services-grid" style={{ marginBottom: soonSvc ? '14px' : '22px' }}>
        {SERVICE_REGISTRY.map((svc) => (
          <button
            key={svc.id}
            type="button"
            class={`service-card ${svc.soon ? 'is-soon' : ''}`}
            style={soonSvc?.id === svc.id ? { borderColor: 'var(--sky-500)', boxShadow: 'var(--shadow-sm)' } : undefined}
            onClick={() => {
              if (svc.soon) setSoonSvc((cur) => (cur?.id === svc.id ? null : svc));
              else navigate(svc.route);
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span class={`svc-icon-box accent-${svc.accent}`}>
                <ServiceCategoryIcon id={svc.id} size={22} />
              </span>
              <span class={`badge ${svc.soon ? 'badge-soon' : 'badge-live'}`}>
                {svc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}
              </span>
            </div>

            <div>
              <div style={{ fontSize: '16px', fontWeight: 900, marginBottom: '4px' }}>{svc.title(lang)}</div>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', lineHeight: 1.65 }}>{svc.shortDesc(lang)}</div>
            </div>

            <div
              style={{
                marginTop: 'auto',
                paddingTop: '10px',
                borderTop: '1px solid var(--hairline)',
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '12px',
                fontWeight: 700,
                color: svc.soon ? 'var(--ink-3)' : 'var(--sky-600)',
              }}
            >
              <span>{svc.metaTag(lang)}</span>
              {!svc.soon && <ArrowUpRightIcon size={14} />}
            </div>
          </button>
        ))}
      </div>

      {soonSvc && (
        <section
          class="card"
          style={{
            marginBottom: '22px',
            borderColor: 'var(--sky-200)',
            background: 'var(--sky-50)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span class={`svc-icon-box accent-${soonSvc.accent}`}>
                <ServiceCategoryIcon id={soonSvc.id} size={22} />
              </span>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '16px' }}>{soonSvc.title(lang)}</strong>
                  <span class="badge badge-soon">{tr(lang, 'soon')}</span>
                </div>
                <div style={{ fontSize: '13px', color: 'var(--ink-2)', marginTop: '4px' }}>
                  {soonSvc.soonNote?.(lang)}
                </div>
              </div>
            </div>
            <button type="button" class="icon-btn" aria-label="Close" onClick={() => setSoonSvc(null)}>
              <CloseIcon size={15} />
            </button>
          </div>
          <div class="chip-strip" style={{ marginBottom: 0 }}>
            {soonSvc.previewItems(lang).map((item) => (
              <span key={item} class="badge badge-muted" style={{ padding: '6px 11px', fontSize: '12px' }}>
                <CheckIcon size={12} />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      <section class="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>{tr(lang, 'recent_orders')}</h2>
          <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/panel/orders')}>
            {tr(lang, 'view_all')}
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <div class="empty-box">{tr(lang, 'no_orders_yet')}</div>
        ) : (
          <div class="list-stack">
            {recentOrders.map((o) => (
              <div key={o.id} class="item-row">
                <div>
                  <div style={{ fontWeight: 800, fontSize: '13.5px' }}>{o.title}</div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-3)', marginTop: '2px' }} dir="ltr">
                    {o.sub}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontWeight: 800, fontSize: '13px' }}>{o.amount}</span>
                  <span class="badge badge-sky">{o.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

