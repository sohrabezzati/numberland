import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api/client';
import { useStore } from '../state/store';
import { formatMoneyCents, localizeError, L } from '../i18n';
import { CopyIcon, CheckIcon, CloseIcon, ClockIcon, AlertIcon } from './Icons';
import { haptic } from '../telegram';

export interface DepositOrderData {
  orderId: number;
  method: string;
  title: string;
  currency: string;
  network: string;
  amountCents: number;
  address: string;
  qrUrl: string | null;
  sessionMinutes: number;
  expiresAtMs: number;
  kabulDeadline: string;
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for webviews without the async Clipboard API.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/** Remaining time until `expiresAtMs`, ticking every second (null when no deadline). */
function useCountdown(expiresAtMs: number | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAtMs) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [expiresAtMs]);
  if (!expiresAtMs) return null;
  return Math.max(0, Math.floor((expiresAtMs - now) / 1000));
}

function fmtClock(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function PaymentSheet({
  order,
  onClose,
  onVerified,
}: {
  order: DepositOrderData | null;
  onClose: () => void;
  onVerified?: () => void;
}) {
  const { lang, currency, afnPerUsd, showToast, refreshBootstrap } = useStore();
  const [txId, setTxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState<'address' | 'amount' | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const remaining = useCountdown(order?.expiresAtMs);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  if (!order) return null;

  const isBinance = order.method === 'binance';
  const amountStr = (order.amountCents / 100).toFixed(2);

  const copy = async (what: 'address' | 'amount') => {
    const ok = await writeClipboard(what === 'address' ? order.address : amountStr);
    if (!ok) {
      showToast(L(lang, { fa: 'کپی نشد؛ لطفاً دستی کپی کنید', en: 'Couldn’t copy — please copy it manually' }), 'warning');
      return;
    }
    haptic('soft');
    setCopied(what);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(null), 1800);
  };

  const handleVerify = async (e: Event) => {
    e.preventDefault();
    if (!txId.trim()) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await api.post<{ status: string; reason: string; creditedCents?: number }>('/api/wallet/verify-order', {
        orderId: order.orderId,
        txId: txId.trim(),
      });
      await refreshBootstrap();
      setMsg({
        type: 'ok',
        text:
          res.status === 'approved'
            ? L(lang, { fa: 'موجودی کیف پول شما افزایش یافت.', en: 'Your wallet has been topped up.' })
            : L(lang, { fa: 'رسید ثبت شد و پس از بررسی، موجودی شما افزایش می‌یابد.', en: 'Receipt submitted — your balance will update after review.' }),
      });
      showToast(
        res.status === 'approved'
          ? L(lang, { fa: 'پرداخت تایید شد و موجودی افزایش یافت', en: 'Payment confirmed and credited' })
          : L(lang, { fa: 'رسید برای بررسی پشتیبانی ثبت شد', en: 'Sent for review by our team' })
      );
      setTxId('');
      onVerified?.();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: localizeError(err, lang).message });
    } finally {
      setSubmitting(false);
    }
  };

  const expired = remaining !== null && remaining <= 0;
  const urgent = remaining !== null && remaining > 0 && remaining <= 5 * 60;
  const copiedLabel = L(lang, { fa: 'کپی شد', en: 'Copied' });
  const copyLabel = L(lang, { fa: 'کپی', en: 'Copy' });

  const addressLabel = isBinance
    ? L(lang, { fa: 'شناسهٔ بایننس‌پی گیرنده (UID)', en: 'Recipient Binance Pay ID (UID)' })
    : L(lang, { fa: `آدرس کیف پول (${order.network})`, en: `Wallet address (${order.network})` });

  return (
    <section class="card pay-sheet" aria-labelledby="pay-sheet-title">
      <div class="pay-head">
        <div class="pay-head-title">
          <h2 id="pay-sheet-title" class="card-title">
            {order.title}
          </h2>
          <span class="meta">
            {L(lang, { fa: 'سفارش', en: 'Order' })} <span class="num">#{order.orderId}</span>
          </span>
        </div>
        <div class="row">
          {remaining !== null && (
            <span
              class={`pay-countdown ${expired ? 'is-expired' : urgent ? 'is-urgent' : ''}`}
              role="timer"
              aria-live="off"
              title={L(lang, { fa: 'زمان باقی‌مانده برای پرداخت', en: 'Time left to pay' })}
            >
              <ClockIcon size={14} />
              {expired ? (
                L(lang, { fa: 'منقضی شد', en: 'Expired' })
              ) : (
                <span class="num">{fmtClock(remaining)}</span>
              )}
            </span>
          )}
          <button type="button" class="icon-btn" onClick={onClose} aria-label={L(lang, { fa: 'بستن', en: 'Close' })}>
            <CloseIcon size={15} />
          </button>
        </div>
      </div>

      <div class="pay-body">
        {/* Amount + conversion breakdown */}
        <div class="pay-amount">
          <div class="pay-amount-main">
            <div class="grow">
              <span class="micro-label">
                {L(lang, { fa: 'دقیقاً این مبلغ را بفرستید', en: 'Send exactly' })}
              </span>
              <span class="pay-amount-val">
                {amountStr}
                <small>{order.currency}</small>
              </span>
            </div>
            <button
              type="button"
              class={`copy-btn ${copied === 'amount' ? 'is-copied' : ''}`}
              onClick={() => copy('amount')}
              aria-label={copied === 'amount' ? copiedLabel : `${copyLabel}: ${amountStr}`}
            >
              {copied === 'amount' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
              <span aria-live="polite">{copied === 'amount' ? copiedLabel : copyLabel}</span>
            </button>
          </div>
          <div class="kv-list">
            <div class="kv-row">
              <span>{L(lang, { fa: 'شبکه', en: 'Network' })}</span>
              <span class="num">{order.network}</span>
            </div>
            {currency !== 'USD' && (
              <div class="kv-row">
                <span>{L(lang, { fa: 'معادل', en: 'Equivalent' })}</span>
                <span class="num">≈ {formatMoneyCents(order.amountCents, currency, afnPerUsd, lang)}</span>
              </div>
            )}
            {order.kabulDeadline && (
              <div class="kv-row">
                <span>{L(lang, { fa: 'مهلت پرداخت (به وقت کابل)', en: 'Pay by (Kabul time)' })}</span>
                <span class="num">{order.kabulDeadline}</span>
              </div>
            )}
          </div>
        </div>

        {/* Step-by-step instructions */}
        <ol class="steps">
          <li>
            {isBinance
              ? L(lang, { fa: 'شناسهٔ بایننس‌پی زیر را کپی کنید.', en: 'Copy the Binance Pay ID below.' })
              : L(lang, { fa: 'آدرس کیف پول زیر را کپی کنید یا کیوآر کد را اسکن کنید.', en: 'Copy the wallet address below or scan the QR code.' })}
          </li>
          <li>
            {isBinance
              ? L(lang, { fa: `در اپ بایننس دقیقاً ${amountStr} ${order.currency} بفرستید.`, en: `In the Binance app, send exactly ${amountStr} ${order.currency}.` })
              : L(lang, { fa: `دقیقاً ${amountStr} ${order.currency} را فقط روی شبکه ${order.network} بفرستید.`, en: `Send exactly ${amountStr} ${order.currency}, on the ${order.network} network only.` })}
          </li>
          <li>
            {isBinance
              ? L(lang, { fa: 'شناسه سفارش (Order ID) پرداخت را پایین وارد کنید و «تایید پرداخت» را بزنید.', en: 'Paste the payment’s Order ID below and tap “Verify payment”.' })
              : L(lang, { fa: 'هش تراکنش (TxID) را پایین وارد کنید و «تایید پرداخت» را بزنید.', en: 'Paste the transaction hash (TxID) below and tap “Verify payment”.' })}
          </li>
        </ol>

        {order.qrUrl && (
          <img
            class="pay-qr"
            src={order.qrUrl}
            alt={L(lang, { fa: 'کیوآر کد پرداخت', en: 'Payment QR code' })}
            width={180}
            height={180}
          />
        )}

        <div class="field">
          <label id="pay-address-label">{addressLabel}</label>
          <div class="copy-field">
            <span class="copy-field-value">{order.address}</span>
            <button
              type="button"
              class={`copy-btn ${copied === 'address' ? 'is-copied' : ''}`}
              onClick={() => copy('address')}
              aria-label={copied === 'address' ? copiedLabel : `${copyLabel}: ${addressLabel}`}
            >
              {copied === 'address' ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
              <span aria-live="polite">{copied === 'address' ? copiedLabel : copyLabel}</span>
            </button>
          </div>
        </div>

        {!isBinance && (
          <div class="alert alert-warning">
            <AlertIcon size={15} />
            <span>
              {L(lang, {
                fa: `فقط از شبکه ${order.network} استفاده کنید؛ ارسال از شبکه دیگر ممکن است باعث از دست رفتن دارایی شود.`,
                en: `Use the ${order.network} network only — funds sent on another network may be lost.`,
              })}
            </span>
          </div>
        )}

        <form onSubmit={handleVerify} class="pay-form">
          <div class="field">
            <label for="pay-txid">
              {isBinance
                ? L(lang, { fa: 'شناسه سفارش بایننس (Order ID)', en: 'Binance Pay Order ID' })
                : L(lang, { fa: `هش تراکنش ${order.network} (TxID)`, en: `${order.network} transaction hash (TxID)` })}
            </label>
            <input
              id="pay-txid"
              class="input mono"
              dir="ltr"
              required
              autoComplete="off"
              spellcheck={false}
              placeholder={isBinance ? '2847192837461928' : '0x…'}
              value={txId}
              onInput={(e) => setTxId((e.target as HTMLInputElement).value)}
            />
          </div>

          {msg && (
            <div class={`alert ${msg.type === 'ok' ? 'alert-success' : 'alert-danger'}`} role={msg.type === 'ok' ? 'status' : 'alert'}>
              {msg.type === 'ok' ? <CheckIcon size={15} /> : <AlertIcon size={15} />}
              <span>{msg.text}</span>
            </div>
          )}

          <button type="submit" class="btn btn-primary btn-block btn-lg" disabled={submitting || !txId.trim()}>
            {submitting && <span class="spinner" aria-hidden="true" />}
            {submitting
              ? L(lang, { fa: 'در حال بررسی…', en: 'Verifying…' })
              : L(lang, { fa: 'تایید پرداخت', en: 'Verify payment' })}
          </button>
        </form>
      </div>
    </section>
  );
}
