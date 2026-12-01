import crypto from 'node:crypto';
import { Hono } from 'hono';
import { db } from '../db/index.js';
import {
  type AuthChannel,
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
import { createTokenSession } from '../lib/auth.js';
import { getBotToken, verifyInitData, verifyLoginWidget } from '../lib/telegram.js';
import { linkTelegramToUser, unlinkTelegram, upsertTelegramUser } from '../lib/telegramUsers.js';

type Env = { Variables: { user: AuthUser; sessionToken: string; authChannel: AuthChannel } };
export const authRoutes = new Hono<Env>();

function normalizeEmail(v?: string) {
  const s = String(v || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}

function normalizePhone(v?: string) {
  const s = String(v || '').replace(/[\s\-()]/g, '').trim();
  return /^\+?\d{7,16}$/.test(s) ? s : null;
}

/** Telegram-created accounts have a random password until the user sets one. */
function needsFirstPassword(userId: number): boolean {
  const u = db.prepare('SELECT auth_kind FROM users WHERE id = ?').get(userId) as { auth_kind: string } | undefined;
  if (u?.auth_kind !== 'telegram') return false;
  return !db.prepare("SELECT 1 FROM user_settings WHERE user_id = ? AND key = 'password_set'").get(userId);
}

const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();

/** Public sign-in options for the auth page. */
authRoutes.get('/config', (c) =>
  c.json({
    googleClientId: GOOGLE_CLIENT_ID || null,
    // Public bot username for the "Connect Telegram" login widget (never the token).
    telegramBotUsername: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '') || null,
  }),
);

/**
 * Mini App sign-in. The client posts Telegram.WebApp.initData; we verify its HMAC with the bot
 * token, find or create the account for that Telegram user, and return a bearer session token
 * (cookies are unreliable inside Telegram Web's third-party iframe).
 */
authRoutes.post('/telegram', rateLimit('auth_telegram', 60, 10 * 60 * 1000), async (c) => {
  if (!getBotToken()) return c.json({ error: 'Telegram sign-in is not configured.', code: 'TELEGRAM_NOT_CONFIGURED' }, 503);
  const body = await c.req.json().catch(() => ({}));
  const verified = verifyInitData(String(body.initData || ''));
  if (!verified) return c.json({ error: 'Telegram sign-in could not be verified. Please reopen the app.', code: 'BAD_INIT_DATA' }, 401);
  const { user, isNew } = upsertTelegramUser(verified.user, { startParam: verified.startParam });
  if (user.status === 'blocked') return c.json({ error: 'Your account is restricted.', code: 'RESTRICTED' }, 403);
  const session = createTokenSession(c, user.id);
  return c.json({ ok: true, token: session.token, expiresAt: session.expiresAt, isNew, user, startParam: verified.startParam });
});

/** Website → "Connect Telegram" (Login Widget). Merges a Telegram-only account into this one. */
authRoutes.post('/telegram/link', requireAuth, rateLimit('auth_tg_link', 10, 10 * 60 * 1000), async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const tg = verifyLoginWidget(body && typeof body === 'object' ? body : {});
  if (!tg) return c.json({ error: 'Telegram confirmation could not be verified. Please try again.', code: 'BAD_TELEGRAM_AUTH' }, 401);
  const ip = (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || null;
  const res = linkTelegramToUser(user.id, tg, ip);
  if (!res.ok) return c.json({ error: res.error, code: res.code }, 409);
  return c.json({ ...res, user: getUserById(user.id) });
});

authRoutes.post('/telegram/unlink', requireAuth, (c) => {
  const res = unlinkTelegram(c.get('user').id);
  if (!res.ok) return c.json({ error: res.error, code: 'CANNOT_UNLINK' }, 400);
  return c.json({ ok: true, user: getUserById(c.get('user').id) });
});

/**
 * Continue with Google. The browser gets an OAuth access token from Google's popup; we only trust it
 * after Google's tokeninfo confirms it was issued to OUR client id, then read the verified profile.
 */
authRoutes.post('/google', rateLimit('auth_google', 30, 10 * 60 * 1000), async (c) => {
  if (!GOOGLE_CLIENT_ID) return c.json({ error: 'Google sign-in is not configured.' }, 503);
  const body = await c.req.json().catch(() => ({}));
  const accessToken = String(body.accessToken || '');
  const refCode = String(body.refCode || '').trim();
  const lang = ['en', 'fa', 'ar', 'ru', 'tr'].includes(String(body.lang || '')) ? String(body.lang) : 'fa';
  if (!accessToken || accessToken.length > 4096) return c.json({ error: 'Google sign-in failed.' }, 400);

  let profile: { sub: string; email: string; name: string };
  try {
    const signal = AbortSignal.timeout(10_000);
    const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, { signal });
    const info = (await infoRes.json().catch(() => ({}))) as Record<string, string>;
    if (!infoRes.ok || (info.aud !== GOOGLE_CLIENT_ID && info.azp !== GOOGLE_CLIENT_ID)) {
      return c.json({ error: 'Google sign-in failed.' }, 401);
    }
    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: `Bearer ${accessToken}` },
      signal,
    });
    const u = (await userRes.json().catch(() => ({}))) as Record<string, unknown>;
    const email = normalizeEmail(String(u.email || ''));
    if (!userRes.ok || !u.sub || !email || u.email_verified !== true || String(u.sub) !== String(info.sub)) {
      return c.json({ error: 'Your Google account has no verified email.' }, 401);
    }
    const name = String(u.name || u.given_name || email.split('@')[0]).trim().slice(0, 60);
    profile = { sub: String(u.sub), email, name: name.length >= 2 ? name : email.split('@')[0] };
  } catch {
    return c.json({ error: 'Could not reach Google. Please try again.' }, 502);
  }

  // Existing Google link → that account; otherwise link to the account with the same (Google-verified) email.
  type LinkRow = { id: number; status: string; google_sub: string | null };
  let row = db.prepare('SELECT id, status, google_sub FROM users WHERE google_sub = ?').get(profile.sub) as LinkRow | undefined;
  if (!row) {
    row = db.prepare('SELECT id, status, google_sub FROM users WHERE email = ?').get(profile.email) as LinkRow | undefined;
    if (row && row.google_sub && row.google_sub !== profile.sub) {
      return c.json({ error: 'This email is linked to a different Google account.' }, 409);
    }
    if (row) db.prepare('UPDATE users SET google_sub = ? WHERE id = ?').run(profile.sub, row.id);
  }

  let userId: number;
  if (row) {
    if (row.status === 'blocked') {
      return c.json({ error: 'Your account has been restricted by an administrator.' }, 403);
    }
    userId = Number(row.id);
  } else {
    const ownerRow = db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").get();
    const role = ownerRow ? 'user' : 'owner';
    // No usable password: Google accounts sign in through Google (a random hash can never match).
    const res = db
      .prepare(
        `INSERT INTO users (email, name, password_hash, role, referral_code, lang, currency, google_sub)
         VALUES (?, ?, ?, ?, ?, ?, 'AFN', ?)`
      )
      .run(profile.email, profile.name, hashPassword(crypto.randomBytes(32).toString('hex')), role, generateReferralCode(), lang, profile.sub);
    userId = Number(res.lastInsertRowid);
    processReferralOnRegister(userId, refCode);
    addNotification({
      userId,
      titleEn: 'Welcome to Gelim',
      titleFa: 'به گلیم خوش آمدید',
      bodyEn: 'Your account is ready. Explore Social Media & Virtual Numbers or invite friends to earn points.',
      bodyFa: 'حساب شما آماده است. از شبکه‌های اجتماعی و شماره مجازی استفاده کنید یا با دعوت دوستان امتیاز بگیرید.',
      kind: 'info',
    });
  }

  ensureWallet(userId);
  createSession(c, userId, true);
  return c.json({ ok: true, user: getUserById(userId), created: !row });
});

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
    titleEn: 'Welcome to Gelim',
    titleFa: 'به گلیم خوش آمدید',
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
  if (c.get('authChannel') === 'bot') return c.json({ error: 'Not available here.', code: 'NOT_AVAILABLE' }, 403);
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  if (needsFirstPassword(user.id)) {
    // Telegram-created account: add an email/phone + first password so it can also sign in on the web.
    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    if (!email && !phone) return c.json({ error: 'Enter an email or phone number to sign in with on the website.' }, 400);
    const taken = db.prepare('SELECT id FROM users WHERE (email = ? OR phone = ?) AND id <> ?').get(email, phone, user.id);
    if (taken) return c.json({ error: 'That email or phone is already used by another account.' }, 409);
    db.prepare('UPDATE users SET password_hash = ?, email = COALESCE(?, email), phone = COALESCE(?, phone) WHERE id = ?').run(hashPassword(newPassword), email, phone, user.id);
    db.prepare("INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, 'password_set', '1')").run(user.id);
    return c.json({ ok: true, user: getUserById(user.id) });
  }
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
  if (c.get('authChannel') === 'bot') return c.json({ error: 'Not available here.', code: 'NOT_AVAILABLE' }, 403);
  const body = await c.req.json().catch(() => ({}));
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  const confirmed = needsFirstPassword(user.id) ? String(body.confirm || '') === 'DELETE' : verifyPassword(String(body.password || ''), row.password_hash);
  if (!confirmed) {
    return c.json({ error: 'Password confirmation failed.' }, 400);
  }
  clearSession(c);
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  return c.json({ ok: true });
});

