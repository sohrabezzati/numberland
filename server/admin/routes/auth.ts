import { Hono } from 'hono';
import { db } from '../../db/index.js';
import { audit } from '../../lib/audit.js';
import {
  type AdminEnv,
  auditFrom,
  beginTotpSetup,
  checkAdminPassword,
  checkSecondFactor,
  clientIp,
  createAdminSession,
  destroyAdminSession,
  limit,
  markMfaPassed,
  mfaState,
  regenerateRecoveryCodes,
  remainingRecoveryCodes,
  requireAdmin,
  requireAdminSessionPartial,
  totpEnabled,
} from '../auth.js';

export const authRoutes = new Hono<AdminEnv>();

const GENERIC = 'Invalid email or password.';

authRoutes.post('/login', async (c) => {
  const ip = clientIp(c);
  const body = await c.req.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!limit(`login:ip:${ip}`, 10, 15 * 60_000) || !limit(`login:email:${email}`, 8, 15 * 60_000)) {
    return c.json({ error: 'Too many attempts. Try again in a few minutes.', code: 'RATE_LIMITED' }, 429);
  }
  if (!email || !password) return c.json({ error: GENERIC }, 401);
  const user = checkAdminPassword(email, password);
  if (!user) {
    audit({ actorUserId: null, action: 'auth.login_failed', targetType: 'email', targetId: email, ip });
    return c.json({ error: GENERIC }, 401);
  }
  const needsSecond = totpEnabled(user.id) || user.role === 'owner';
  createAdminSession(c, user.id, !needsSecond);
  audit({ actorUserId: user.id, action: 'auth.login', ip });
  const mfa = totpEnabled(user.id) ? 'required' : user.role === 'owner' ? 'enroll' : 'ok';
  return c.json({ ok: true, mfa, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});

authRoutes.post('/logout', (c) => {
  destroyAdminSession(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', requireAdminSessionPartial, (c) => {
  const u = c.get('admin');
  return c.json({
    user: { id: u.id, name: u.name, email: u.email, role: u.role },
    mfa: mfaState(u, c.get('adminSession')),
    totpEnabled: totpEnabled(u.id),
    recoveryCodesLeft: remainingRecoveryCodes(u.id),
  });
});

/** Second step: 6-digit TOTP or a recovery code. */
authRoutes.post('/2fa', requireAdminSessionPartial, async (c) => {
  const u = c.get('admin');
  const s = c.get('adminSession');
  if (!limit(`2fa:${s.tokenHash}`, 6, 15 * 60_000) || !limit(`2fa:user:${u.id}`, 15, 15 * 60_000)) {
    return c.json({ error: 'Too many attempts. Sign in again later.', code: 'RATE_LIMITED' }, 429);
  }
  const body = await c.req.json().catch(() => ({}));
  const kind = checkSecondFactor(u.id, String(body.code || ''));
  if (!kind) {
    audit({ actorUserId: u.id, action: 'auth.2fa_failed', ip: clientIp(c) });
    return c.json({ error: 'Invalid code.' }, 401);
  }
  markMfaPassed(s.tokenHash);
  audit({ actorUserId: u.id, action: kind === 'recovery' ? 'auth.2fa_recovery_used' : 'auth.2fa_ok', ip: clientIp(c) });
  return c.json({ ok: true, recoveryCodesLeft: remainingRecoveryCodes(u.id) });
});

/**
 * Enrolment. Allowed for: a session still in 'enroll' state (owner first login), or a fully
 * signed-in admin turning 2FA on. Never lets a 'required' session replace an existing secret.
 */
authRoutes.post('/2fa/setup', requireAdminSessionPartial, (c) => {
  const u = c.get('admin');
  const state = mfaState(u, c.get('adminSession'));
  if (state === 'required') return c.json({ error: 'Verify your current code first.' }, 403);
  if (state === 'ok' && totpEnabled(u.id)) return c.json({ error: 'Two-factor is already on. Disable it first.' }, 400);
  return c.json(beginTotpSetup(u));
});

authRoutes.post('/2fa/enable', requireAdminSessionPartial, async (c) => {
  const u = c.get('admin');
  const s = c.get('adminSession');
  if (mfaState(u, s) === 'required') return c.json({ error: 'Verify your current code first.' }, 403);
  if (!limit(`2fa-enable:${u.id}`, 10, 15 * 60_000)) return c.json({ error: 'Too many attempts.' }, 429);
  const body = await c.req.json().catch(() => ({}));
  if (!checkSecondFactor(u.id, String(body.code || ''), true)) return c.json({ error: 'Invalid code. Check your device clock.' }, 401);
  db.prepare('UPDATE admin_totp SET enabled = 1 WHERE user_id = ?').run(u.id);
  const codes = regenerateRecoveryCodes(u.id);
  markMfaPassed(s.tokenHash);
  auditFrom(c, 'auth.2fa_enabled', { targetType: 'user', targetId: u.id });
  return c.json({ ok: true, recoveryCodes: codes });
});

/** Staff may switch 2FA off (with a valid code). The owner cannot — it is mandatory. */
authRoutes.post('/2fa/disable', requireAdmin, async (c) => {
  const u = c.get('admin');
  if (u.role === 'owner') return c.json({ error: 'Two-factor authentication is mandatory for the owner.' }, 403);
  const body = await c.req.json().catch(() => ({}));
  if (!checkSecondFactor(u.id, String(body.code || ''))) return c.json({ error: 'Invalid code.' }, 401);
  db.prepare('DELETE FROM admin_totp WHERE user_id = ?').run(u.id);
  db.prepare('DELETE FROM admin_recovery_codes WHERE user_id = ?').run(u.id);
  auditFrom(c, 'auth.2fa_disabled', { targetType: 'user', targetId: u.id });
  return c.json({ ok: true });
});

authRoutes.post('/2fa/recovery-codes', requireAdmin, async (c) => {
  const u = c.get('admin');
  const body = await c.req.json().catch(() => ({}));
  if (!checkSecondFactor(u.id, String(body.code || ''))) return c.json({ error: 'Invalid code.' }, 401);
  const codes = regenerateRecoveryCodes(u.id);
  auditFrom(c, 'auth.recovery_regenerated', { targetType: 'user', targetId: u.id });
  return c.json({ ok: true, recoveryCodes: codes });
});

/** Signs out every other admin session of this user. */
authRoutes.post('/sessions/revoke-others', requireAdmin, (c) => {
  const u = c.get('admin');
  const res = db.prepare('DELETE FROM admin_sessions WHERE user_id = ? AND token_hash <> ?').run(u.id, c.get('adminSession').tokenHash);
  auditFrom(c, 'auth.sessions_revoked', { targetType: 'user', targetId: u.id, after: { revoked: Number(res.changes) } });
  return c.json({ ok: true, revoked: Number(res.changes) });
});
