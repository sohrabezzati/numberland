import crypto from 'node:crypto';

export interface PaymentMethodMeta {
  id: 'binance' | 'usdt_bep20' | 'usdc_bep20';
  title: string;
  currency: string;
  network: string;
  tokenContract?: string;
  hasQr: boolean;
  sessionMinutes: number;
}

export const PAYMENT_METHODS: Record<string, PaymentMethodMeta> = {
  binance: {
    id: 'binance',
    title: 'Binance Pay',
    currency: 'USD',
    network: 'Binance Pay',
    hasQr: false,
    sessionMinutes: 15,
  },
  usdt_bep20: {
    id: 'usdt_bep20',
    title: 'USDT (BEP20)',
    currency: 'USDT',
    network: 'BEP20 (BSC)',
    tokenContract: '0x55d398326f99059ff775485246999027b3197955',
    hasQr: true,
    sessionMinutes: 10,
  },
  usdc_bep20: {
    id: 'usdc_bep20',
    title: 'USDC (BEP20)',
    currency: 'USDC',
    network: 'BEP20 (BSC)',
    tokenContract: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    hasQr: true,
    sessionMinutes: 10,
  },
};

const BSC_RPC_URLS = [
  'https://bsc-dataseed.binance.org/',
  'https://bsc-dataseed1.defibit.io/',
  'https://bsc-dataseed1.ninicoin.io/',
];

const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export function formatKabulTime(date: Date | number): string {
  const d = date instanceof Date ? date : new Date(date);
  const kd = new Date(d.getTime() + (4 * 60 + 30) * 60 * 1000);
  return `${String(kd.getUTCHours()).padStart(2, '0')}:${String(kd.getUTCMinutes()).padStart(2, '0')}`;
}

export function buildQrImageUrl(address: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(address.trim())}`;
}

export function extractTxId(rawText: string, method: string): string | null {
  const text = String(rawText || '').trim();
  if (method === 'usdt_bep20' || method === 'usdc_bep20') {
    const m = text.match(/0x[a-fA-F0-9]{64}/);
    return m ? m[0].toLowerCase() : null;
  }
  if (method === 'binance') {
    const digits = text.match(/\b\d{10,32}\b/);
    if (digits) return digits[0];
    const token = text.match(/[A-Za-z0-9_-]{8,40}/);
    return token ? token[0] : null;
  }
  return text.slice(0, 120) || null;
}

async function rpcCallBsc(method: string, params: unknown[]) {
  let lastErr: unknown = null;
  for (const url of BSC_RPC_URLS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { result?: unknown };
      if (json && json.result !== undefined) return json.result;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

export interface VerifyResult {
  verified: boolean;
  needsReview: boolean;
  reason: string;
  paidCents?: number;
}

export async function verifyBep20Transfer(opts: {
  txHash: string;
  expectedAddress: string;
  expectedCents: number;
  method: string;
}): Promise<VerifyResult> {
  const meta = PAYMENT_METHODS[opts.method];
  if (!meta?.tokenContract) return { verified: false, needsReview: true, reason: 'Unsupported BEP20 method.' };
  if (!opts.expectedAddress) return { verified: false, needsReview: true, reason: 'BEP20 wallet not configured.' };
  if (!/^0x[a-fA-F0-9]{64}$/.test(opts.txHash)) {
    return { verified: false, needsReview: false, reason: 'Invalid BEP20 TxID (expected 0x + 64 hex chars).' };
  }

  let receipt: { status?: string; logs?: Array<{ address?: string; topics?: string[]; data?: string }> } | null;
  try {
    receipt = (await rpcCallBsc('eth_getTransactionReceipt', [opts.txHash])) as typeof receipt;
  } catch (err) {
    return { verified: false, needsReview: true, reason: `BSC RPC unreachable (${(err as Error).message}). Sent for review.` };
  }

  if (!receipt) return { verified: false, needsReview: false, reason: 'Transaction not confirmed yet. Wait 15-30s and retry.' };
  if (receipt.status !== '0x1') return { verified: false, needsReview: false, reason: 'Transaction failed on-chain.' };

  const targetAddr = opts.expectedAddress.toLowerCase();
  const targetToken = meta.tokenContract.toLowerCase();
  let matchedWei = 0n;

  for (const log of receipt.logs || []) {
    if (!log?.address || !Array.isArray(log.topics) || log.topics.length < 3) continue;
    if (log.address.toLowerCase() !== targetToken) continue;
    if (log.topics[0].toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
    const toAddr = '0x' + log.topics[2].slice(-40).toLowerCase();
    if (toAddr !== targetAddr) continue;
    try {
      matchedWei += BigInt(log.data || '0x0');
    } catch {}
  }

  if (matchedWei <= 0n) {
    return { verified: false, needsReview: false, reason: `No ${meta.currency} (BEP20) transfer to our wallet found in this TxID.` };
  }

  const paidCents = Number(matchedWei / 10000000000000000n);
  if (paidCents + 1 < opts.expectedCents) {
    return {
      verified: false,
      needsReview: true,
      paidCents,
      reason: `Received $${(paidCents / 100).toFixed(2)} ${meta.currency}, less than expected $${(opts.expectedCents / 100).toFixed(2)}. Sent for admin review.`,
    };
  }
  return { verified: true, needsReview: false, paidCents, reason: `Confirmed on-chain (${(paidCents / 100).toFixed(2)} ${meta.currency}).` };
}

export async function verifyBinancePayOrder(opts: {
  orderId: string;
  expectedCents: number;
  apiKey: string;
  apiSecret: string;
}): Promise<VerifyResult> {
  if (!opts.apiKey || !opts.apiSecret) {
    return { verified: false, needsReview: true, reason: 'Submitted for fast admin review.' };
  }
  try {
    const query = `limit=50&timestamp=${Date.now()}`;
    const sig = crypto.createHmac('sha256', opts.apiSecret).update(query).digest('hex');
    const res = await fetch(`https://api.binance.com/sapi/v1/pay/transactions?${query}&signature=${sig}`, {
      headers: { 'X-MBX-APIKEY': opts.apiKey },
    });
    if (!res.ok) return { verified: false, needsReview: true, reason: `Binance API HTTP ${res.status}. Sent for review.` };
    const json = (await res.json()) as { data?: Array<{ orderId?: string; transactionId?: string; currency?: string; amount?: string | number }> };
    const match = (json.data || []).find(
      (tx) => String(tx.orderId || '') === opts.orderId || String(tx.transactionId || '') === opts.orderId
    );
    if (!match) return { verified: false, needsReview: false, reason: 'Binance Pay Order ID not found yet. Retry shortly.' };

    const currency = String(match.currency || '').toUpperCase();
    const amount = Number(match.amount || 0);
    if (!['USDT', 'USDC', 'USD', 'BUSD', 'FDUSD'].includes(currency) || amount <= 0) {
      return { verified: false, needsReview: true, reason: `Received ${amount} ${currency}. Sent for review.` };
    }
    const paidCents = Math.round(amount * 100);
    if (paidCents + 1 < opts.expectedCents) {
      return { verified: false, needsReview: true, paidCents, reason: `Paid $${(paidCents / 100).toFixed(2)} < expected. Sent for review.` };
    }
    return { verified: true, needsReview: false, paidCents, reason: `Verified via Binance Pay ($${(paidCents / 100).toFixed(2)}).` };
  } catch (err) {
    return { verified: false, needsReview: true, reason: `Binance check fallback (${(err as Error).message}). Sent for review.` };
  }
}

