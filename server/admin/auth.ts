import crypto from 'node:crypto';
import type { Context, Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { db } from '../db/index.js';
import { type AuthUser, getUserById, hashPassword, verifyPassword } from '../lib/auth.js';
import { decryptSecret, encryptSecret } from '../lib/secrets.js';
import { audit } from '../lib/audit.js';
import { generateSecret, otpauthUri, verifyTotp } from './totp.js';

/**
 * Admin authentication — fully separate from storefront sessions:
 *  - own cookie (gelim_admin), host-only, HttpOnly, SameSite=Strict, Secure on https
 *  - own table (admin_sessions), token stored as SHA-256 only
 *  - 8 h idle / 24 h absolute lifetime
 *  - TOTP second factor: required for the owner, optional for staff
 *  - CSRF: every mutation needs X-Gelim-Admin: 1 and a matching Origin
 */
export const ADMIN_COOKIE = 'gelim_admin';
const IDLE_SEC = 8 * 3600;
const MAX_SEC = 24 * 3600;

export type AdminEnv = { Variables: { admin: AuthUser; adminSession: AdminSession } };

export interface AdminSession {
  tokenHash: string;
  userId: number;
  mfaPassed: boolean;
}

const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => Math.floor(Date.now() / 1000);

export function clientIp(c: Context): string {
  return (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || c.req.header('x-real-ip') || 'local';
}

function secureCookies(): boolean {
  return (process.env.ADMIN_ORIGIN || '').startsWith('https://') || process.env.NODE_ENV === 'production';
}

export function createAdminSession(c: Context, userId: number, mfaPassed: boolean) {
  const token = crypto.randomBytes(32).toString('base64url');
  const t = now();
  db.prepare(
    `INSERT INTO admin_sessions (token_hash, user_id, ip, user_agent, mfa_passed, created_at, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(sha(token), userId, clientIp(c), (c.req.header('user-agent') || '').slice(0, 200), mfaPassed ? 1 : 0, t, t, t + MAX_SEC);
  setCookie(c, ADMIN_COOKIE, token, { httpOnly: true, sameSite: 'Strict', secure: secureCookies(), path: '/', maxAge: MAX_SEC });
}

export function destroyAdminSession(c: Context) {
  const token = getCookie(c, ADMIN_COOKIE);
  if (token) db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(sha(token));
  deleteCookie(c, ADMIN_COOKIE, { path: '/' });
}

function loadSession(c: Context): { session: AdminSession; user: AuthUser } | null {
  const token = getCookie(c, ADMIN_COOKIE);
  if (!token) return null;
  const row = db.prepare('SELECT * FROM admin_sessions WHERE token_hash = ?').get(sha(token)) as Record<string, unknown> | undefined;
  if (!row) return null;
  const t = now();
  if (Number(row.expires_at) < t || Number(row.last_seen_at) + IDLE_SEC < t) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(row.token_hash as string);
    return null;
  }
  const user = getUserById(Number(row.user_id));
  if (!user || user.status !== 'active' || (user.role !== 'owner' && user.role !== 'admin')) return null;
  if (t - Number(row.last_seen_at) > 60) db.prepare('UPDATE admin_sessions SET last_seen_at = ? WHERE token_hash = ?').run(t, row.token_hash as string);
  return { session: { tokenHash: String(row.token_hash), userId: user.id, mfaPassed: Boolean(row.mfa_passed) }, user };
}

export function markMfaPassed(tokenHash: string) {
  db.prepare('UPDATE admin_sessions SET mfa_passed = 1 WHERE token_hash = ?').run(tokenHash);
}

// ---------- TOTP state ----------

export function totpRow(userId: number) {
  return db.prepare('SELECT * FROM admin_totp WHERE user_id = ?').get(userId) as
    | { user_id: number; secret_enc: string; enabled: number; last_step: number }
    | undefined;
}

export function totpEnabled(userId: number) {
  return Boolean(totpRow(userId)?.enabled);
}

/** What the session still has to do: nothing, enter a code, or (owner without 2FA) enrol. */
export function mfaState(user: AuthUser, session: AdminSession): 'ok' | 'required' | 'enroll' {
  if (session.mfaPassed) return 'ok';
  if (totpEnabled(user.id)) return 'required';
  return user.role === 'owner' ? 'enroll' : 'ok';
}

export function beginTotpSetup(user: AuthUser) {
  const secret = generateSecret();
  db.prepare(
    `INSERT INTO admin_totp (user_id, secret_enc, enabled, last_step) VALUES (?, ?, 0, 0)
     ON CONFLICT(user_id) DO UPDATE SET secret_enc = excluded.secret_enc, enabled = 0, last_step = 0`,
  ).run(user.id, encryptSecret(secret));
  return { secret, otpauthUri: otpauthUri(secret, user.email || `user-${user.id}`) };
}

/** Checks a TOTP code (with replay protection) — or a one-time recovery code. */
export function checkSecondFactor(userId: number, code: string, allowPending = false): 'totp' | 'recovery' | null {
  const row = totpRow(userId);
  if (!row || (!row.enabled && !allowPending)) return null;
  const digits = code.replace(/\s/g, '');
  if (/^\d{6}$/.test(digits)) {
    const step = verifyTotp(decryptSecret(row.secret_enc), digits);
    if (step === null || step <= row.last_step) return null;
    db.prepare('UPDATE admin_totp SET last_step = ? WHERE user_id = ?').run(step, userId);
    return 'totp';
  }
  if (!row.enabled) return null;
  const norm = code.trim().toLowerCase();
  const codes = db.prepare('SELECT id, code_hash FROM admin_recovery_codes WHERE user_id = ? AND used_at IS NULL').all(userId) as {
    id: number;
    code_hash: string;
  }[];
  for (const rc of codes) {
    if (verifyPassword(norm, rc.code_hash)) {
      const res = db.prepare('UPDATE admin_recovery_codes SET used_at = unixepoch() WHERE id = ? AND used_at IS NULL').run(rc.id);
      return Number(res.changes) ? 'recovery' : null;
    }
  }
  return null;
}

export function regenerateRecoveryCodes(userId: number): string[] {
  const codes = Array.from({ length: 10 }, () => {
    const h = crypto.randomBytes(5).toString('hex');
    return `${h.slice(0, 5)}-${h.slice(5)}`;
  });
  db.prepare('DELETE FROM admin_recovery_codes WHERE user_id = ?').run(userId);
  const ins = db.prepare('INSERT INTO admin_recovery_codes (user_id, code_hash) VALUES (?, ?)');
  for (const c of codes) ins.run(userId, hashPassword(c));
  return codes;
}

export function remainingRecoveryCodes(userId: number): number {
  return Number((db.prepare('SELECT COUNT(*) n FROM admin_recovery_codes WHERE user_id = ? AND used_at IS NULL').get(userId) as { n: number }).n);
}

// ---------- Login ----------

const DUMMY_HASH = hashPassword(crypto.randomBytes(8).toString('hex'));

/** Password check with uniform timing (no user enumeration). Only owner/admin accounts may log in. */
export function checkAdminPassword(email: string, password: string): AuthUser | null {
  const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email.trim().toLowerCase()) as
    | { id: number; password_hash: string }
    | undefined;
  const ok = verifyPassword(password, row?.password_hash || DUMMY_HASH);
  if (!row || !ok) return null;
  const user = getUserById(Number(row.id));
  if (!user || user.status !== 'active' || (user.role !== 'owner' && user.role !== 'admin')) return null;
  return user;
}

// ---------- Middleware ----------

const buckets = new Map<string, { n: number; reset: number }>();
export function limit(key: string, max: number, windowMs: number): boolean {
  const t = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < t) {
    buckets.set(key, { n: 1, reset: t + windowMs });
    return true;
  }
  b.n++;
  return b.n <= max;
}

/** CSRF: mutations need the custom header (not settable cross-site without CORS) + same Origin. */
export async function csrfGuard(c: Context, next: Next) {
  const m = c.req.method.toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return next();
  if (c.req.header('x-gelim-admin') !== '1') return c.json({ error: 'Forbidden', code: 'CSRF' }, 403);
  const origin = c.req.header('origin');
  const allowed = process.env.ADMIN_ORIGIN?.replace(/\/$/, '');
  if (origin) {
    let host = '';
    try {
      host = new URL(origin).host;
    } catch {
      return c.json({ error: 'Forbidden', code: 'CSRF' }, 403);
    }
    const sameHost = host === (c.req.header('x-forwarded-host') || c.req.header('host'));
    if (allowed ? origin !== allowed : !sameHost) return c.json({ error: 'Forbidden', code: 'CSRF' }, 403);
  } else if (allowed) {
    return c.json({ error: 'Forbidden', code: 'CSRF' }, 403);
  }
  return next();
}

/** Any signed-in admin session (2FA may still be pending) — used by the auth/2FA routes. */
export async function requireAdminSessionPartial(c: Context, next: Next) {
  const s = loadSession(c);
  if (!s) return c.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  c.set('admin', s.user);
  c.set('adminSession', s.session);
  return next();
}

/** Fully authenticated admin (2FA satisfied). */
export async function requireAdmin(c: Context, next: Next) {
  const s = loadSession(c);
  if (!s) return c.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  const state = mfaState(s.user, s.session);
  if (state !== 'ok') return c.json({ error: 'Two-factor authentication required.', code: state === 'enroll' ? 'MFA_ENROLL' : 'MFA_REQUIRED' }, 401);
  c.set('admin', s.user);
  c.set('adminSession', s.session);
  return next();
}

export async function ownerOnly(c: Context, next: Next) {
  const u = c.get('admin') as AuthUser | undefined;
  if (!u || u.role !== 'owner') return c.json({ error: 'Only the owner can do this.', code: 'OWNER_ONLY' }, 403);
  return next();
}

export function auditFrom(c: Context, action: string, extra: { targetType?: string; targetId?: string | number; before?: unknown; after?: unknown } = {}) {
  const u = c.get('admin') as AuthUser | undefined;
  audit({ actorUserId: u?.id ?? null, action, ip: clientIp(c), ...extra });
}
