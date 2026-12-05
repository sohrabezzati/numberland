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
import { Sheet } from '../../components/Sheet';
import { ProductLogo } from '../../components/ProductLogo';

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
      return L(lang, { fa: 'در انتظار پیامک', en: 'Waiting for SMS' });
    case 'WAIT_RESEND':
    case 'WAIT_RETRY':
      return L(lang, { fa: 'در انتظار پیامک بعدی', en: 'Waiting for next SMS' });
    case 'OK':
      return L(lang, { fa: 'کد دریافت شد', en: 'Code received' });
    case 'COMPLETE':
    case 'COMPLETED':
    case 'SUCCESS':
      return L(lang, { fa: 'تکمیل‌شده', en: 'Completed' });
    case 'DELIVERED':
      return L(lang, { fa: 'تحویل‌شده', en: 'Delivered' });
    case 'PENDING':
    case 'PAID':
    case 'QUEUED':
      return L(lang, { fa: 'در صف', en: 'Pending' });
    case 'IN_PROGRESS':
    case 'PROCESSING':
      return L(lang, { fa: 'در حال انجام', en: 'In progress' });
    case 'PARTIAL':
      return L(lang, { fa: 'انجام ناقص', en: 'Partial' });
    case 'REPLACED':
      return L(lang, { fa: 'تعویض‌شده', en: 'Swapped' });
  }
  if (st.includes('CANCEL')) return L(lang, { fa: 'لغوشده', en: 'Cancelled' });
  if (st.includes('FAIL') || st.includes('ERROR')) return L(lang, { fa: 'ناموفق', en: 'Failed' });
  if (st.includes('EXPIRE')) return L(lang, { fa: 'منقضی‌شده', en: 'Expired' });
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

const DATE_LOCALES: Record<LangCode, string> = { fa: 'fa-AF', en: 'en-GB' };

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
  return L(lang, { fa: 'کپی شد', en: 'Copied' });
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

/** "2d 4h" / "35 min" until a unix timestamp. */
export function timeLeft(expiresAt: number | null | undefined, lang: LangCode) {
  if (!expiresAt) return '';
  const sec = Math.max(0, Math.floor(expiresAt - Date.now() / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.max(1, Math.floor((sec % 3600) / 60));
  if (d > 0) return L(lang, { fa: `${d} روز و ${h} ساعت`, en: `${d}d ${h}h` });
  if (h > 0) return L(lang, { fa: `${h} ساعت و ${m} دقیقه`, en: `${h}h ${m}m` });
  return L(lang, { fa: `${m} دقیقه`, en: `${m} min` });
}

/** "24 hours" / "7 days" for a rental or extension length. */
export function durationLabel(hours: number, lang: LangCode) {
  if (hours >= 24 && hours % 24 === 0) {
    const d = hours / 24;
    return L(lang, { fa: `${d} روز`, en: d === 1 ? '1 day' : `${d} days` });
  }
  return L(lang, { fa: `${hours} ساعت`, en: hours === 1 ? '1 hour' : `${hours} hours` });
}

type ExtendOption = { hours: number; retailCents: number; requiredPoints: number };

/**
 * Paid follow-ups on a number: "use again" (reactivate a completed number) or "extend" (prolong a
 * rental). Loads live options, shows prices in the customer's currency and pays from the wallet.
 */
export function VnExtendSheet({ order, kind, open, onClose }: { order: VnOrder; kind: 'reactivate' | 'prolong'; open: boolean; onClose: () => void }) {
  const { lang, currency, afnPerUsd, showToast, showError, refreshBootstrap, bootstrap } = useStore();
  const [options, setOptions] = useState<ExtendOption[] | null>(null);
  const [busy, setBusy] = useState(false);
  const balance = bootstrap?.wallet?.balanceCents ?? 0;

  useEffect(() => {
    if (!open) return;
    setOptions(null);
    api
      .post<{ options: ExtendOption[] }>(`/api/numbers/${kind}/options`, { activationId: order.activationId })
      .then((r) => setOptions(r.options || []))
      .catch((err) => {
        showError(err);
        onClose();
      });
  }, [open, kind, order.activationId]);

  const pay = async (o: ExtendOption) => {
    haptic('medium');
    setBusy(true);
    try {
      await api.post(`/api/numbers/${kind}`, { activationId: order.activationId, hours: o.hours, paymentMethod: 'wallet' });
      await refreshBootstrap();
      haptic('success');
      showToast(
        kind === 'prolong'
          ? L(lang, { fa: `اجاره ${durationLabel(o.hours, lang)} تمدید شد`, en: `Rental extended by ${durationLabel(o.hours, lang)}` })
          : L(lang, { fa: 'شماره دوباره فعال شد — منتظر پیامک باش', en: 'Number reactivated — waiting for SMS' }),
        'success',
      );
      onClose();
    } catch (err) {
      haptic('error');
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={kind === 'prolong' ? L(lang, { fa: 'تمدید اجاره', en: 'Extend rental' }) : L(lang, { fa: 'استفاده دوباره از این شماره', en: 'Use this number again' })}
      subtitle={`${order.serviceName} · ${vnPhone(order)}`}
    >
      {options === null ? (
        <SkeletonRows count={3} label={L(lang, { fa: 'در حال دریافت قیمت‌ها…', en: 'Loading prices…' })} />
      ) : options.length === 0 ? (
        <p class="cx-muted">{L(lang, { fa: 'فعلاً گزینه‌ای برای این شماره نیست.', en: 'No options are available for this number right now.' })}</p>
      ) : (
        <ul class="cx-offer-list">
          {options.map((o) => (
            <li key={o.hours} class="cx-offer">
              <div class="cx-offer-name">{durationLabel(o.hours, lang)}</div>
              <div class="cx-offer-buy">
                <span class="num">{formatMoneyCents(o.retailCents, currency, afnPerUsd, lang)}</span>
                <button type="button" class="btn btn-navy btn-sm" disabled={busy || balance < o.retailCents} onClick={() => pay(o)}>
                  {balance < o.retailCents ? L(lang, { fa: 'موجودی کافی نیست', en: 'Not enough balance' }) : L(lang, { fa: 'پرداخت', en: 'Pay' })}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/**
 * The active virtual number card: big copyable number, latest code + every SMS received,
 * progress, and every action the provider allows right now (check, another SMS, finish, cancel,
 * swap number, extend a rental). The server decides what is allowed (`order.can`).
 */
export function VnActiveCard({ order }: { order: VnOrder }) {
  const { lang, currency, afnPerUsd, showToast, showError, refreshBootstrap } = useStore();
  const [busy, setBusy] = useState(false);
  const [extend, setExtend] = useState<'reactivate' | 'prolong' | null>(null);
  const [showAll, setShowAll] = useState(false);
  const phone = vnPhone(order);
  const otps = order.otps || [];
  const latest = order.smsCode || otps.find((o) => o.code)?.code || null;
  const hasCode = Boolean(latest) || otps.length > 0;
  const isRent = order.orderType === 'rent';
  const can = order.can || { resend: hasCode, finish: hasCode, cancel: !hasCode, replace: false, reactivate: false, prolong: false };
  const step = hasCode ? 2 : 1;

  const checkVn = async () => {
    setBusy(true);
    try {
      const res = await api.post<{ state: string; code?: string | null } & RefundInfo>('/api/numbers/status', { activationId: order.activationId });
      await refreshBootstrap();
      const refund = refundText(res, lang, currency, afnPerUsd);
      if (res.code) haptic('success');
      showToast(
        res.code ? `${L(lang, { fa: 'کد تأیید', en: 'Code' })}: ${res.code}` : `${statusText(lang, res.state)}${refund ? ` · ${refund}` : ''}`,
        res.code ? 'success' : 'info',
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const vnAction = async (action: 'resend' | 'finish' | 'cancel') => {
    if (
      action === 'cancel' &&
      !window.confirm(L(lang, { fa: 'این شماره لغو شود؟ مبلغ آن کامل به حسابت برمی‌گردد.', en: 'Cancel this number? You’ll get a full refund.' }))
    ) {
      return;
    }
    haptic(action === 'cancel' ? 'warning' : 'medium');
    setBusy(true);
    try {
      const res = await api.post<RefundInfo>('/api/numbers/action', { activationId: order.activationId, action });
      await refreshBootstrap();
      const refund = refundText(res || {}, lang, currency, afnPerUsd);
      haptic('success');
      showToast(
        action === 'cancel'
          ? `${L(lang, { fa: 'شماره لغو شد', en: 'Number cancelled' })}${refund ? ` · ${refund}` : ''}`
          : action === 'finish'
            ? L(lang, { fa: 'سفارش تکمیل شد', en: 'Order completed' })
            : L(lang, { fa: 'منتظر پیامک بعدی هستیم', en: 'Waiting for the next SMS' }),
        'success',
      );
    } catch (err: unknown) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const swap = async () => {
    haptic('medium');
    setBusy(true);
    try {
      const res = await api.post<{ order: VnOrder | null }>('/api/numbers/replace', { activationId: order.activationId });
      await refreshBootstrap();
      haptic('success');
      showToast(
        res.order
          ? L(lang, { fa: `شماره جدید: +${res.order.phoneNumber}`, en: `New number: +${res.order.phoneNumber}` })
          : L(lang, { fa: 'شماره عوض شد', en: 'Number swapped' }),
        'success',
      );
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    L(lang, { fa: 'شماره آماده', en: 'Number ready' }),
    L(lang, { fa: 'دریافت پیامک', en: 'SMS received' }),
    L(lang, { fa: 'تکمیل', en: 'Done' }),
  ];
  const listed = showAll ? otps : otps.slice(0, 3);

  return (
    <article class={`cx-otp-card ${hasCode ? 'has-code' : ''}`} aria-busy={busy}>
      <header class="cx-otp-head">
        <div class="cx-otp-meta">
          <span class="cx-logo-flag">
            <ProductLogo name={order.serviceName} size={34} />
            {order.countryFlag && <span class="cx-logo-flag-badge" aria-hidden="true">{order.countryFlag}</span>}
          </span>
          <span class="cx-otp-svc">
            {order.serviceName} · {order.countryName}
            {order.operator && order.operator !== 'any' ? ` · ${order.operator}` : ''}
          </span>
        </div>
        <div class="cx-actions">
          {isRent && <span class="badge badge-info">{L(lang, { fa: 'اجاره‌ای', en: 'Rental' })}</span>}
          <StatusBadge lang={lang} status={order.status} />
        </div>
      </header>

      <div class="cx-otp-field">
        <div class="cx-otp-label">
          {L(lang, { fa: 'شماره مجازی', en: 'Your number' })}
          {order.expiresAt ? (
            <span class="cx-muted"> · {L(lang, { fa: 'زمان باقی‌مانده', en: 'Time left' })}: <span class="num">{timeLeft(order.expiresAt, lang)}</span></span>
          ) : null}
        </div>
        <div class="cx-otp-row">
          <bdi class="cx-otp-phone num" dir="ltr">{phone}</bdi>
          <CopyButton text={phone} label={L(lang, { fa: 'کپی شماره', en: 'Copy number' })} />
        </div>
      </div>

      <div class={`cx-otp-code ${hasCode ? 'is-ready' : 'is-waiting'}`} aria-live="polite">
        {latest ? (
          <>
            <div>
              <div class="cx-otp-label">{L(lang, { fa: 'آخرین کد', en: 'Latest code' })}</div>
              <bdi class="cx-otp-digits mono" dir="ltr">{latest}</bdi>
            </div>
            <CopyButton showLabel text={latest} label={L(lang, { fa: 'کپی کد', en: 'Copy code' })} />
          </>
        ) : (
          <div class="cx-otp-wait">
            <SmsWaitArt size={40} />
            <span>
              {L(lang, {
                fa: 'شماره را در اپ وارد کن؛ کد به‌محض رسیدن اینجا نمایش داده می‌شود.',
                en: 'Enter the number in the app — the code appears here as soon as it arrives.',
              })}
            </span>
          </div>
        )}
      </div>

      {otps.length > 0 && (
        <div class="cx-sms-list">
          <div class="cx-otp-label">
            {L(lang, { fa: `همه پیامک‌ها (${otps.length})`, en: `All messages (${otps.length})` })}
          </div>
          <ul>
            {listed.map((m, i) => (
              <li key={m.id || i} class="cx-sms-item">
                <div class="cx-sms-top">
                  {m.code && <bdi class="num mono" dir="ltr">{m.code}</bdi>}
                  {m.from && <span class="cx-muted">{m.from}</span>}
                  {m.receivedAt && <span class="cx-muted num">{formatWhen(Math.floor(Date.parse(m.receivedAt) / 1000), lang)}</span>}
                </div>
                {m.text && <p class="cx-sms-text" dir="auto">{m.text}</p>}
              </li>
            ))}
          </ul>
          {otps.length > 3 && (
            <button type="button" class="btn btn-ghost btn-sm" onClick={() => setShowAll(!showAll)}>
              {showAll ? L(lang, { fa: 'نمایش کمتر', en: 'Show less' }) : L(lang, { fa: 'نمایش همه', en: 'Show all' })}
            </button>
          )}
        </div>
      )}

      {!isRent && (
        <ol class="cx-steps" aria-label={L(lang, { fa: 'مراحل', en: 'Progress' })}>
          {steps.map((s, i) => (
            <li key={s} class={i < step ? 'is-done' : i === step ? 'is-current' : ''} aria-current={i === step ? 'step' : undefined}>
              <span class="cx-step-dot" aria-hidden="true">{i < step ? <CheckIcon size={11} /> : null}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}

      <div class="cx-otp-foot">
        <span class="cx-otp-price num">
          {order.paymentMethod === 'points' ? `${order.pointsSpent} ${tr(lang, 'pts')}` : formatMoneyCents(order.retailCents, currency, afnPerUsd, lang)}
        </span>
        <div class="cx-actions">
          <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={checkVn}>
            <RefreshIcon size={14} />
            <span>{L(lang, { fa: 'بررسی پیامک', en: 'Check SMS' })}</span>
          </button>
          {can.replace && (
            <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={swap}>
              {L(lang, { fa: 'تعویض شماره', en: 'Swap number' })}
            </button>
          )}
          {can.resend && (
            <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={() => vnAction('resend')}>
              {L(lang, { fa: 'پیامک بعدی', en: 'Get another SMS' })}
            </button>
          )}
          {can.prolong && (
            <button type="button" class="btn btn-soft btn-sm" disabled={busy} onClick={() => setExtend('prolong')}>
              {L(lang, { fa: 'تمدید', en: 'Extend' })}
            </button>
          )}
          {can.finish && (
            <button type="button" class="btn btn-emerald btn-sm" disabled={busy} onClick={() => vnAction('finish')}>
              <CheckIcon size={14} />
              <span>{L(lang, { fa: 'تمام شد', en: 'Finish' })}</span>
            </button>
          )}
          {can.cancel && (
            <button type="button" class="btn btn-danger btn-sm" disabled={busy} onClick={() => vnAction('cancel')}>
              {L(lang, { fa: 'لغو و بازگشت وجه', en: 'Cancel & refund' })}
            </button>
          )}
        </div>
      </div>
      {can.cancel && !hasCode && (
        <p class="cx-otp-note">
          {L(lang, {
            fa: 'تا وقتی کدی نرسیده، لغو رایگان است و مبلغ کامل برمی‌گردد. اگر شماره کار نکرد، می‌توانی آن را رایگان عوض کنی.',
            en: 'Until a code arrives, cancelling is free and fully refunded. If the number doesn’t work, swap it for free.',
          })}
        </p>
      )}
      {isRent && can.cancel && hasCode && (
        <p class="cx-otp-note">
          {L(lang, { fa: 'اجاره را تا ۴۰ دقیقه اول می‌توانی لغو کنی و مبلغ کامل برمی‌گردد.', en: 'You can cancel a rental within its first 40 minutes for a full refund.' })}
        </p>
      )}
      {extend && <VnExtendSheet order={order} kind={extend} open onClose={() => setExtend(null)} />}
    </article>
  );
}

/** "Use again" button for a completed number in order history. */
export function VnReuseButton({ order }: { order: VnOrder }) {
  const { lang } = useStore();
  const [open, setOpen] = useState(false);
  if (!order.can?.reactivate) return null;
  return (
    <>
      <button type="button" class="btn btn-soft btn-sm" onClick={() => setOpen(true)}>
        {L(lang, { fa: 'استفاده دوباره', en: 'Use again' })}
      </button>
      {open && <VnExtendSheet order={order} kind="reactivate" open onClose={() => setOpen(false)} />}
    </>
  );
}
