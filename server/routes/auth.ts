import { Hono } from 'hono';
import { db } from '../db/index.js';
import {
  type AuthUser,
  hashPassword,
  verifyPassword,
  generateReferralCode,
  createSession,
  clearSession,
  getSessionUser,
  getUserById,
  requireAuth,
  rateLimit,
} from '../lib/auth.js';
import { ensureWallet, processReferralOnRegister, addNotification } from '../lib/store.js';

type Env = { Variables: { user: AuthUser; sessionToken: string } };
export const authRoutes = new Hono<Env>();

function normalizeEmail(v?: string) {
  const s = String(v || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}

function normalizePhone(v?: string) {
  const s = String(v || '').replace(/[\s\-()]/g, '').trim();
  return /^\+?\d{7,16}$/.test(s) ? s : null;
}

authRoutes.get('/me', (c) => {
  const session = getSessionUser(c);
  return c.json({ user: session ? session.user : null });
});

authRoutes.post('/register', rateLimit('auth_reg', 15, 10 * 60 * 1000), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const email = body.email ? normalizeEmail(body.email) : null;
  const phone = body.phone ? normalizePhone(body.phone) : null;
  const password = String(body.password || '');
  const refCode = String(body.refCode || '').trim();
  const lang = ['en', 'fa', 'ar', 'ru', 'tr'].includes(String(body.lang || '')) ? String(body.lang) : 'fa';

  if (name.length < 2 || name.length > 60) {
    return c.json({ error: 'Name must be 2–60 characters.' }, 400);
  }
  if (!email && !phone) {
    return c.json({ error: 'A valid email or phone number is required.' }, 400);
  }
  if (password.length < 6 || password.length > 128) {
    return c.json({ error: 'Password must be at least 6 characters.' }, 400);
  }

  if (email) {
    const dup = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (dup) return c.json({ error: 'This email is already registered.' }, 409);
  }
  if (phone) {
    const dup = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
    if (dup) return c.json({ error: 'This phone number is already registered.' }, 409);
  }

  // First user ever becomes owner if no owner exists yet
  const ownerRow = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get();
  const role = ownerRow ? 'user' : 'owner';

  const pwHash = hashPassword(password);
  const referralCode = generateReferralCode();
  const res = db
    .prepare(
      `INSERT INTO users (email, phone, name, password_hash, role, referral_code, lang, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'AFN')`
    )
    .run(email, phone, name, pwHash, role, referralCode, lang);

  const userId = Number(res.lastInsertRowid);
  ensureWallet(userId);
  processReferralOnRegister(userId, refCode);

  addNotification({
    userId,
    titleEn: 'Welcome to YekTap',
    titleFa: 'به یک‌تپ خوش آمدید',
    bodyEn: 'Your account is ready. Explore Social Media & Virtual Numbers or invite friends to earn points.',
    bodyFa: 'حساب شما آماده است. از شبکه‌های اجتماعی و شماره مجازی استفاده کنید یا با دعوت دوستان امتیاز بگیرید.',
    kind: 'info',
  });

  createSession(c, userId, true);
  const user = getUserById(userId);
  return c.json({ ok: true, user });
});

authRoutes.post('/login', rateLimit('auth_login', 20, 10 * 60 * 1000), async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const identifier = String(body.identifier || body.email || body.phone || '').trim();
  const password = String(body.password || '');
  const rememberMe = body.rememberMe !== false;

  if (!identifier || !password) {
    return c.json({ error: 'Email/phone and password are required.' }, 400);
  }

  const email = normalizeEmail(identifier);
  const phone = normalizePhone(identifier);
  const row = email
    ? (db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined)
    : phone
      ? (db.prepare('SELECT * FROM users WHERE phone = ?').get(phone) as Record<string, unknown> | undefined)
      : undefined;

  if (!row || !verifyPassword(password, String(row.password_hash || ''))) {
    return c.json({ error: 'Invalid credentials.' }, 401);
  }
  if (row.status === 'blocked') {
    return c.json({ error: 'Your account has been restricted by an administrator.' }, 403);
  }

  const userId = Number(row.id);
  ensureWallet(userId);
  createSession(c, userId, rememberMe);
  return c.json({ ok: true, user: getUserById(userId) });
});

authRoutes.post('/logout', (c) => {
  clearSession(c);
  return c.json({ ok: true });
});

authRoutes.patch('/profile', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const name = body.name !== undefined ? String(body.name).trim() : user.name;
  const phone = body.phone !== undefined ? (body.phone ? normalizePhone(body.phone) : null) : user.phone;

  if (name.length < 2 || name.length > 60) {
    return c.json({ error: 'Name must be 2–60 characters.' }, 400);
  }
  if (body.phone && !phone) {
    return c.json({ error: 'Invalid phone number format.' }, 400);
  }
  if (phone && phone !== user.phone) {
    const dup = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ?').get(phone, user.id);
    if (dup) return c.json({ error: 'Phone number already in use.' }, 409);
  }

  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, user.id);
  return c.json({ ok: true, user: getUserById(user.id) });
});

authRoutes.post('/password', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');
  if (newPassword.length < 6 || newPassword.length > 128) {
    return c.json({ error: 'New password must be at least 6 characters.' }, 400);
  }
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  if (!verifyPassword(currentPassword, row.password_hash)) {
    return c.json({ error: 'Current password is incorrect.' }, 400);
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  return c.json({ ok: true });
});

authRoutes.get('/sessions', requireAuth, (c) => {
  const user = c.get('user');
  const currentToken = c.get('sessionToken');
  const now = Math.floor(Date.now() / 1000);
  const rows = db
    .prepare('SELECT token, user_agent, ip, created_at, expires_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC')
    .all(user.id, now) as Record<string, unknown>[];

  return c.json({
    sessions: rows.map((r) => ({
      id: String(r.token).slice(0, 12),
      userAgent: String(r.user_agent || 'Browser'),
      ip: String(r.ip || ''),
      createdAt: Number(r.created_at || 0),
      expiresAt: Number(r.expires_at || 0),
      current: String(r.token) === currentToken,
    })),
  });
});

authRoutes.delete('/sessions/:prefix', requireAuth, (c) => {
  const user = c.get('user');
  const prefix = c.req.param('prefix');
  if (prefix === 'others') {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(user.id, c.get('sessionToken'));
  } else {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token LIKE ?').run(user.id, `${prefix}%`);
  }
  return c.json({ ok: true });
});

authRoutes.delete('/account', requireAuth, async (c) => {
  const user = c.get('user');
  if (user.role === 'owner') {
    return c.json({ error: 'Owner account cannot be self-deleted.' }, 400);
  }
  const body = await c.req.json().catch(() => ({}));
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  if (!verifyPassword(String(body.password || ''), row.password_hash)) {
    return c.json({ error: 'Password confirmation failed.' }, 400);
  }
  clearSession(c);
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  return c.json({ ok: true });
});

