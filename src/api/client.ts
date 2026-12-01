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

/** Inside Telegram (any client that hands us signed initData). */
export function getTelegramWebApp(): TgWebApp | null {
  const tg = rawWebApp();
  return tg && tg.initData ? tg : null;
}

export function isTelegramMiniApp(): boolean {
  return Boolean(getTelegramWebApp());
}

// ---- Mini App session: initData → /api/auth/telegram → bearer token (no cookies in Telegram's iframe)
const TOKEN_KEY = 'gelim_tg_token';
let tgToken: string | null = (() => {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
})();
let signingIn: Promise<string> | null = null;

export interface TelegramSignIn {
  token: string;
  isNew: boolean;
  startParam: string | null;
  user: unknown;
}

/** Signs in with the Mini App's verified initData. Concurrent callers share one request. */
export function telegramSignIn(): Promise<string> {
  if (signingIn) return signingIn;
  const tg = getTelegramWebApp();
  if (!tg?.initData) return Promise.reject(new ApiError('Telegram WebApp unavailable', 401, 'NO_INIT_DATA'));
  signingIn = (async () => {
    try {
      const res = await fetch('/api/auth/telegram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: tg.initData }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token) throw new ApiError(data?.error || `Sign-in failed (${res.status})`, res.status, data?.code);
      tgToken = String(data.token);
      try {
        sessionStorage.setItem(TOKEN_KEY, tgToken);
      } catch {
        /* storage may be blocked */
      }
      return tgToken;
    } finally {
      signingIn = null;
    }
  })();
  return signingIn;
}

async function request<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const inTg = isTelegramMiniApp();
  if (inTg && !tgToken) await telegramSignIn();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (inTg && tgToken) headers.Authorization = `Bearer ${tgToken}`;
  const res = await fetch(path, {
    method,
    credentials: inTg ? 'omit' : 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && inTg && !retried) {
    // Session expired or revoked: re-verify initData once and retry.
    tgToken = null;
    await telegramSignIn();
    return request<T>(method, path, body, true);
  }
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
