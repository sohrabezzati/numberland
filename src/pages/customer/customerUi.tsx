/**
 * Presentation helpers shared by the customer pages (Home, Virtual Numbers, Orders, Profile):
 * semantic order-status badges, a copy button with instant inline feedback, date formatting,
 * loading skeleton rows and the active virtual-number (OTP) card.
 * Styles live in src/styles/customer.css under `.cx-page`.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api } from '../../api/client';
import { tr, L, formatMoneyCents } from '../../i18n';
import { haptic } from '../../telegram';
import type { LangCode, VnOrder } from '../../types';
import { CheckIcon, CopyIcon, RefreshIcon } from '../../components/Icons';
import { SmsWaitArt } from '../../components/brand/ServiceArt';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
export type RefundInfo = { refundedCents?: number; refundedPoints?: number };

/* ------------------------------------------------------------------ status */

const norm = (s: string) => String(s || '').trim().toUpperCase().replace(/[\s-]+/g, '_');

export const VN_WAITING = ['WAIT_CODE', 'WAIT_RESEND', 'WAIT_RETRY'];

export function statusTone(status: string): Tone {
  const st = norm(status);
  if (['OK', 'COMPLETE', 'COMPLETED', 'DELIVERED', 'SUCCESS'].includes(st)) return 'success';
  if (st.includes('CANCEL') || st.includes('FAIL') || st.includes('ERROR') || st.includes('EXPIRE') || st.includes('REFUND')) return 'danger';
  if (st.includes('PARTIAL')) return 'warning';
  if (VN_WAITING.includes(st) || ['PENDING', 'PAID', 'IN_PROGRESS', 'PROCESSING', 'QUEUED'].includes(st)) return 'info';
  return 'neutral';
}

export function statusText(lang: LangCode, status: string): string {
  const st = norm(status);
  switch (st) {
    case 'WAIT_CODE':
      return L(lang, { fa: 'در انتظار پیامک', en: 'Waiting for SMS', ar: 'بانتظار الرسالة', ru: 'Ждём SMS', tr: 'SMS bekleniyor' });
    case 'WAIT_RESEND':
    case 'WAIT_RETRY':
      return L(lang, { fa: 'در انتظار پیامک بعدی', en: 'Waiting for next SMS', ar: 'بانتظار الرسالة التالية', ru: 'Ждём следующее SMS', tr: 'Sonraki SMS bekleniyor' });
    case 'OK':
      return L(lang, { fa: 'کد دریافت شد', en: 'Code received', ar: 'تم استلام الرمز', ru: 'Код получен', tr: 'Kod alındı' });
    case 'COMPLETE':
    case 'COMPLETED':
    case 'SUCCESS':
      return L(lang, { fa: 'تکمیل‌شده', en: 'Completed', ar: 'مكتمل', ru: 'Выполнен', tr: 'Tamamlandı' });
    case 'DELIVERED':
      return L(lang, { fa: 'تحویل‌شده', en: 'Delivered', ar: 'تم التسليم', ru: 'Доставлен', tr: 'Teslim edildi' });
    case 'PENDING':
    case 'PAID':
    case 'QUEUED':
      return L(lang, { fa: 'در صف', en: 'Pending', ar: 'قيد الانتظار', ru: 'В очереди', tr: 'Sırada' });
    case 'IN_PROGRESS':
    case 'PROCESSING':
      return L(lang, { fa: 'در حال انجام', en: 'In progress', ar: 'قيد التنفيذ', ru: 'Выполняется', tr: 'İşleniyor' });
    case 'PARTIAL':
      return L(lang, { fa: 'انجام ناقص', en: 'Partial', ar: 'مكتمل جزئيًا', ru: 'Частично', tr: 'Kısmen' });
  }
  if (st.includes('CANCEL')) return L(lang, { fa: 'لغوشده', en: 'Cancelled', ar: 'ملغى', ru: 'Отменён', tr: 'İptal edildi' });
  if (st.includes('FAIL') || st.includes('ERROR')) return L(lang, { fa: 'ناموفق', en: 'Failed', ar: 'فشل', ru: 'Ошибка', tr: 'Başarısız' });
  if (st.includes('EXPIRE')) return L(lang, { fa: 'منقضی‌شده', en: 'Expired', ar: 'منتهي الصلاحية', ru: 'Истёк', tr: 'Süresi doldu' });
  return status;
}

export function StatusBadge({ lang, status }: { lang: LangCode; status: string }) {
  const tone = statusTone(status);
  const pulsing = VN_WAITING.includes(norm(status));
  return (
    <span class={`badge badge-${tone}`}>
      <span class={`status-dot ${tone} ${pulsing ? 'cx-pulse' : ''}`} aria-hidden="true" />
      <span>{statusText(lang, status)}</span>
    </span>
  );
}

/* --------------------------------------------------------------- formatting */

const DATE_LOCALES: Record<LangCode, string> = { fa: 'fa-AF', en: 'en-GB', ar: 'ar', ru: 'ru-RU', tr: 'tr-TR' };

/** Short date + time. Accepts unix seconds or milliseconds; Latin digits for consistency with amounts. */
export function formatWhen(ts: number | undefined | null, lang: LangCode): string {
  const n = Number(ts || 0);
  if (!n) return '';
  const ms = n < 1e12 ? n * 1000 : n;
  try {
    return new Intl.DateTimeFormat(DATE_LOCALES[lang] || 'en-GB', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      numberingSystem: 'latn',
    } as Intl.DateTimeFormatOptions).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function copiedLabel(lang: LangCode) {
  return L(lang, { fa: 'کپی شد', en: 'Copied', ar: 'تم النسخ', ru: 'Скопировано', tr: 'Kopyalandı' });
}

/* --------------------------------------------------------------- copy button */

/**
 * Copies `text` and flips to a check mark for 1.6s (instant, in-place feedback + light haptic).
 * If the clipboard is unavailable the value is shown in a toast so it can still be copied by hand.
 */
export function CopyButton({
  text,
  label,
  showLabel = false,
  variant = 'soft',
}: {
  text: string;
  label: string;
  showLabel?: boolean;
  variant?: 'soft' | 'ghost';
}) {
  const { lang, showToast } = useStore();
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onCopy = async (e: Event) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      haptic('light');
      setDone(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch {
      showToast(text, 'info');
    }
  };

  return (
    <button
      type="button"
      class={`copy-btn cx-copy is-${variant} ${done ? 'is-copied' : ''}`}
      aria-label={done ? copiedLabel(lang) : label}
      title={label}
      onClick={onCopy}
    >
      {done ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      {(showLabel || done) && <span>{done ? copiedLabel(lang) : label}</span>}
      <span class="sr-only" aria-live="polite">{done ? copiedLabel(lang) : ''}</span>
    </button>
  );
}

/* ----------------------------------------------------------------- skeleton */

export function SkeletonRows({ count = 4, label }: { count?: number; label: string }) {
  return (
    <div class="cx-skeleton-list" role="status" aria-busy="true">
      <span class="sr-only">{label}</span>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} class="cx-skeleton-row" aria-hidden="true">
          <div class="cx-skel-lines">
            <span class="skeleton cx-skel-line is-wide" />
            <span class="skeleton cx-skel-line" />
          </div>
          <span class="skeleton cx-skel-pill" />
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------- refund + VN card */

export function refundText(r: RefundInfo, lang: LangCode, currency: Parameters<typeof formatMoneyCents>[1], afnPerUsd: number) {
  return r.refundedPoints
    ? `+${r.refundedPoints.toLocaleString('en-US')} ${tr(lang, 'pts')}`
    : r.refundedCents
      ? `+${formatMoneyCents(r.refundedCents, currency, afnPerUsd, lang)}`
      : '';
}

export function vnPhone(o: VnOrder) {
  return `+${o.phoneNumber.replace(/^\+/, '')}`;
}

/** Shown while a number is live (waiting for SMS or code received and not yet completed). */
export function isVnLive(o: VnOrder) {
  const st = norm(o.status);
  return VN_WAITING.includes(st) || st === 'OK';
}

/**
 * The active virtual number card: big copyable number + SMS code, 3-step progress
 * (Number ready → SMS received → Done) and the same check / next-SMS / complete / cancel actions
 * (identical endpoints and params) that the Orders page has always offered.
 */
export function VnActiveCard({ order }: { order: VnOrder }) {
  const { lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const [busy, setBusy] = useState(false);
  const phone = vnPhone(order);
  const hasCode = Boolean(order.smsCode);
  const step = hasCode ? 2 : 1;

  const checkVn = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ state: string; code?: string | null } & RefundInfo>('/api/numbers/status', { activationId: order.activationId });
      await refreshBootstrap();
      const refund = refundText(res, lang, currency, afnPerUsd);
      if (res.code) haptic('success');
      showToast(
        res.code
          ? `${L(lang, { fa: 'کد تأیید', en: 'Code', ar: 'رمز التحقق', ru: 'Код', tr: 'Kod' })}: ${res.code}`
          : `${statusText(lang, res.state)}${refund ? ` · ${refund}` : ''}`,
        res.code ? 'success' : 'info'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const vnAction = async (status: 3 | 6 | 8) => {
    if (
      status === 8 &&
      !window.confirm(
        L(lang, {
          fa: 'این شماره لغو شود؟ مبلغ آن کامل به حسابت برمی‌گردد.',
          en: 'Cancel this number? You’ll get a full refund.',
          ar: 'هل تريد إلغاء هذا الرقم؟ سيُعاد المبلغ كاملًا.',
          ru: 'Отменить номер? Средства вернутся полностью.',
          tr: 'Bu numara iptal edilsin mi? Ücretin tamamı iade edilir.',
        })
      )
    ) {
      return;
    }
    haptic(status === 8 ? 'warning' : 'medium');
    setBusy(true);
    try {
      const res = await api.post<RefundInfo>('/api/numbers/action', { activationId: order.activationId, status });
      await refreshBootstrap();
      const refund = refundText(res || {}, lang, currency, afnPerUsd);
      haptic('success');
      showToast(
        status === 8
          ? `${L(lang, { fa: 'شماره لغو شد', en: 'Number cancelled', ar: 'تم إلغاء الرقم', ru: 'Номер отменён', tr: 'Numara iptal edildi' })}${refund ? ` · ${refund}` : ''}`
          : status === 6
            ? L(lang, { fa: 'سفارش تکمیل شد', en: 'Order completed', ar: 'اكتمل الطلب', ru: 'Заказ завершён', tr: 'Sipariş tamamlandı' })
            : L(lang, { fa: 'منتظر پیامک بعدی هستیم', en: 'Waiting for the next SMS', ar: 'بانتظار الرسالة التالية', ru: 'Ждём следующее SMS', tr: 'Sonraki SMS bekleniyor' }),
        'success'
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    L(lang, { fa: 'شماره آماده', en: 'Number ready', ar: 'الرقم جاهز', ru: 'Номер выдан', tr: 'Numara hazır' }),
    L(lang, { fa: 'دریافت پیامک', en: 'SMS received', ar: 'استلام الرسالة', ru: 'SMS получено', tr: 'SMS alındı' }),
    L(lang, { fa: 'تکمیل', en: 'Done', ar: 'اكتمل', ru: 'Готово', tr: 'Bitti' }),
  ];

  return (
    <article class={`cx-otp-card ${hasCode ? 'has-code' : ''}`} aria-busy={busy}>
      <header class="cx-otp-head">
        <div class="cx-otp-meta">
          {order.countryFlag && <span class="cx-flag" aria-hidden="true">{order.countryFlag}</span>}
          <span class="cx-otp-svc">
            {order.serviceName} · {order.countryName}
          </span>
        </div>
        <StatusBadge lang={lang} status={order.status} />
      </header>

      <div class="cx-otp-field">
        <div class="cx-otp-label">{L(lang, { fa: 'شماره مجازی', en: 'Your number', ar: 'رقمك', ru: 'Ваш номер', tr: 'Numaranız' })}</div>
        <div class="cx-otp-row">
          <bdi class="cx-otp-phone num" dir="ltr">{phone}</bdi>
          <CopyButton text={phone} label={L(lang, { fa: 'کپی شماره', en: 'Copy number', ar: 'نسخ الرقم', ru: 'Копировать номер', tr: 'Numarayı kopyala' })} />
        </div>
      </div>

      <div class={`cx-otp-code ${hasCode ? 'is-ready' : 'is-waiting'}`} aria-live="polite">
        {hasCode ? (
          <>
            <div>
              <div class="cx-otp-label">{L(lang, { fa: 'کد تأیید', en: 'SMS code', ar: 'رمز التحقق', ru: 'Код из SMS', tr: 'SMS kodu' })}</div>
              <bdi class="cx-otp-digits mono" dir="ltr">{order.smsCode}</bdi>
            </div>
            <CopyButton showLabel text={order.smsCode!} label={L(lang, { fa: 'کپی کد', en: 'Copy code', ar: 'نسخ الرمز', ru: 'Копировать', tr: 'Kodu kopyala' })} />
          </>
        ) : (
          <div class="cx-otp-wait">
            <SmsWaitArt size={40} />
            <span>
              {L(lang, {
                fa: 'شماره را در اپ وارد کن؛ کد به‌محض رسیدن اینجا نمایش داده می‌شود.',
                en: 'Enter the number in the app — the code appears here as soon as it arrives.',
                ar: 'أدخل الرقم في التطبيق، وسيظهر الرمز هنا فور وصوله.',
                ru: 'Введите номер в приложении — код появится здесь сразу после получения.',
                tr: 'Numarayı uygulamaya girin; kod gelir gelmez burada görünür.',
              })}
            </span>
          </div>
        )}
      </div>

      <ol class="cx-steps" aria-label={L(lang, { fa: 'مراحل', en: 'Progress', ar: 'المراحل', ru: 'Этапы', tr: 'Aşamalar' })}>
        {steps.map((s, i) => (
          <li key={s} class={i < step ? 'is-done' : i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined}>
            <span class="cx-step-dot" aria-hidden="true">{i < step ? <CheckIcon size={11} /> : null}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>

      <div class="cx-otp-foot">
        <span class="cx-otp-price num">
          {order.paymentMethod === 'points' ? `${order.pointsSpent} ${tr(lang, 'pts')}` : formatMoneyCents(order.retailCents, currency, afnPerUsd, lang)}
        </span>
        <div class="cx-actions">
          <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={checkVn}>
            <RefreshIcon size={14} />
            <span>{L(lang, { fa: 'بررسی پیامک', en: 'Check SMS', ar: 'تحقق من الرسالة', ru: 'Проверить SMS', tr: 'SMS’i kontrol et' })}</span>
          </button>
          {hasCode ? (
            <>
              <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={() => vnAction(3)}>
                {L(lang, { fa: 'پیامک بعدی', en: 'Get another SMS', ar: 'رسالة أخرى', ru: 'Ещё SMS', tr: 'Yeni SMS iste' })}
              </button>
              <button type="button" class="btn btn-emerald btn-sm" disabled={busy} onClick={() => vnAction(6)}>
                <CheckIcon size={14} />
                <span>{L(lang, { fa: 'تمام شد', en: 'Finish', ar: 'إنهاء', ru: 'Завершить', tr: 'Bitir' })}</span>
              </button>
            </>
          ) : (
            <button type="button" class="btn btn-danger btn-sm" disabled={busy} onClick={() => vnAction(8)}>
              {L(lang, { fa: 'لغو و بازگشت وجه', en: 'Cancel & refund', ar: 'إلغاء واسترداد', ru: 'Отменить с возвратом', tr: 'İptal et ve iade al' })}
            </button>
          )}
        </div>
      </div>
      {!hasCode && (
        <p class="cx-otp-note">
          {L(lang, {
            fa: 'تا وقتی کدی نرسیده، لغو رایگان است و مبلغ کامل برمی‌گردد.',
            en: 'Until a code arrives, cancelling is free and fully refunded.',
            ar: 'قبل وصول الرمز، الإلغاء مجاني ويُسترد المبلغ كاملًا.',
            ru: 'Пока код не пришёл, отмена бесплатна — средства вернутся полностью.',
            tr: 'Kod gelene kadar iptal ücretsizdir ve tutarın tamamı iade edilir.',
          })}
        </p>
      )}
    </article>
  );
}
