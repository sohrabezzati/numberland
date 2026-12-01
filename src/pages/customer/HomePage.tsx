import { useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { SERVICE_REGISTRY, type PlatformServiceDef } from '../../data/servicesRegistry';
import { api } from '../../api/client';
import { tr, L, formatMoneyCents, pickFaEn, pickI18n } from '../../i18n';
import { haptic } from '../../telegram';
import {
  ServiceCategoryIcon,
  GiftIcon,
  PlusIcon,
  CloseIcon,
  ArrowUpRightIcon,
  CheckIcon,
  PhoneIcon,
  MegaphoneIcon,
  MonitorIcon,
  WalletIcon,
  StarIcon,
} from '../../components/Icons';
import { CopyButton, SkeletonRows, StatusBadge, formatWhen } from './customerUi';
import { EmptyArt } from '../../components/brand/EmptyArt';

type RecentKind = 'vn' | 'smm' | 'dig';

export function HomePage() {
  const { user, bootstrap, lang, currency, afnPerUsd, navigate, showToast, showError, refreshBootstrap } = useStore();

  const [dismissedPromoId, setDismissedPromoId] = useState<number | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [soonSvc, setSoonSvc] = useState<PlatformServiceDef | null>(null);

  const promo = bootstrap?.featuredPromo && bootstrap.featuredPromo.id !== dismissedPromoId ? bootstrap.featuredPromo : null;
  const pts = bootstrap?.wallet?.pointsBalance ?? 0;
  const balanceCents = bootstrap?.wallet?.balanceCents ?? 0;
  const referral = bootstrap?.referral;
  const methods = bootstrap?.config?.methods;

  const amountOf = (method: string, points: number, cents: number) =>
    method === 'points' ? `${points} ${tr(lang, 'pts')}` : formatMoneyCents(cents, currency, afnPerUsd, lang);

  const recentOrders = [
    ...(bootstrap?.orders || []).slice(0, 4).map((o) => ({
      id: `vn-${o.id}`,
      kind: 'vn' as RecentKind,
      title: `${o.serviceName} · ${o.countryName}`,
      sub: `+${o.phoneNumber.replace(/^\+/, '')}`,
      status: o.status,
      amount: amountOf(o.paymentMethod, o.pointsSpent, o.retailCents),
      createdAt: o.createdAt,
    })),
    ...(bootstrap?.smmOrders || []).slice(0, 4).map((s) => ({
      id: `smm-${s.providerOrderId}`,
      kind: 'smm' as RecentKind,
      title: pickI18n(lang, s.title, pickFaEn(lang, s.serviceNameFa, s.serviceNameEn)),
      sub: `#${s.providerOrderId} · ×${s.quantity}`,
      status: s.status,
      amount: amountOf(s.paymentMethod, s.pointsSpent, s.retailCents),
      createdAt: s.createdAt || 0,
    })),
    ...(bootstrap?.digitalOrders || []).slice(0, 4).map((d) => ({
      id: `dig-${d.providerOrderId}`,
      kind: 'dig' as RecentKind,
      title: pickI18n(lang, d.title, d.productName),
      sub: `#${d.providerOrderId.slice(0, 8)} · ×${d.quantity}`,
      status: d.status,
      amount: amountOf(d.paymentMethod, d.pointsSpent, d.retailCents),
      createdAt: d.createdAt || 0,
    })),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  const redeemFeatured = async () => {
    if (!promo) return;
    haptic('medium');
    setRedeeming(true);
    try {
      await api.post('/api/promos/redeem', { code: promo.code });
      await refreshBootstrap();
      haptic('success');
      showToast(
        L(lang, {
          fa: `کد هدیه ${promo.code} اعمال شد!`,
          en: `Gift code ${promo.code} applied!`,
          ar: `تم تفعيل رمز الهدية ${promo.code}!`,
          ru: `Подарочный код ${promo.code} активирован!`,
          tr: `${promo.code} hediye kodu uygulandı!`,
        }),
        'success'
      );
    } catch (err: unknown) {
      haptic('error');
      showError(err);
    } finally {
      setRedeeming(false);
    }
  };

  const go = (path: string) => {
    haptic('light');
    navigate(path);
  };

  const methodNames = [
    methods?.hesabpay ? L(lang, { fa: 'حساب‌پی', en: 'HesabPay', ar: 'حساب باي', ru: 'HesabPay', tr: 'HesabPay' }) : '',
    methods?.binance || methods?.usdt_bep20 || methods?.usdc_bep20 ? L(lang, { fa: 'ارز دیجیتال', en: 'Crypto', ar: 'العملات الرقمية', ru: 'Криптовалюта', tr: 'Kripto' }) : '',
    methods?.stars ? L(lang, { fa: 'استارز تلگرام', en: 'Telegram Stars', ar: 'نجوم تيليجرام', ru: 'Telegram Stars', tr: 'Telegram Yıldızları' }) : '',
  ].filter(Boolean);

  const kindIcon = (k: RecentKind) =>
    k === 'vn' ? <PhoneIcon size={16} /> : k === 'smm' ? <MegaphoneIcon size={16} /> : <MonitorIcon size={16} />;

  return (
    <div class="cx-page page-home">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'greeting', { name: user?.name || '' })}</h1>
          <p>{L(lang, { fa: 'امروز چه کاری برایت انجام دهیم؟', en: 'What can we do for you today?', ar: 'بماذا نخدمك اليوم؟', ru: 'Чем можем помочь сегодня?', tr: 'Bugün senin için ne yapalım?' })}</p>
        </div>
      </div>

      {/* Balance hero + quick top-up */}
      <section class="cx-hero" aria-label={L(lang, { fa: 'موجودی کیف پول', en: 'Wallet balance', ar: 'رصيد المحفظة', ru: 'Баланс кошелька', tr: 'Cüzdan bakiyesi' })}>
        <div class="cx-hero-top">
          <div>
            <div class="cx-hero-label">
              <WalletIcon size={15} />
              <span>{L(lang, { fa: 'موجودی کیف پول', en: 'Wallet balance', ar: 'رصيد المحفظة', ru: 'Баланс кошелька', tr: 'Cüzdan bakiyesi' })}</span>
            </div>
            {bootstrap ? (
              <div class="cx-hero-amount num">{formatMoneyCents(balanceCents, currency, afnPerUsd, lang)}</div>
            ) : (
              <span class="skeleton cx-skel-amount" aria-hidden="true" />
            )}
          </div>
          <button type="button" class="cx-hero-points" onClick={() => go('/panel/wallet')}>
            <StarIcon size={14} />
            <span class="num">{pts.toLocaleString('en-US')}</span>
            <span>{tr(lang, 'pts')}</span>
          </button>
        </div>
        <div class="cx-hero-actions">
          <button type="button" class="btn cx-hero-primary" onClick={() => go('/panel/wallet')}>
            <PlusIcon size={16} />
            <span>{tr(lang, 'topup_balance')}</span>
          </button>
          <button type="button" class="btn cx-hero-ghost" onClick={() => go('/panel/numbers')}>
            <PhoneIcon size={16} />
            <span>{L(lang, { fa: 'شماره مجازی', en: 'Get a number', ar: 'رقم افتراضي', ru: 'Взять номер', tr: 'Numara al' })}</span>
          </button>
        </div>
        {methodNames.length > 0 && (
          <div class="cx-hero-hint">
            {L(lang, { fa: 'شارژ آنی با', en: 'Instant top-up via', ar: 'شحن فوري عبر', ru: 'Мгновенное пополнение:', tr: 'Anında yükleme:' })} {methodNames.join(' · ')}
          </div>
        )}
      </section>

      {promo && (
        <div class="promo-banner cx-promo">
          <div class="cx-promo-info">
            <span class="svc-icon-box accent-sky cx-promo-icon">
              <GiftIcon size={20} />
            </span>
            <div>
              <div class="cx-promo-title">{pickFaEn(lang, promo.titleFa, promo.titleEn)}</div>
              <div class="cx-promo-sub">
                <span class="num">
                  {promo.rewardType === 'wallet'
                    ? `+${formatMoneyCents(promo.rewardValue, currency, afnPerUsd, lang)}`
                    : `+${promo.rewardValue.toLocaleString('en-US')} ${tr(lang, 'pts')}`}
                </span>
                {' · '}
                <bdi class="cx-promo-code num" dir="ltr">{promo.code}</bdi>
              </div>
            </div>
          </div>

          <div class="cx-actions">
            <CopyButton text={promo.code} label={tr(lang, 'copy_code')} />
            <button type="button" class="btn btn-primary btn-sm" disabled={redeeming} onClick={redeemFeatured}>
              {redeeming ? L(lang, { fa: 'در حال اعمال…', en: 'Applying…', ar: 'جارٍ التفعيل…', ru: 'Активируем…', tr: 'Uygulanıyor…' }) : tr(lang, 'redeem_now')}
            </button>
            <button
              type="button"
              class="icon-btn"
              aria-label={L(lang, { fa: 'بستن', en: 'Dismiss', ar: 'إغلاق', ru: 'Скрыть', tr: 'Kapat' })}
              onClick={() => setDismissedPromoId(promo.id)}
            >
              <CloseIcon size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Service showcase */}
      <h2 class="cx-block-title">{L(lang, { fa: 'خدمات', en: 'Services', ar: 'الخدمات', ru: 'Сервисы', tr: 'Hizmetler' })}</h2>
      <div class="services-grid cx-services">
        {[...SERVICE_REGISTRY].sort((a, b) => Number(a.soon) - Number(b.soon)).map((svc) => (
          <button
            key={svc.id}
            type="button"
            aria-expanded={svc.soon ? soonSvc?.id === svc.id : undefined}
            class={`service-card ${svc.soon ? 'is-soon' : ''} ${soonSvc?.id === svc.id ? 'is-open' : ''}`}
            onClick={() => {
              haptic('selection');
              if (svc.soon) setSoonSvc((cur) => (cur?.id === svc.id ? null : svc));
              else navigate(svc.route);
            }}
          >
            <div class="cx-svc-top">
              <span class={`svc-icon-box accent-${svc.accent}`}>
                <ServiceCategoryIcon id={svc.id} size={22} />
              </span>
              <span class={`badge ${svc.soon ? 'badge-warning' : 'badge-success'}`}>
                {!svc.soon && <span class="status-dot success" aria-hidden="true" />}
                <span>{svc.soon ? tr(lang, 'soon') : tr(lang, 'live_now')}</span>
              </span>
            </div>

            <div>
              <div class="cx-svc-title">{svc.title(lang)}</div>
              <div class="cx-svc-desc">{svc.shortDesc(lang)}</div>
            </div>

            <div class={`cx-svc-foot ${svc.soon ? 'is-soon' : ''}`}>
              <span>{svc.metaTag(lang)}</span>
              {!svc.soon && (
                <span class="icon-dir" aria-hidden="true">
                  <ArrowUpRightIcon size={14} />
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {soonSvc && (
        <section class="card cx-soon" aria-live="polite">
          <div class="cx-soon-head">
            <div class="cx-soon-info">
              <span class={`svc-icon-box accent-${soonSvc.accent}`}>
                <ServiceCategoryIcon id={soonSvc.id} size={22} />
              </span>
              <div>
                <div class="cx-soon-title">
                  <strong>{soonSvc.title(lang)}</strong>
                  <span class="badge badge-warning">{tr(lang, 'soon')}</span>
                </div>
                <div class="cx-muted">{soonSvc.soonNote?.(lang)}</div>
              </div>
            </div>
            <button type="button" class="icon-btn" aria-label={L(lang, { fa: 'بستن', en: 'Close', ar: 'إغلاق', ru: 'Закрыть', tr: 'Kapat' })} onClick={() => setSoonSvc(null)}>
              <CloseIcon size={15} />
            </button>
          </div>
          <div class="chip-strip cx-soon-chips">
            {soonSvc.previewItems(lang).map((item) => (
              <span key={item} class="badge badge-neutral">
                <CheckIcon size={12} />
                <span>{item}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Referral / points callout */}
      <section class="card cx-referral">
        <span class="cx-referral-icon" aria-hidden="true">
          <GiftIcon size={22} />
        </span>
        <div class="cx-referral-body">
          <h2>{L(lang, { fa: 'دوستانت را دعوت کن، امتیاز بگیر', en: 'Invite friends, earn points', ar: 'ادعُ أصدقاءك واكسب النقاط', ru: 'Приглашайте друзей — получайте баллы', tr: 'Arkadaşlarını davet et, puan kazan' })}</h2>
          <p>
            {L(lang, {
              fa: `برای هر دوست ${referral?.rewardPoints ?? 50} امتیاز بگیر؛ با امتیازها می‌توانی بدون پرداخت خرید کنی.`,
              en: `Get ${referral?.rewardPoints ?? 50} pts for every friend — spend them on any order.`,
              ar: `احصل على ${referral?.rewardPoints ?? 50} نقطة عن كل صديق، واستخدمها في أي طلب.`,
              ru: `${referral?.rewardPoints ?? 50} баллов за каждого друга — оплачивайте ими любые заказы.`,
              tr: `Her arkadaşın için ${referral?.rewardPoints ?? 50} puan kazan; puanlarını her siparişte kullan.`,
            })}
          </p>
        </div>
        <button type="button" class="btn btn-soft" onClick={() => go('/panel/wallet')}>
          <span>{L(lang, { fa: 'دعوت دوستان', en: 'Invite friends', ar: 'ادعُ أصدقاءك', ru: 'Пригласить', tr: 'Davet et' })}</span>
        </button>
      </section>

      {/* Recent orders */}
      <section class="card cx-recent">
        <div class="cx-section-head">
          <h2 class="cx-section-title">{tr(lang, 'recent_orders')}</h2>
          {recentOrders.length > 0 && (
            <button type="button" class="btn btn-soft btn-sm" onClick={() => go('/panel/orders')}>
              {tr(lang, 'view_all')}
            </button>
          )}
        </div>

        {!bootstrap ? (
          <SkeletonRows count={3} label={L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…', ar: 'جارٍ التحميل…', ru: 'Загрузка…', tr: 'Yükleniyor…' })} />
        ) : recentOrders.length === 0 ? (
          <div class="empty-state compact cx-empty">
            <EmptyArt kind="orders" compact />
            <p>{L(lang, { fa: 'هنوز سفارشی نداری. اولین شماره مجازی‌ات را در چند ثانیه بگیر.', en: 'No orders yet. Get your first virtual number in seconds.', ar: 'لا توجد طلبات بعد. احصل على أول رقم افتراضي خلال ثوانٍ.', ru: 'Заказов пока нет. Получите первый виртуальный номер за секунды.', tr: 'Henüz sipariş yok. İlk sanal numaranı saniyeler içinde al.' })}</p>
            <button type="button" class="btn btn-navy btn-sm" onClick={() => go('/panel/numbers')}>
              {L(lang, { fa: 'شروع کن', en: 'Get started', ar: 'ابدأ الآن', ru: 'Начать', tr: 'Hemen başla' })}
            </button>
          </div>
        ) : (
          <ul class="cx-recent-list">
            {recentOrders.map((o) => (
              <li key={o.id}>
                <button type="button" class="cx-recent-row" onClick={() => go('/panel/orders')}>
                  <span class={`cx-kind is-${o.kind}`} aria-hidden="true">{kindIcon(o.kind)}</span>
                  <span class="cx-recent-main">
                    <span class="cx-recent-title">{o.title}</span>
                    <span class="cx-recent-sub">
                      <bdi class="num" dir="ltr">{o.sub}</bdi>
                      {o.createdAt ? <> · <span class="num">{formatWhen(o.createdAt, lang)}</span></> : null}
                    </span>
                  </span>
                  <span class="cx-recent-side">
                    <span class="cx-amount num">{o.amount}</span>
                    <StatusBadge lang={lang} status={o.status} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
