export const DEFAULT_HESABPAY_BASE_URL = 'https://api.hesab.com';

export interface HesabSessionResult {
  ok: true;
  sessionId: string;
  url: string;
  expiresAt: string | null;
}

export interface HesabErrorResult {
  ok: false;
  status: number;
  error: string;
}

export function createHesabPayClient(apiKey: string, baseUrl = DEFAULT_HESABPAY_BASE_URL) {
  const key = String(apiKey || '').trim();
  const base = String(baseUrl || DEFAULT_HESABPAY_BASE_URL).replace(/\/+$/, '');

  const headers = {
    Authorization: `API-KEY ${key}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  return {
    async createSession(input: {
      orderId: number | string;
      amountAfn: number;
      title: string;
      email?: string | null;
      successUrl?: string;
      failureUrl?: string;
    }): Promise<HesabSessionResult | HesabErrorResult> {
      const price = Math.round(Number(input.amountAfn) * 100) / 100;
      if (!Number.isFinite(price) || price <= 0 || price > 999999.99) {
        return { ok: false, status: 400, error: 'Amount must be between 1 and 999,999.99 AFN.' };
      }

      const payload: Record<string, unknown> = {
        items: [
          {
            id: `dep-${input.orderId}`.slice(0, 50),
            name: String(input.title || `YekTap Wallet Top-Up #${input.orderId}`).slice(0, 500),
            price,
          },
        ],
        user_id: `dep_${input.orderId}`.slice(0, 50),
      };
      if (input.email) payload.email = input.email;
      if (input.successUrl) payload.redirect_success_url = input.successUrl;
      if (input.failureUrl) payload.redirect_failure_url = input.failureUrl;

      const res = await fetch(`${base}/api/v1/payment/create-session`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(25000),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || !data?.success || !data?.url) {
        return {
          ok: false,
          status: res.status,
          error: String(data?.message || data?.error || `HesabPay HTTP ${res.status}`),
        };
      }
      return {
        ok: true,
        sessionId: String(data.session_id || ''),
        url: String(data.url),
        expiresAt: data.expires_at ? String(data.expires_at) : null,
      };
    },

    async getTransactionDetail(transactionId: string) {
      const id = String(transactionId || '').trim();
      if (!id) return { ok: false as const, status: 400, error: 'Transaction ID is required.' };
      const res = await fetch(`${base}/api/v1/hesab/get/transaction-detail/${encodeURIComponent(id)}`, {
        method: 'GET',
        headers: { Authorization: `API-KEY ${key}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || !data?.success || !data?.data) {
        return {
          ok: false as const,
          status: res.status,
          error: String(data?.message || data?.error || 'Transaction not found on HesabPay.'),
        };
      }
      const d = data.data as Record<string, unknown>;
      const statusStr = String(d.status || '').toLowerCase();
      const amountAfn = Number(d.amount ?? 0);
      return {
        ok: true as const,
        transactionId: String(d.hesab_transaction_id || id),
        fromAccount: d.from_account_number ? String(d.from_account_number) : null,
        toAccount: d.to_account_number ? String(d.to_account_number) : null,
        status: statusStr,
        amountAfn: Number.isFinite(amountAfn) ? amountAfn : 0,
        transactionDate: d.transaction_date ? String(d.transaction_date) : null,
      };
    },

    async verifyWebhookSignature(signature: string, timestamp: string) {
      if (!signature || !timestamp) return false;
      try {
        const res = await fetch(`${base}/api/v1/hesab/webhooks/verify-signature`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ signature: String(signature), timestamp: String(timestamp) }),
          signal: AbortSignal.timeout(10000),
        });
        const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        return res.ok && data?.success === true;
      } catch {
        return false;
      }
    },
  };
}

