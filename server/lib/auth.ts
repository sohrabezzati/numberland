import crypto from 'node:crypto';
import type { Context, Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { db } from '../db/index.js';

export const SESSION_COOKIE = 'yektap_session';

export interface AuthUser {
  id: number;
  email: string | null;
  phone: string | null;
  name: string;
  role: 'owner' | 'admin' | 'user';
  status: 'active' | 'blocked';
  referralCode: string;
  lang: string;
  currency: 'USD' | 'AFN';
  emailVerified: boolean;
  createdAt: number;
  telegramId?: number | null;
  telegramUsername?: string | null;
  authKind?: 'password' | 'google' | 'telegram';
  /** False for Telegram-created accounts until they set a web password. */
  hasPassword?: boolean;
}

/** How the current request authenticated (cookie, Mini App bearer token, or the bot service). */
export type AuthChannel = 'web' | 'miniapp' | 'bot';
export const channelSource = (ch: AuthChannel | undefined) => (ch === 'bot' ? 'bot' : ch === 'miniapp' ? 'miniapp' : 'web');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = String(stored || '').split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateReferralCode(): string {
  return 'YK' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

export function createSession(
  c: Context,
  userId: number,
  rememberMe = true
): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const ttlSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSec;
  const ua = (c.req.header('user-agent') || '').slice(0, 200);
  const ip =
    (c.req.header('x-forwarded-for') || '').split(',')[0].trim() ||
    c.req.header('x-real-ip') ||
    'local';

  db.prepare(
    'INSERT INTO sessions (token, user_id, user_agent, ip, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).run(token, userId, ua, ip, expiresAt);

  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    maxAge: ttlSec,
  });

  return { token, expiresAt };
}

export function clearSession(c: Context) {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
}

function mapUserRow(row: Record<string, unknown>): AuthUser {
  return {
    id: Number(row.id),
    email: row.email ? String(row.email) : null,
    phone: row.phone ? String(row.phone) : null,
    name: String(row.name || ''),
    role: (row.role as AuthUser['role']) || 'user',
    status: (row.status as AuthUser['status']) || 'active',
    referralCode: String(row.referral_code || ''),
    lang: String(row.lang || 'fa'),
    currency: row.currency === 'USD' ? 'USD' : 'AFN',
    emailVerified: Boolean(row.email_verified),
    createdAt: Number(row.created_at || 0),
    telegramId: row.telegram_id ? Number(row.telegram_id) : null,
    telegramUsername: row.telegram_username ? String(row.telegram_username) : null,
    hasPassword: row.has_password === undefined ? true : Boolean(row.has_password),
    authKind: row.auth_kind === 'telegram' || row.auth_kind === 'google' ? (row.auth_kind as 'telegram' | 'google') : 'password',
  };
}

const USER_COLS = `u.id, u.email, u.phone, u.name, u.role, u.status, u.referral_code, u.lang, u.currency,
  u.email_verified, u.created_at, u.telegram_id, u.telegram_username, u.auth_kind,
  (u.auth_kind <> 'telegram' OR EXISTS (SELECT 1 FROM user_settings us WHERE us.user_id = u.id AND us.key = 'password_set')) AS has_password`;

/** Session without a cookie (Mini App): the client keeps the token and sends `Authorization: Bearer`. */
export function createTokenSession(c: Context, userId: number, ttlSec = 7 * 24 * 3600): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSec;
  const ua = (c.req.header('user-agent') || '').slice(0, 200);
  const ip = (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || c.req.header('x-real-ip') || 'local';
  db.prepare('INSERT INTO sessions (token, user_id, user_agent, ip, expires_at) VALUES (?, ?, ?, ?, ?)').run(token, userId, `[miniapp] ${ua}`.slice(0, 200), ip, expiresAt);
  return { token, expiresAt };
}

type BotResolver = (c: Context) => AuthUser | null;
let botResolver: BotResolver | null = null;
/** Registered by the bot module: resolves `Authorization: Bot <token>` + X-Telegram-User to a user. */
export function setBotResolver(fn: BotResolver) {
  botResolver = fn;
}

export function getUserById(userId: number): AuthUser | null {
  const row = db
    .prepare(
      `SELECT ${USER_COLS} FROM users u WHERE u.id = ?`
    )
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapUserRow(row) : null;
}

export function getSessionUser(c: Context): { user: AuthUser; token: string; channel: AuthChannel } | null {
  const authz = c.req.header('authorization') || '';
  if (/^Bot\s+/i.test(authz)) {
    const user = botResolver?.(c) ?? null;
    return user ? { user, token: '', channel: 'bot' } : null;
  }
  const bearer = /^Bearer\s+([0-9a-f]{64})$/i.exec(authz)?.[1];
  const token = bearer || getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const now = Math.floor(Date.now() / 1000);
  const row = db
    .prepare(
      `SELECT ${USER_COLS}
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, now) as Record<string, unknown> | undefined;
  if (!row) return null;
  return { user: mapUserRow(row), token, channel: bearer ? 'miniapp' : 'web' };
}

export async function requireAuth(c: Context, next: Next) {
  const session = getSessionUser(c);
  if (!session) {
    return c.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  }
  if (session.user.status === 'blocked') {
    return c.json({ error: 'Your account is restricted.', code: 'RESTRICTED' }, 403);
  }
  c.set('user', session.user);
  c.set('sessionToken', session.token);
  c.set('authChannel', session.channel);
  await next();
}


// Simple fixed-window in-memory rate limiter for auth & promo endpoints
// shortcut: in-memory map, move to Redis if running multi-instance horizontal pods
const hits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return async (c: Context, next: Next) => {
    const ip = (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || 'local';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const cur = hits.get(key);
    if (!cur || cur.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
    } else if (cur.count >= maxRequests) {
      return c.json({ error: 'Too many requests. Please try again shortly.', code: 'RATE_LIMITED' }, 429);
    } else {
      cur.count += 1;
    }
    await next();
  };
}

