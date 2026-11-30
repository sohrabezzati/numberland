import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { L, tr, fmtNum, formatMoneyCents } from '../../i18n';
import { RefreshIcon, CopyIcon, ChevronDownIcon, SearchIcon } from '../../components/Icons';
import type { LangCode } from '../../types';

type Kind = 'numbers' | 'smm' | 'digital';
type StatusFilter = 'all' | 'open' | 'refunded';

interface BaseOrder {
  id: number;
  key: string;
  userId: number;
  status: string;
  retailCents: number;
  wholesaleCents: number;
  commissionCents: number;
  paymentMethod: string;
  pointsSpent: number;
  refunded: boolean;
  createdAt: number;
}
interface NumberOrder extends BaseOrder {
  activationId: string;
  phoneNumber: string;
  serviceCode: string;
  countryId: string;
  smsCode: string | null;
}
interface SmmOrder extends BaseOrder {
  providerOrderId: string;
  serviceId: number;
  serviceName: string;
  category: string;
  link: string;
  quantity: number;
  startCount: string | null;
  remains: string | null;
  refillAllowed: boolean;
  cancelAllowed: boolean;
}
interface DigitalOrder extends BaseOrder {
  providerOrderId: string;
  productId: string;
  productName: string;
  quantity: number;
  deliveryType: string;
  activationEmails: string[];
  deliveredKeys: string[];
  activationInstructions: string | null;
}
type AnyOrder = NumberOrder | SmmOrder | DigitalOrder;

interface OrdersRes {
  kind: Kind;
  orders: AnyOrder[];
  total: number;
  page: number;
  totalPages: number;
}

const STATUS_OPTIONS: Record<Kind, string[]> = {
  numbers: ['WAIT_CODE', 'OK', 'CANCEL'],
  smm: ['Pending', 'In progress', 'Completed', 'Partial', 'Canceled'],
  digital: ['pending', 'completed', 'failed', 'canceled'],
};

const DATE_LOCALE: Record<LangCode, string> = { fa: 'fa-IR', en: 'en-US', ar: 'ar', ru: 'ru-RU', tr: 'tr-TR' };

function fmtDate(sec: number, lang: LangCode) {
  if (!sec) return '—';
  return new Date(sec * 1000).toLocaleString(DATE_LOCALE[lang] || 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

function statusTone(o: AnyOrder) {
  const s = o.status.toLowerCase();
  if (/ok|complete/.test(s)) return 'admin-badge--success';
  if (/cancel|fail|reject/.test(s)) return 'admin-badge--danger';
  if (/partial/.test(s)) return 'admin-badge--warning';
  return 'admin-badge--info';
}

export function AdminOrdersPanel() {
  const { lang, currency, afnPerUsd, showToast, showError } = useStore();
  const [kind, setKind] = useState<Kind>('numbers');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<OrdersRes | null>(null);
  const [loading, setLoading] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const reqId = useRef(0);

  const money = (c: number) => formatMoneyCents(c, currency, afnPerUsd, lang);

  // Debounce typing into the search box.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(0);
    }, 350);
    return () => window.clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ kind, status: statusFilter, q: query, page: String(page) });
      const res = await api.get<OrdersRes>(`/api/admin/orders?${qs.toString()}`);
      if (id === reqId.current) setData(res);
    } catch (err) {
      if (id === reqId.current) showError(err);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [kind, statusFilter, query, page, showError]);

  useEffect(() => {
    load();
  }, [load]);

  const switchKind = (k: Kind) => {
    setKind(k);
    setPage(0);
    setOpenKey(null);
    setData(null);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(L(lang, { fa: 'کپی شد', en: 'Copied', ar: 'تم النسخ', ru: 'Скопировано', tr: 'Kopyalandı' }), 'success');
    } catch {
      /* clipboard unavailable */
    }
  };

  /** Runs an order action with a busy flag, then reloads the list. */
  const run = async (o: AnyOrder, label: string, fn: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(`${o.key}:${label}`);
    try {
      const res = (await fn()) as Record<string, unknown> | undefined;
      const refunded = Number(res?.refundedCents || 0);
      const refundedPts = Number(res?.refundedPoints || 0);
      const extra = refunded ? ` · ↩ ${money(refunded)}` : refundedPts ? ` · ↩ ${fmtNum(refundedPts)} ${tr(lang, 'pts')}` : '';
      const state = res && (res.state || res.status) ? `: ${String(res.state || res.status)}` : '';
      showToast(`${label}${state}${extra}`, 'success');
      await load();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(null);
    }
  };

  const manualRefund = (o: AnyOrder) =>
    run(
      o,
      L(lang, { fa: 'بازپرداخت', en: 'Refund', ar: 'استرداد', ru: 'Возврат', tr: 'İade' }),
      () => api.post('/api/admin/orders/refund', { kind, key: o.key }),
      L(lang, {
        fa: `کل مبلغ سفارش #${o.key} به کاربر ${o.userId} بازگردانده شود؟`,
        en: `Refund the full amount of order #${o.key} to user ${o.userId}?`,
        ar: `استرداد كامل مبلغ الطلب #${o.key} للمستخدم ${o.userId}؟`,
        ru: `Вернуть полную сумму заказа #${o.key} пользователю ${o.userId}?`,
        tr: `#${o.key} siparişinin tüm tutarı ${o.userId} kullanıcısına iade edilsin mi?`,
      })
    );

  const setLocalStatus = (o: AnyOrder, status: string) =>
    run(
      o,
      L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' }),
      () => api.post('/api/admin/orders/status', { kind, key: o.key, status }),
      L(lang, {
        fa: `وضعیت سفارش #${o.key} فقط در سیستم ما به «${status}» تغییر کند؟ (به ارائه‌دهنده ارسال نمی‌شود)`,
        en: `Set order #${o.key} to "${status}" in our records only? (Not sent to the provider.)`,
        ar: `تعيين حالة الطلب #${o.key} إلى "${status}" في سجلاتنا فقط؟ (لا يُرسل إلى المزوّد.)`,
        ru: `Установить статус заказа #${o.key} «${status}» только у нас? (Поставщику не отправляется.)`,
        tr: `#${o.key} siparişi yalnızca kayıtlarımızda "${status}" yapılsın mı? (Sağlayıcıya gönderilmez.)`,
      })
    );

  const t = {
    check: L(lang, { fa: 'بررسی وضعیت', en: 'Check status', ar: 'تحقق من الحالة', ru: 'Проверить статус', tr: 'Durumu kontrol et' }),
    cancel: L(lang, { fa: 'لغو و بازپرداخت', en: 'Cancel & refund', ar: 'إلغاء واسترداد', ru: 'Отменить и вернуть', tr: 'İptal et ve iade et' }),
    complete: L(lang, { fa: 'تکمیل', en: 'Complete', ar: 'إكمال', ru: 'Завершить', tr: 'Tamamla' }),
    nextSms: L(lang, { fa: 'پیامک بعدی', en: 'Next SMS', ar: 'الرسالة التالية', ru: 'Следующее SMS', tr: 'Sonraki SMS' }),
    refill: L(lang, { fa: 'جبران ریزش', en: 'Refill', ar: 'إعادة تعبئة', ru: 'Докрутка', tr: 'Yenile' }),
    cancelProvider: L(lang, { fa: 'لغو نزد ارائه‌دهنده', en: 'Cancel at provider', ar: 'إلغاء لدى المزوّد', ru: 'Отменить у поставщика', tr: 'Sağlayıcıda iptal et' }),
    refund: L(lang, { fa: 'بازپرداخت دستی', en: 'Manual refund', ar: 'استرداد يدوي', ru: 'Ручной возврат', tr: 'Manuel iade' }),
    setStatus: L(lang, { fa: 'تغییر وضعیت (محلی)…', en: 'Set status (local)…', ar: 'تعيين الحالة (محلياً)…', ru: 'Задать статус (локально)…', tr: 'Durumu ayarla (yerel)…' }),
    refunded: L(lang, { fa: 'بازپرداخت‌شده', en: 'Refunded', ar: 'مُسترد', ru: 'Возвращено', tr: 'İade edildi' }),
    user: L(lang, { fa: 'کاربر', en: 'User', ar: 'المستخدم', ru: 'Пользователь', tr: 'Kullanıcı' }),
    price: L(lang, { fa: 'قیمت فروش', en: 'Price', ar: 'السعر', ru: 'Цена', tr: 'Fiyat' }),
    cost: L(lang, { fa: 'هزینه ارائه‌دهنده', en: 'Provider cost', ar: 'تكلفة المزوّد', ru: 'Себестоимость', tr: 'Sağlayıcı maliyeti' }),
    profit: L(lang, { fa: 'سود', en: 'Profit', ar: 'الربح', ru: 'Прибыль', tr: 'Kâr' }),
    paidWith: L(lang, { fa: 'روش پرداخت', en: 'Paid with', ar: 'طريقة الدفع', ru: 'Оплата', tr: 'Ödeme' }),
    created: L(lang, { fa: 'زمان ثبت', en: 'Created', ar: 'تاريخ الإنشاء', ru: 'Создан', tr: 'Oluşturulma' }),
    status: L(lang, { fa: 'وضعیت', en: 'Status', ar: 'الحالة', ru: 'Статус', tr: 'Durum' }),
  };

  const isBusy = (o: AnyOrder) => Boolean(busy && busy.startsWith(`${o.key}:`));

  const copyLabel = L(lang, { fa: 'کپی', en: 'Copy', ar: 'نسخ', ru: 'Копировать', tr: 'Kopyala' });

  const detailRow = (label: string, value: string | number | null | undefined, opts?: { ltr?: boolean; copy?: boolean }) =>
    value === null || value === undefined || value === '' ? null : (
      <div class="admin-detail-row">
        <dt>{label}</dt>
        <dd>
          <span class={`admin-detail-val ${opts?.ltr ? 'admin-ltr' : ''}`} dir={opts?.ltr ? 'ltr' : undefined}>
            {String(value)}
          </span>
          {opts?.copy && (
            <button
              type="button"
              class="admin-copy-btn"
              aria-label={`${copyLabel}: ${label}`}
              title={copyLabel}
              onClick={() => copy(String(value))}
            >
              <CopyIcon size={14} />
            </button>
          )}
        </dd>
      </div>
    );

  const renderDetails = (o: AnyOrder) => {
    const paid = o.paymentMethod === 'points' ? `${fmtNum(o.pointsSpent)} ${tr(lang, 'pts')}` : money(o.retailCents);
    const common = (
      <>
        {detailRow(t.user, `Telegram #${o.userId}`, { ltr: true, copy: true })}
        {detailRow(t.status, o.status)}
        {detailRow(t.paidWith, `${o.paymentMethod} · ${paid}`)}
        {detailRow(t.price, money(o.retailCents))}
        {detailRow(t.cost, money(o.wholesaleCents))}
        {detailRow(t.profit, money(o.commissionCents || o.retailCents - o.wholesaleCents))}
        {detailRow(t.created, fmtDate(o.createdAt, lang))}
      </>
    );

    let specific = null;
    let actions = null;
    if (kind === 'numbers') {
      const n = o as NumberOrder;
      specific = (
        <>
          {detailRow(L(lang, { fa: 'شناسه فعال‌سازی', en: 'Activation ID', ar: 'معرّف التفعيل', ru: 'ID активации', tr: 'Aktivasyon ID' }), n.activationId, { ltr: true, copy: true })}
          {detailRow(L(lang, { fa: 'شماره', en: 'Number', ar: 'الرقم', ru: 'Номер', tr: 'Numara' }), `+${n.phoneNumber}`, { ltr: true, copy: true })}
          {detailRow(L(lang, { fa: 'سرویس', en: 'Service', ar: 'الخدمة', ru: 'Сервис', tr: 'Hizmet' }), n.serviceCode, { ltr: true })}
          {detailRow(L(lang, { fa: 'کشور', en: 'Country', ar: 'الدولة', ru: 'Страна', tr: 'Ülke' }), n.countryId, { ltr: true })}
          {detailRow(L(lang, { fa: 'کد پیامک', en: 'SMS code', ar: 'رمز الرسالة', ru: 'SMS-код', tr: 'SMS kodu' }), n.smsCode, { ltr: true, copy: true })}
        </>
      );
      actions = (
        <>
          <button type="button" class="btn btn-soft admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/numbers/status', { activationId: n.activationId }))}>
            {t.check}
          </button>
          <button type="button" class="btn btn-soft admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.nextSms, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 3 }))}>
            {t.nextSms}
          </button>
          <button type="button" class="btn btn-emerald admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.complete, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 6 }))}>
            {t.complete}
          </button>
          {!n.smsCode && (
            <button
              type="button"
              class="btn admin-btn admin-btn-danger"
              disabled={isBusy(o)}
              onClick={() =>
                run(o, t.cancel, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 8 }), L(lang, {
                    fa: `شماره با شناسه ${n.activationId} لغو و مبلغ به کاربر بازگردانده شود؟`,
                    en: `Cancel activation ${n.activationId} and refund the user?`,
                    ar: `إلغاء التفعيل ${n.activationId} وردّ المبلغ للمستخدم؟`,
                    ru: `Отменить активацию ${n.activationId} и вернуть средства пользователю?`,
                    tr: `${n.activationId} aktivasyonu iptal edilip kullanıcıya iade yapılsın mı?`,
                  }))
              }
            >
              {t.cancel}
            </button>
          )}
        </>
      );
    } else if (kind === 'smm') {
      const s = o as SmmOrder;
      specific = (
        <>
          {detailRow(L(lang, { fa: 'شناسه ارائه‌دهنده', en: 'Provider order ID', ar: 'معرّف الطلب لدى المزوّد', ru: 'ID у поставщика', tr: 'Sağlayıcı sipariş ID' }), s.providerOrderId, { ltr: true, copy: true })}
          {detailRow(L(lang, { fa: 'سرویس', en: 'Service', ar: 'الخدمة', ru: 'Услуга', tr: 'Hizmet' }), `#${s.serviceId} · ${s.serviceName}`)}
          {detailRow(L(lang, { fa: 'دسته', en: 'Category', ar: 'الفئة', ru: 'Категория', tr: 'Kategori' }), s.category)}
          {detailRow(L(lang, { fa: 'لینک', en: 'Link', ar: 'الرابط', ru: 'Ссылка', tr: 'Bağlantı' }), s.link, { ltr: true, copy: true })}
          {detailRow(L(lang, { fa: 'تعداد', en: 'Quantity', ar: 'الكمية', ru: 'Количество', tr: 'Miktar' }), s.quantity.toLocaleString())}
          {detailRow(L(lang, { fa: 'شروع', en: 'Start count', ar: 'العدد الأولي', ru: 'Начальное значение', tr: 'Başlangıç' }), s.startCount)}
          {detailRow(L(lang, { fa: 'باقی‌مانده', en: 'Remains', ar: 'المتبقي', ru: 'Осталось', tr: 'Kalan' }), s.remains)}
        </>
      );
      actions = (
        <>
          <button type="button" class="btn btn-soft admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/smm/status', { providerOrderId: s.providerOrderId }))}>
            {t.check}
          </button>
          {s.refillAllowed && (
            <button type="button" class="btn btn-soft admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.refill, () => api.post('/api/smm/manage', { providerOrderId: s.providerOrderId, action: 'refill' }))}>
              {t.refill}
            </button>
          )}
          {s.cancelAllowed && (
            <button
              type="button"
              class="btn admin-btn admin-btn-danger"
              disabled={isBusy(o)}
              onClick={() =>
                run(o, t.cancelProvider, () => api.post('/api/smm/manage', { providerOrderId: s.providerOrderId, action: 'cancel' }), L(lang, {
                    fa: `سفارش ${s.providerOrderId} نزد ارائه‌دهنده لغو شود؟`,
                    en: `Cancel order ${s.providerOrderId} at the provider?`,
                    ar: `إلغاء الطلب ${s.providerOrderId} لدى المزوّد؟`,
                    ru: `Отменить заказ ${s.providerOrderId} у поставщика?`,
                    tr: `${s.providerOrderId} siparişi sağlayıcıda iptal edilsin mi?`,
                  }))
              }
            >
              {t.cancelProvider}
            </button>
          )}
        </>
      );
    } else {
      const d = o as DigitalOrder;
      specific = (
        <>
          {detailRow(L(lang, { fa: 'شناسه ارائه‌دهنده', en: 'Provider order ID', ar: 'معرّف الطلب لدى المزوّد', ru: 'ID у поставщика', tr: 'Sağlayıcı sipariş ID' }), d.providerOrderId, { ltr: true, copy: true })}
          {detailRow(L(lang, { fa: 'محصول', en: 'Product', ar: 'المنتج', ru: 'Товар', tr: 'Ürün' }), `${d.productName} (#${d.productId})`)}
          {detailRow(L(lang, { fa: 'تعداد', en: 'Quantity', ar: 'الكمية', ru: 'Количество', tr: 'Miktar' }), d.quantity)}
          {detailRow(L(lang, { fa: 'نوع تحویل', en: 'Delivery', ar: 'التسليم', ru: 'Выдача', tr: 'Teslimat' }), d.deliveryType)}
          {d.activationEmails.length > 0 &&
            detailRow(L(lang, { fa: 'ایمیل فعال‌سازی', en: 'Activation email', ar: 'بريد التفعيل', ru: 'Email для активации', tr: 'Aktivasyon e-postası' }), d.activationEmails.join(', '), { ltr: true, copy: true })}
          {d.deliveredKeys.map((k, i) =>
            detailRow(`${L(lang, { fa: 'کلید', en: 'Key', ar: 'المفتاح', ru: 'Ключ', tr: 'Anahtar' })} ${i + 1}`, k, { ltr: true, copy: true })
          )}
          {d.activationInstructions && (
            <div class="admin-detail-note">{d.activationInstructions}</div>
          )}
        </>
      );
      actions = (
        <button type="button" class="btn btn-soft admin-btn" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/digital/status', { providerOrderId: d.providerOrderId }))}>
          {t.check}
        </button>
      );
    }

    return (
      <div class="admin-order-details">
        <dl class="admin-detail-list">
          {specific}
          {common}
        </dl>
        <div class="admin-order-actions">
          {actions}
          {!o.refunded && (
            <button type="button" class="btn admin-btn admin-btn-danger" disabled={isBusy(o)} onClick={() => manualRefund(o)}>
              {t.refund}
            </button>
          )}
          <select
            class="select admin-status-select"
            aria-label={t.setStatus}
            disabled={isBusy(o)}
            value=""
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              (e.target as HTMLSelectElement).value = '';
              if (v) setLocalStatus(o, v);
            }}
          >
            <option value="">{t.setStatus}</option>
            {STATUS_OPTIONS[kind].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  const title = (o: AnyOrder) => {
    if (kind === 'numbers') {
      const n = o as NumberOrder;
      return (
        <>
          <strong class="admin-ltr" dir="ltr">+{n.phoneNumber}</strong>
          <span class="admin-muted" dir="ltr">{n.serviceCode}</span>
        </>
      );
    }
    if (kind === 'smm') {
      const s = o as SmmOrder;
      return (
        <>
          <strong class="admin-ltr" dir="ltr">#{s.providerOrderId}</strong>
          <span class="admin-order-name">{s.serviceName}</span>
          <span class="admin-muted ltr-num">×{fmtNum(s.quantity)}</span>
        </>
      );
    }
    const d = o as DigitalOrder;
    return (
      <>
        <strong class="admin-order-name">{d.productName}</strong>
        <span class="admin-muted ltr-num">×{fmtNum(d.quantity)}</span>
      </>
    );
  };

  const kinds: { id: Kind; label: string }[] = [
    { id: 'numbers', label: L(lang, { fa: 'شماره مجازی', en: 'Virtual numbers', ar: 'الأرقام الافتراضية', ru: 'Виртуальные номера', tr: 'Sanal numaralar' }) },
    { id: 'smm', label: L(lang, { fa: 'شبکه‌های اجتماعی', en: 'Social media', ar: 'التواصل الاجتماعي', ru: 'Соцсети', tr: 'Sosyal medya' }) },
    { id: 'digital', label: L(lang, { fa: 'حساب‌های دیجیتال', en: 'Digital accounts', ar: 'الحسابات الرقمية', ru: 'Цифровые аккаунты', tr: 'Dijital hesaplar' }) },
  ];

  const filters: { id: StatusFilter; label: string }[] = [
    { id: 'all', label: L(lang, { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' }) },
    { id: 'open', label: L(lang, { fa: 'باز / در انتظار', en: 'Open', ar: 'مفتوحة', ru: 'Открытые', tr: 'Açık' }) },
    { id: 'refunded', label: t.refunded },
  ];

  return (
    <section class="card admin-card">
      <div class="admin-tabs-scroll">
        <div class="seg-bar admin-tabs admin-subtabs" role="tablist">
          {kinds.map((k) => (
            <button
              key={k.id}
              type="button"
              role="tab"
              aria-selected={kind === k.id}
              class={`seg-btn admin-tab ${kind === k.id ? 'active' : ''}`}
              onClick={() => switchKind(k.id)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </div>

      <div class="admin-toolbar admin-toolbar--wrap">
        <div class="admin-search admin-search--grow">
          <SearchIcon size={15} />
          <input
            class="input"
            type="search"
            aria-label={L(lang, { fa: 'جستجوی سفارش', en: 'Search orders', ar: 'البحث في الطلبات', ru: 'Поиск заказов', tr: 'Sipariş ara' })}
            placeholder={L(lang, {
              fa: 'آیدی کاربر، شماره، شناسه سفارش، لینک، محصول…',
              en: 'User ID, number, order ID, link, product…',
              ar: 'معرّف المستخدم، الرقم، معرّف الطلب، الرابط، المنتج…',
              ru: 'ID пользователя, номер, ID заказа, ссылка, товар…',
              tr: 'Kullanıcı ID, numara, sipariş ID, bağlantı, ürün…',
            })}
            value={q}
            onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          />
        </div>
        <div class="admin-filter" role="group" aria-label={L(lang, { fa: 'فیلتر وضعیت', en: 'Status filter', ar: 'تصفية الحالة', ru: 'Фильтр по статусу', tr: 'Durum filtresi' })}>
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={statusFilter === f.id}
              class={`admin-filter-btn ${statusFilter === f.id ? 'active' : ''}`}
              onClick={() => {
                setStatusFilter(f.id);
                setPage(0);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          class="icon-btn admin-icon-btn"
          onClick={() => load()}
          disabled={loading}
          aria-label={tr(lang, 'refresh')}
          title={tr(lang, 'refresh')}
        >
          <span class={loading ? 'admin-spin' : ''}>
            <RefreshIcon />
          </span>
        </button>
      </div>

      <div class="admin-result-count" aria-live="polite">
        {L(lang, { fa: 'تعداد کل', en: 'Total', ar: 'الإجمالي', ru: 'Всего', tr: 'Toplam' })}:{' '}
        <strong class="ltr-num">{data ? fmtNum(data.total) : '…'}</strong>
      </div>

      <ul class="admin-order-list" role="list" aria-busy={loading}>
        {!data && loading ? (
          [0, 1, 2].map((i) => <li key={i} class="admin-order admin-order--loading" />)
        ) : !data || data.orders.length === 0 ? (
          <li class="admin-empty">{L(lang, { fa: 'سفارشی پیدا نشد.', en: 'No orders found.', ar: 'لا توجد طلبات.', ru: 'Заказы не найдены.', tr: 'Sipariş bulunamadı.' })}</li>
        ) : (
          data.orders.map((o) => {
            const open = openKey === o.key;
            return (
              <li key={o.key} class={`admin-order ${open ? 'is-open' : ''}`}>
                <button
                  type="button"
                  class="admin-order-summary"
                  onClick={() => setOpenKey(open ? null : o.key)}
                  aria-expanded={open}
                >
                  <span class="admin-order-main">
                    <span class="admin-order-title">{title(o)}</span>
                    <span class="admin-order-meta">
                      <span class="admin-ltr" dir="ltr">TG #{o.userId}</span>
                      <span aria-hidden="true">·</span>
                      <span class="ltr-num">{money(o.retailCents)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fmtDate(o.createdAt, lang)}</span>
                    </span>
                  </span>
                  <span class="admin-order-side">
                    {o.refunded && <span class="admin-badge admin-badge--warning">{t.refunded}</span>}
                    <span class={`admin-badge ${statusTone(o)}`} dir="ltr">{o.status}</span>
                    <span class="admin-order-chevron" aria-hidden="true">
                      <ChevronDownIcon size={16} />
                    </span>
                  </span>
                </button>
                {open && renderDetails(o)}
              </li>
            );
          })
        )}
      </ul>

      {data && data.totalPages > 1 && (
        <nav class="admin-pager" aria-label={L(lang, { fa: 'صفحه‌بندی', en: 'Pagination', ar: 'التنقل بين الصفحات', ru: 'Страницы', tr: 'Sayfalama' })}>
          <button type="button" class="btn btn-soft admin-btn" disabled={page <= 0 || loading} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            {L(lang, { fa: 'قبلی', en: 'Previous', ar: 'السابق', ru: 'Назад', tr: 'Önceki' })}
          </button>
          <span class="admin-pager-info ltr-num">
            {fmtNum(page + 1)} / {fmtNum(data.totalPages)}
          </span>
          <button type="button" class="btn btn-soft admin-btn" disabled={page + 1 >= data.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
            {L(lang, { fa: 'بعدی', en: 'Next', ar: 'التالي', ru: 'Далее', tr: 'Sonraki' })}
          </button>
        </nav>
      )}
    </section>
  );
}
