import { fetch } from './http.js';

export const DEFAULT_HESABPAY_BASE_URL = 'https://api.hesab.com';

export function createHesabPayClient(apiKey, baseUrl = DEFAULT_HESABPAY_BASE_URL) {
  const key = String(apiKey || '').trim();
  const base = String(baseUrl || DEFAULT_HESABPAY_BASE_URL).replace(/\/+$/, '');

  const headers = {
    Authorization: `API-KEY ${key}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  return {
    async createSession({ orderId, amountAfn, title, successUrl, failureUrl }) {
      const price = Math.round(Number(amountAfn) * 100) / 100;
      if (!Number.isFinite(price) || price <= 0 || price > 999999.99) {
        return { ok: false, status: 400, error: 'Amount must be between 1 and 999,999.99 AFN.' };
      }

      const payload = {
        items: [
          {
            id: `dep-${orderId}`.slice(0, 50),
            name: String(title || `YekTap Wallet Top-Up #${orderId}`).slice(0, 500),
            price,
          },
        ],
        user_id: `dep_${orderId}`.slice(0, 50),
      };
      if (successUrl) payload.redirect_success_url = successUrl;
      if (failureUrl) payload.redirect_failure_url = failureUrl;

      let res;
      try {
        res = await fetch(`${base}/api/v1/payment/create-session`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
      } catch (err) {
        return { ok: false, status: 0, error: `HesabPay unreachable: ${err && err.message}` };
      }
      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch {}
      if (!res.ok || !data?.success || !data?.url) {
        return { ok: false, status: res.status, error: String(data?.message || data?.error || `HesabPay HTTP ${res.status}`) };
      }
      return {
        ok: true,
        sessionId: String(data.session_id || ''),
        url: String(data.url),
        expiresAt: data.expires_at ? String(data.expires_at) : null,
      };
    },

    async getTransactionDetail(transactionId) {
      const id = String(transactionId || '').trim();
      if (!id) return { ok: false, status: 400, error: 'Transaction ID is required.' };
      let res;
      try {
        res = await fetch(`${base}/api/v1/hesab/get/transaction-detail/${encodeURIComponent(id)}`, {
          method: 'GET',
          headers: { Authorization: `API-KEY ${key}`, Accept: 'application/json' },
        });
      } catch (err) {
        return { ok: false, status: 0, error: `HesabPay unreachable: ${err && err.message}` };
      }
      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch {}
      if (!res.ok || !data?.success || !data?.data) {
        return { ok: false, status: res.status, error: String(data?.message || data?.error || 'Transaction not found on HesabPay.') };
      }
      const d = data.data;
      return {
        ok: true,
        transactionId: String(d.hesab_transaction_id || id),
        status: String(d.status || '').toLowerCase(),
        amountAfn: Number.isFinite(Number(d.amount)) ? Number(d.amount) : 0,
        transactionDate: d.transaction_date ? String(d.transaction_date) : null,
        toAccount: d.to_account_number ? String(d.to_account_number) : null,
      };
    },
  };
}

