import { db } from 'sdk';
import { eq } from 'sdk/db';
import { settings } from '../schema.js';
import { fetch } from './http.js';

async function getSetting(key) {
  const row = await db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? row.value : null;
}

/**
 * The bot's only gateway to money and orders: every wallet, purchase, deposit, referral and
 * profile operation is a call to the main Gelim server, authenticated as the bot
 * (`Authorization: Bot <token>`) acting for the Telegram user in `X-Telegram-User`.
 * Nothing about balances or orders is stored in tgcloud anymore.
 *
 * Configure once (never from chat):
 *   npx tgcloud run lib/setup_server '{ url: "https://gelim.example", token: "<BOT_API_TOKEN>" }'
 */

export class ServerApiError extends Error {
  constructor(message, status = 0, code = undefined) {
    super(message);
    this.name = 'ServerApiError';
    this.status = status;
    this.code = code;
  }
}

let cachedConfig = null;
async function config() {
  if (cachedConfig) return cachedConfig;
  const url = String((await getSetting('server_api_url')) || '').replace(/\/+$/, '');
  const token = String((await getSetting('server_api_token')) || '');
  if (!/^https?:\/\//.test(url) || !token) {
    throw new ServerApiError('Gelim server is not configured for this bot.', 503, 'SERVER_NOT_CONFIGURED');
  }
  cachedConfig = { url, token };
  return cachedConfig;
}

// Latest Telegram profile per user id (from the update being handled), so the server can keep
// names/usernames fresh. Calls made with only an id still work.
const profiles = new Map();
export function rememberTgUser(from) {
  if (!from?.id) return;
  profiles.set(Number(from.id), {
    id: Number(from.id),
    first_name: from.first_name,
    last_name: from.last_name,
    username: from.username,
    language_code: from.language_code,
  });
  if (profiles.size > 5000) profiles.delete(profiles.keys().next().value);
}

/**
 * Calls the main API as the given Telegram user. Returns parsed JSON; throws ServerApiError with
 * the server's `error` message and `code` (e.g. INSUFFICIENT_BALANCE) on non-2xx.
 */
export async function serverCall(tgUserId, method, path, body = undefined, { timeoutMs = 30000 } = {}) {
  const { url, token } = await config();
  const who = profiles.get(Number(tgUserId)) || { id: Number(tgUserId) };
  let res;
  try {
    res = await fetch(`${url}${path}`, {
      method,
      timeoutMs,
      headers: {
        Authorization: `Bot ${token}`,
        'X-Telegram-User': JSON.stringify(who),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ServerApiError('Gelim server is unreachable. Please try again in a moment.', 0, 'NETWORK');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new ServerApiError(String(data?.error || `Server error (${res.status})`), res.status, data?.code);
  }
  return data;
}

export const apiGet = (uid, path) => serverCall(uid, 'GET', path);
export const apiPost = (uid, path, body = {}) => serverCall(uid, 'POST', path, body);

/** Query string helper that skips empty values. */
export function qs(params) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** Profile, wallet, referral summary and payment options for chat screens. */
export function getMe(tgUserId) {
  return apiGet(tgUserId, '/api/bot/me');
}

/** Human message for a failed call, localized for the common codes when `t` is provided. */
export function apiErrorText(err, lang = 'en', t = null) {
  const code = err?.code;
  if (t) {
    const key = {
      INSUFFICIENT_BALANCE: 'api_err_insufficient_balance',
      INSUFFICIENT_POINTS: 'api_err_insufficient_points',
      RESTRICTED: 'api_err_restricted',
      NETWORK: 'api_err_network',
      SERVER_NOT_CONFIGURED: 'api_err_network',
    }[code];
    if (key) {
      const msg = t(lang, key);
      if (msg && msg !== key) return msg;
    }
  }
  return String(err?.message || 'Something went wrong.');
}

export function isInsufficientBalance(err) {
  return err?.code === 'INSUFFICIENT_BALANCE';
}
