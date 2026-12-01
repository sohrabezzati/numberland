import crypto from 'node:crypto';
import { getSetting } from './store.js';
import { httpFetch } from './http.js';

/**
 * Telegram integration on the main server: Mini App initData verification, Login Widget
 * verification (website "Connect Telegram") and Bot API calls (push, Stars invoices/refunds).
 * The bot token comes from TELEGRAM_BOT_TOKEN (seeded into the encrypted `telegram_bot_token` setting).
 */
export function getBotToken(): string {
  return (getSetting('telegram_bot_token') || process.env.TELEGRAM_BOT_TOKEN || '').trim();
}

export interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  is_premium?: boolean;
}

export interface VerifiedInitData {
  user: TgUser;
  authDate: number;
  startParam: string | null;
  queryId: string | null;
}

const safeEqualHex = (a: string, b: string) => {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

/**
 * Verifies Mini App initData (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
 * secret = HMAC_SHA256(key="WebAppData", bot_token); hash = HMAC_SHA256(secret, data_check_string).
 * Rejects data older than `maxAgeSec`. Returns null when invalid.
 */
export function verifyInitData(raw: string, botToken = getBotToken(), maxAgeSec = 24 * 3600, nowSec = Math.floor(Date.now() / 1000)): VerifiedInitData | null {
  if (!raw || !botToken) return null;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return null;
  }
  const hash = params.get('hash') || '';
  if (!/^[0-9a-f]{64}$/i.test(hash)) return null;
  const pairs: string[] = [];
  for (const [k, v] of params.entries()) if (k !== 'hash') pairs.push(`${k}=${v}`);
  pairs.sort();
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = crypto.createHmac('sha256', secret).update(pairs.join('\n')).digest('hex');
  if (!safeEqualHex(expected, hash.toLowerCase())) return null;

  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate || nowSec - authDate > maxAgeSec || authDate - nowSec > 300) return null;
  let user: TgUser;
  try {
    user = JSON.parse(params.get('user') || 'null');
  } catch {
    return null;
  }
  if (!user || !Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0) return null;
  return { user: { ...user, id: Number(user.id) }, authDate, startParam: params.get('start_param'), queryId: params.get('query_id') };
}

/**
 * Verifies Telegram Login Widget data (https://core.telegram.org/widgets/login#checking-authorization):
 * secret = SHA256(bot_token); hash = HMAC_SHA256(secret, data_check_string).
 */
export function verifyLoginWidget(data: Record<string, unknown>, botToken = getBotToken(), maxAgeSec = 24 * 3600): TgUser | null {
  if (!botToken || !data || typeof data !== 'object') return null;
  const hash = String(data.hash || '');
  if (!/^[0-9a-f]{64}$/i.test(hash)) return null;
  const pairs = Object.entries(data)
    .filter(([k, v]) => k !== 'hash' && v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}=${v}`)
    .sort();
  const secret = crypto.createHash('sha256').update(botToken).digest();
  const expected = crypto.createHmac('sha256', secret).update(pairs.join('\n')).digest('hex');
  if (!safeEqualHex(expected, hash.toLowerCase())) return null;
  const authDate = Number(data.auth_date || 0);
  if (!authDate || Math.floor(Date.now() / 1000) - authDate > maxAgeSec) return null;
  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return {
    id,
    first_name: data.first_name ? String(data.first_name) : undefined,
    last_name: data.last_name ? String(data.last_name) : undefined,
    username: data.username ? String(data.username) : undefined,
    photo_url: data.photo_url ? String(data.photo_url) : undefined,
  };
}

export class BotApiError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly retryAfter: number | null = null,
  ) {
    super(message);
  }
}

/** Calls the Bot API and returns the unwrapped `result`; throws BotApiError. */
export async function botApi<T = unknown>(method: string, params: Record<string, unknown> = {}, token = getBotToken()): Promise<T> {
  if (!token) throw new BotApiError('Telegram bot token is not configured.', 0);
  let res: Response;
  try {
    res = await httpFetch(
      `https://api.telegram.org/bot${token}/${method}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
      { timeoutMs: 15_000, retries: 0 },
    );
  } catch (err) {
    throw new BotApiError((err as Error).message, 0);
  }
  const data = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string; error_code?: number; parameters?: { retry_after?: number } } | null;
  if (!data?.ok) {
    throw new BotApiError(String(data?.description || `Bot API HTTP ${res.status}`), Number(data?.error_code || res.status), data?.parameters?.retry_after ?? null);
  }
  return data.result as T;
}

/** Short HMAC used to sign Stars invoice payloads so they can't be altered client-side. */
export function signPayload(payload: string): string {
  const key = crypto.createHash('sha256').update(`gelim-payload:${getBotToken()}`).digest();
  return crypto.createHmac('sha256', key).update(payload).digest('base64url').slice(0, 12);
}

export function displayName(u: TgUser): string {
  return [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || (u.username ? `@${u.username}` : `Telegram ${u.id}`);
}
