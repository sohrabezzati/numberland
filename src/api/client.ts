export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

import { rawWebApp, type TgWebApp } from '../telegram';

export function getTelegramWebApp(): TgWebApp | null {
  const tg = rawWebApp();
  return tg && tg.initData && tg.Serverless ? tg : null;
}

export function isTelegramMiniApp(): boolean {
  return Boolean(getTelegramWebApp());
}

function callTgEndpoint<T>(name: string, input: Record<string, unknown>): Promise<T> {
  const tg = getTelegramWebApp();
  if (!tg?.Serverless) return Promise.reject(new ApiError('Telegram WebApp unavailable', 500));
  return new Promise<T>((resolve, reject) => {
    tg.Serverless!.call(name, input, (err, result) => {
      if (err) {
        reject(new ApiError(err.message || 'Endpoint error', 400, err.parameters?.code || err.type));
      } else {
        resolve(result as T);
      }
    });
  });
}

function parseQuery(path: string): Record<string, unknown> {
  const idx = path.indexOf('?');
  if (idx === -1) return {};
  const out: Record<string, unknown> = {};
  const sp = new URLSearchParams(path.slice(idx + 1));
  for (const [k, v] of sp.entries()) out[k] = v;
  return out;
}

async function callTelegramBridge<T>(method: string, path: string, body?: unknown): Promise<T> {
  const clean = path.split('?')[0];
  const qs = parseQuery(path);
  const payload = { ...qs, ...((body && typeof body === 'object' ? body : {}) as Record<string, unknown>) };

  if (clean === '/api/bootstrap') {
    const raw = await callTgEndpoint<Record<string, unknown>>('getBootstrap', {});
    const u = (raw.user as Record<string, unknown>) || {};
    return {
      ...raw,
      user: {
        id: Number(u.id || 0),
        email: null,
        phone: null,
        name: String(u.firstName || u.username || 'Telegram User'),
        role: u.isOwner ? 'owner' : 'user',
        status: 'active',
        referralCode: String((raw.referral as Record<string, unknown>)?.inviteLink || ''),
        lang: (raw.lang as string) || 'fa',
        currency: (raw.currency as string) === 'AFN' ? 'AFN' : 'USD',
        emailVerified: true,
        createdAt: 0,
      },
      notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
      featuredPromo: raw.featuredPromo || null,
    } as T;
  }

  if (clean === '/api/auth/me') {
    const boot = await callTelegramBridge<{ user: unknown }>('GET', '/api/bootstrap');
    return { user: boot.user } as T;
  }
  if (clean === '/api/prefs') {
    if (payload.lang) await callTgEndpoint('setLanguage', { lang: payload.lang });
    if (payload.currency) await callTgEndpoint('setCurrency', { currency: payload.currency });
    return { ok: true } as T;
  }
  if (clean === '/api/smm/catalog') return callTgEndpoint<T>('getSmmCatalog', payload);
  if (clean === '/api/smm/buy') return callTgEndpoint<T>('buySmmService', payload);
  if (clean === '/api/smm/status') return callTgEndpoint<T>('checkSmmOrder', payload);
  if (clean === '/api/smm/manage') return callTgEndpoint<T>('manageSmmOrder', payload);
  if (clean === '/api/digital/catalog') return callTgEndpoint<T>('getDigitalCatalog', payload);
  if (clean === '/api/digital/buy') return callTgEndpoint<T>('buyDigitalProduct', payload);
  if (clean === '/api/digital/status') return callTgEndpoint<T>('checkDigitalOrder', payload);
  if (clean === '/api/numbers/prices') return callTgEndpoint<T>('getServicePrices', payload);
  if (clean === '/api/numbers/buy') return callTgEndpoint<T>('buyNumber', payload);
  if (clean === '/api/numbers/status') return callTgEndpoint<T>('checkStatus', payload);
  if (clean === '/api/numbers/action') return callTgEndpoint<T>('setActivationStatus', payload);
  if (clean === '/api/wallet/deposit-order') return callTgEndpoint<T>('createPaymentOrder', payload);
  if (clean === '/api/wallet/verify-order') return callTgEndpoint<T>('verifyPaymentOrder', payload);
  if (clean === '/api/wallet/hesab-session') return callTgEndpoint<T>('createHesabSession', payload);
  if (clean === '/api/wallet/hesab-verify') return callTgEndpoint<T>('verifyHesabPayment', payload);
  if (clean === '/api/wallet/stars-invoice') return callTgEndpoint<T>('createStarsInvoice', payload);
  if (clean === '/api/promos/redeem') return callTgEndpoint<T>('redeemPromo', payload);
  if (clean === '/api/notifications/read') return callTgEndpoint<T>('markNotificationsRead', {});
  if (clean === '/api/auth/logout' || clean === '/api/auth/account') {
    // Telegram sessions are tied to the Telegram account; there is nothing to log out of or delete here.
    throw new ApiError('This action is not available inside Telegram.', 400, 'NOT_AVAILABLE_IN_TELEGRAM');
  }
  if (clean === '/api/auth/sessions') {
    return {
      sessions: [{ id: 'telegram', userAgent: 'Telegram Mini App', ip: 'Telegram', createdAt: 0, current: true }],
    } as T;
  }

  // Admin Console routes bridged to tgcloud/endpoints/adminAction.js
  if (clean === '/api/admin/overview') return callTgEndpoint<T>('adminAction', { action: 'overview' });
  if (clean === '/api/admin/deposits') return callTgEndpoint<T>('adminAction', { action: 'deposits', ...payload });
  if (/^\/api\/admin\/deposits\/\d+\/resolve$/.test(clean)) {
    const id = Number(clean.split('/')[4]);
    return callTgEndpoint<T>('adminAction', { action: 'resolve_deposit', id, decision: payload.action });
  }
  if (clean === '/api/admin/orders') return callTgEndpoint<T>('adminAction', { action: 'orders', ...payload });
  if (clean === '/api/admin/orders/refund') return callTgEndpoint<T>('adminAction', { action: 'order_refund', ...payload });
  if (clean === '/api/admin/orders/status') return callTgEndpoint<T>('adminAction', { action: 'order_set_status', ...payload });
  if (clean === '/api/admin/users') return callTgEndpoint<T>('adminAction', { action: 'users', ...payload });
  if (/^\/api\/admin\/users\/\d+\/adjust$/.test(clean)) {
    const targetId = Number(clean.split('/')[4]);
    return callTgEndpoint<T>('adminAction', { action: 'adjust_user', targetId, ...payload });
  }
  if (/^\/api\/admin\/users\/\d+\/status$/.test(clean)) {
    const targetId = Number(clean.split('/')[4]);
    return callTgEndpoint<T>('adminAction', { action: 'set_user_status', targetId, ...payload });
  }
  if (clean === '/api/admin/promos' && method === 'GET') return callTgEndpoint<T>('adminAction', { action: 'promos_list' });
  if (clean === '/api/admin/promos' && method === 'POST') return callTgEndpoint<T>('adminAction', { action: 'promos_create', ...payload });
  if (/^\/api\/admin\/promos\/\d+$/.test(clean) && method === 'PATCH') {
    const id = Number(clean.split('/')[4]);
    return callTgEndpoint<T>('adminAction', { action: 'promos_patch', id, ...payload });
  }
  if (/^\/api\/admin\/promos\/\d+$/.test(clean) && method === 'DELETE') {
    const id = Number(clean.split('/')[4]);
    return callTgEndpoint<T>('adminAction', { action: 'promos_delete', id });
  }
  if (clean === '/api/admin/settings' && method === 'GET') return callTgEndpoint<T>('adminAction', { action: 'settings_get' });
  if (clean === '/api/admin/settings' && method === 'POST') return callTgEndpoint<T>('adminAction', { action: 'settings_save', ...payload });
  if (clean === '/api/admin/sync-smm') return callTgEndpoint<T>('adminAction', { action: 'sync_smm' });
  if (clean === '/api/admin/broadcast') return callTgEndpoint<T>('adminAction', { action: 'broadcast', ...payload });

  throw new ApiError(`Unsupported Telegram endpoint: ${method} ${clean}`, 400);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (isTelegramMiniApp()) {
    return callTelegramBridge<T>(method, path, body);
  }
  const res = await fetch(path, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.code);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  del: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
};
