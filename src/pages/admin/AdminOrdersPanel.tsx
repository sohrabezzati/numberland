import { useState, useEffect, useCallback, useRef } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { L, formatMoneyCents } from '../../i18n';
import { RefreshIcon } from '../../components/Icons';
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

function fmtDate(sec: number, lang: LangCode) {
  if (!sec) return '—';
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar' : lang === 'ru' ? 'ru-RU' : lang === 'tr' ? 'tr-TR' : 'en-US';
  return new Date(sec * 1000).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

function statusBadge(o: AnyOrder) {
  const s = o.status.toLowerCase();
  if (/ok|complete/.test(s)) return 'badge-live';
  if (/cancel|fail|reject/.test(s)) return 'badge-danger';
  return 'badge-sky';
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
      const extra = refunded ? ` · ↩ ${money(refunded)}` : refundedPts ? ` · ↩ ${refundedPts} pts` : '';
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

  const detailRow = (label: string, value: string | number | null | undefined, opts?: { ltr?: boolean; copy?: boolean }) =>
    value === null || value === undefined || value === '' ? null : (
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '6px 0', borderBottom: '1px solid var(--hairline)', fontSize: '13px' }}>
        <span style={{ color: 'var(--ink-3)', flexShrink: 0 }}>{label}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, textAlign: 'end' }}>
          <span dir={opts?.ltr ? 'ltr' : undefined} style={{ fontWeight: 700, wordBreak: 'break-all' }}>
            {String(value)}
          </span>
          {opts?.copy && (
            <button type="button" class="btn btn-soft btn-sm" onClick={() => copy(String(value))}>
              {L(lang, { fa: 'کپی', en: 'Copy', ar: 'نسخ', ru: 'Копировать', tr: 'Kopyala' })}
            </button>
          )}
        </span>
      </div>
    );

  const renderDetails = (o: AnyOrder) => {
    const paid = o.paymentMethod === 'points' ? `${o.pointsSpent} pts` : money(o.retailCents);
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
          <button type="button" class="btn btn-soft btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/numbers/status', { activationId: n.activationId }))}>
            {t.check}
          </button>
          <button type="button" class="btn btn-soft btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.nextSms, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 3 }))}>
            {t.nextSms}
          </button>
          <button type="button" class="btn btn-emerald btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.complete, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 6 }))}>
            {t.complete}
          </button>
          {!n.smsCode && (
            <button
              type="button"
              class="btn btn-danger btn-sm"
              disabled={isBusy(o)}
              onClick={() =>
                run(o, t.cancel, () => api.post('/api/numbers/action', { activationId: n.activationId, status: 8 }), `${t.cancel}: #${n.activationId}?`)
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
          <button type="button" class="btn btn-soft btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/smm/status', { providerOrderId: s.providerOrderId }))}>
            {t.check}
          </button>
          {s.refillAllowed && (
            <button type="button" class="btn btn-soft btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.refill, () => api.post('/api/smm/manage', { providerOrderId: s.providerOrderId, action: 'refill' }))}>
              {t.refill}
            </button>
          )}
          {s.cancelAllowed && (
            <button
              type="button"
              class="btn btn-danger btn-sm"
              disabled={isBusy(o)}
              onClick={() =>
                run(o, t.cancelProvider, () => api.post('/api/smm/manage', { providerOrderId: s.providerOrderId, action: 'cancel' }), `${t.cancelProvider}: #${s.providerOrderId}?`)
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
            <div style={{ fontSize: '12.5px', color: 'var(--ink-2)', padding: '8px 0', whiteSpace: 'pre-wrap' }}>{d.activationInstructions}</div>
          )}
        </>
      );
      actions = (
        <button type="button" class="btn btn-soft btn-sm" disabled={isBusy(o)} onClick={() => run(o, t.check, () => api.post('/api/digital/status', { providerOrderId: d.providerOrderId }))}>
          {t.check}
        </button>
      );
    }

    return (
      <div style={{ marginTop: '10px' }}>
        {specific}
        {common}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
          {actions}
          {!o.refunded && (
            <button type="button" class="btn btn-danger btn-sm" disabled={isBusy(o)} onClick={() => manualRefund(o)}>
              {t.refund}
            </button>
          )}
          <select
            class="input pill-select"
            style={{ width: 'auto', minHeight: '36px' }}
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
          <strong dir="ltr">+{n.phoneNumber}</strong> · {n.serviceCode}
        </>
      );
    }
    if (kind === 'smm') {
      const s = o as SmmOrder;
      return (
        <>
          <strong dir="ltr">#{s.providerOrderId}</strong> · {s.serviceName} · ×{s.quantity.toLocaleString()}
        </>
      );
    }
    const d = o as DigitalOrder;
    return (
      <>
        <strong>{d.productName}</strong> · ×{d.quantity}
      </>
    );
  };

  return (
    <div class="card">
      <div class="seg-bar" style={{ marginBottom: '12px' }}>
        {(
          [
            { id: 'numbers', label: L(lang, { fa: 'شماره مجازی', en: 'Virtual Numbers', ar: 'الأرقام الافتراضية', ru: 'Виртуальные номера', tr: 'Sanal Numaralar' }) },
            { id: 'smm', label: L(lang, { fa: 'شبکه‌های اجتماعی', en: 'Social Media', ar: 'وسائل التواصل', ru: 'Соцсети', tr: 'Sosyal Medya' }) },
            { id: 'digital', label: L(lang, { fa: 'حساب‌های دیجیتال', en: 'Digital Accounts', ar: 'الحسابات الرقمية', ru: 'Цифровые аккаунты', tr: 'Dijital Hesaplar' }) },
          ] as { id: Kind; label: string }[]
        ).map((k) => (
          <button key={k.id} type="button" class={`seg-btn ${kind === k.id ? 'active' : ''}`} onClick={() => switchKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <input
          class="input"
          style={{ flex: '1 1 200px' }}
          placeholder={L(lang, {
            fa: 'جستجو: آیدی کاربر، شماره، شناسه سفارش، لینک، محصول…',
            en: 'Search: user ID, number, order ID, link, product…',
            ar: 'بحث: معرّف المستخدم، الرقم، معرّف الطلب، الرابط، المنتج…',
            ru: 'Поиск: ID пользователя, номер, ID заказа, ссылка, товар…',
            tr: 'Ara: kullanıcı ID, numara, sipariş ID, bağlantı, ürün…',
          })}
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
        />
        <select
          class="input pill-select"
          style={{ width: 'auto' }}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter((e.target as HTMLSelectElement).value as StatusFilter);
            setPage(0);
          }}
        >
          <option value="all">{L(lang, { fa: 'همه', en: 'All', ar: 'الكل', ru: 'Все', tr: 'Tümü' })}</option>
          <option value="open">{L(lang, { fa: 'باز / در انتظار', en: 'Open / pending', ar: 'مفتوحة / قيد الانتظار', ru: 'Открытые / в ожидании', tr: 'Açık / bekleyen' })}</option>
          <option value="refunded">{t.refunded}</option>
        </select>
        <button type="button" class="btn btn-soft btn-sm" onClick={() => load()} disabled={loading} aria-label="refresh">
          <RefreshIcon />
        </button>
      </div>

      <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginBottom: '8px' }}>
        {L(lang, { fa: 'تعداد کل', en: 'Total', ar: 'الإجمالي', ru: 'Всего', tr: 'Toplam' })}: {data ? data.total.toLocaleString() : '…'}
      </div>

      <div class="list-stack">
        {!data && loading ? (
          <div class="empty-box">{L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…', ar: 'جارٍ التحميل…', ru: 'Загрузка…', tr: 'Yükleniyor…' })}</div>
        ) : !data || data.orders.length === 0 ? (
          <div class="empty-box">{L(lang, { fa: 'سفارشی پیدا نشد.', en: 'No orders found.', ar: 'لا توجد طلبات.', ru: 'Заказы не найдены.', tr: 'Sipariş bulunamadı.' })}</div>
        ) : (
          data.orders.map((o) => {
            const open = openKey === o.key;
            return (
              <div key={o.key} class="item-row" style={{ padding: '10px 12px', display: 'block' }}>
                <button
                  type="button"
                  onClick={() => setOpenKey(open ? null : o.key)}
                  aria-expanded={open}
                  style={{ all: 'unset', cursor: 'pointer', display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title(o)}</div>
                    <div style={{ fontSize: '12px', color: 'var(--ink-3)' }}>
                      <span dir="ltr">TG #{o.userId}</span> · {money(o.retailCents)} · {fmtDate(o.createdAt, lang)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0, alignItems: 'center' }}>
                    {o.refunded && <span class="badge badge-soon">{t.refunded}</span>}
                    <span class={`badge ${statusBadge(o)}`}>{o.status}</span>
                    <span aria-hidden="true">{open ? '▴' : '▾'}</span>
                  </div>
                </button>
                {open && renderDetails(o)}
              </div>
            );
          })
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', marginTop: '14px' }}>
          <button type="button" class="btn btn-soft btn-sm" disabled={page <= 0 || loading} onClick={() => setPage((p) => Math.max(0, p - 1))}>
            {L(lang, { fa: 'قبلی', en: 'Prev', ar: 'السابق', ru: 'Назад', tr: 'Önceki' })}
          </button>
          <span style={{ fontSize: '13px' }}>
            {page + 1} / {data.totalPages}
          </span>
          <button type="button" class="btn btn-soft btn-sm" disabled={page + 1 >= data.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
            {L(lang, { fa: 'بعدی', en: 'Next', ar: 'التالي', ru: 'Далее', tr: 'Sonraki' })}
          </button>
        </div>
      )}
    </div>
  );
}
