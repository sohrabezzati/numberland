import { useState } from 'preact/hooks';
import { api } from '../api/client';
import { useStore } from '../state/store';
import { formatMoneyCents } from '../i18n';
import { CopyIcon, CheckIcon, CloseIcon } from './Icons';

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
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!order) return null;

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(order.address);
      setCopied(true);
      showToast(lang === 'fa' ? 'آدرس کپی شد' : 'Address copied');
      setTimeout(() => setCopied(false), 1800);
    } catch {}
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
      setMsg({ type: 'ok', text: res.reason || (res.status === 'approved' ? 'Credited!' : 'Submitted for review.') });
      showToast(
        res.status === 'approved'
          ? lang === 'fa'
            ? 'پرداخت تایید و کیف پول شارژ شد'
            : 'Payment verified & credited!'
          : lang === 'fa'
            ? 'رسید برای بررسی ادمین ثبت شد'
            : 'Submitted for admin review'
      );
      setTxId('');
      onVerified?.();
    } catch (err: unknown) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Verification failed' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section class="card" style={{ marginTop: '16px', borderColor: 'var(--sky-200)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>
          {order.title} · #{order.orderId}
        </h2>
        <button type="button" class="icon-btn" onClick={onClose} aria-label="Close">
          <CloseIcon size={15} />
        </button>
      </div>
      <div class="list-stack" style={{ gap: '14px' }}>
        <div class="item-row" style={{ background: 'var(--sky-50)', borderColor: 'var(--sky-200)' }}>
          <div>
            <div style={{ fontSize: '11.5px', color: 'var(--ink-3)', fontWeight: 700 }}>
              {lang === 'fa' ? 'مبلغ قابل پرداخت' : 'Exact Amount to Send'}
            </div>
            <div style={{ fontSize: '20px', fontWeight: 900, color: 'var(--sky-600)' }}>
              ${(order.amountCents / 100).toFixed(2)} {order.currency}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--ink-2)' }}>
              ≈ {formatMoneyCents(order.amountCents, currency, afnPerUsd, lang)} · {order.network}
            </div>
          </div>
          <div style={{ textAlign: 'end', fontSize: '11.5px', color: 'var(--ink-2)' }}>
            <div>{lang === 'fa' ? 'مهلت پرداخت (کابل)' : 'Deadline (Kabul)'}</div>
            <strong dir="ltr">{order.kabulDeadline}</strong>
          </div>
        </div>

        {order.qrUrl && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <img
              src={order.qrUrl}
              alt="Payment QR"
              width={180}
              height={180}
              style={{ borderRadius: '14px', border: '1px solid var(--hairline)', background: '#fff', padding: '8px' }}
            />
          </div>
        )}

        <div class="field" style={{ marginBottom: 0 }}>
          <label>{order.method === 'binance' ? 'Binance Pay UID' : `${order.network} Address`}</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input class="input" dir="ltr" readOnly value={order.address} />
            <button type="button" class="btn btn-soft" onClick={copyAddress}>
              {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
            </button>
          </div>
        </div>

        <form onSubmit={handleVerify} class="list-stack" style={{ gap: '10px' }}>
          <div class="field" style={{ marginBottom: 0 }}>
            <label>
              {order.method === 'binance'
                ? lang === 'fa'
                  ? 'شناسه سفارش بایننس (Order ID)'
                  : 'Binance Pay Order ID'
                : lang === 'fa'
                  ? 'هش تراکنش (TxID / Hash)'
                  : 'BEP20 Transaction Hash (TxID)'}
            </label>
            <input
              class="input"
              dir="ltr"
              required
              placeholder={order.method === 'binance' ? 'e.g. 2847192837461928' : '0x...'}
              value={txId}
              onInput={(e) => setTxId((e.target as HTMLInputElement).value)}
            />
          </div>

          {msg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                fontSize: '12.5px',
                fontWeight: 700,
                background: msg.type === 'ok' ? 'var(--emerald-soft)' : 'var(--danger-soft)',
                color: msg.type === 'ok' ? 'var(--emerald)' : 'var(--danger)',
              }}
            >
              {msg.text}
            </div>
          )}

          <button type="submit" class="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
            {submitting
              ? lang === 'fa'
                ? 'در حال بررسی…'
                : 'Verifying…'
              : lang === 'fa'
                ? 'تایید و شارژ خودکار'
                : 'Verify & Credit Automatically'}
          </button>
        </form>
      </div>
    </section>
  );
}

