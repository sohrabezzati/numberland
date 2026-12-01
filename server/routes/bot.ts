import crypto from 'node:crypto';
import type { Context } from 'hono';
import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthUser, getUserById, setBotResolver } from '../lib/auth.js';
import { creditWallet, ensureWallet, getAllConfig, getSetting } from '../lib/store.js';
import { claimPaymentReceipt, releasePaymentReceipt, setReceiptStatus, upsertTelegramUser } from '../lib/telegramUsers.js';
import { getBotToken, signPayload, type TgUser } from '../lib/telegram.js';
import { buyNumber } from '../services/numbers.js';

/**
 * Server-to-server API for the Telegram bot runtime (tgcloud). Every request carries
 * `Authorization: Bot <BOT_API_TOKEN>` and `X-Telegram-User: <json>`; the bot then calls the normal
 * customer routes as that user (see setBotResolver below), so money logic exists exactly once.
 */
export const botRoutes = new Hono();

export function botTokenOk(header: string | undefined): boolean {
  const expected = getSetting('bot_api_token') || '';
  const got = String(header || '').replace(/^Bot\s+/i, '').trim();
  if (!expected || !got) return false;
  const a = crypto.createHash('sha256').update(expected).digest();
  const b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

function telegramUserFrom(c: Context): TgUser | null {
  try {
    const raw = c.req.header('x-telegram-user');
    if (!raw) return null;
    const u = JSON.parse(raw.length > 2000 ? '' : raw) as TgUser;
    const id = Number(u?.id);
    return Number.isSafeInteger(id) && id > 0 ? { ...u, id } : null;
  } catch {
    return null;
  }
}

// Customer routes accept the bot as the user named in X-Telegram-User.
setBotResolver((c) => {
  if (!botTokenOk(c.req.header('authorization'))) return null;
  const tg = telegramUserFrom(c);
  return tg ? upsertTelegramUser(tg).user : null;
});

botRoutes.use('*', async (c, next) => {
  if (!botTokenOk(c.req.header('authorization'))) return c.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
  await next();
});

/** /start from the chat: create/find the account (+ referral) and tell the bot who referred them. */
botRoutes.post('/start', async (c) => {
  const tg = telegramUserFrom(c);
  if (!tg) return c.json({ error: 'X-Telegram-User is required.', code: 'BAD_INPUT' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const { user, isNew, referrerId } = upsertTelegramUser(tg, { startParam: body.startParam ? String(body.startParam) : null });
  const referrer = referrerId ? getUserById(referrerId) : null;
  const hasLang = Boolean(db.prepare("SELECT 1 FROM user_settings WHERE user_id = ? AND key = 'lang_chosen'").get(user.id));
  return c.json({
    user,
    isNew,
    langChosen: hasLang,
    welcomePoints: referrerId ? getAllConfig().referralWelcomePoints : 0,
    referrer: referrer ? { name: referrer.name, telegramId: referrer.telegramId ?? null } : null,
  });
});

/** The bot records that the user picked a language in chat (so /start skips the picker). */
botRoutes.post('/lang-chosen', async (c) => {
  const tg = telegramUserFrom(c);
  if (!tg) return c.json({ error: 'X-Telegram-User is required.' }, 400);
  const { user } = upsertTelegramUser(tg);
  db.prepare("INSERT OR REPLACE INTO user_settings (user_id, key, value) VALUES (?, 'lang_chosen', '1')").run(user.id);
  return c.json({ ok: true });
});

/** Light profile for chat screens (wallet, referral, payment options) — no catalog payload. */
botRoutes.get('/me', (c) => {
  const tg = telegramUserFrom(c);
  if (!tg) return c.json({ error: 'X-Telegram-User is required.' }, 400);
  const { user } = upsertTelegramUser(tg);
  const wallet = ensureWallet(user.id);
  const cfg = getAllConfig();
  const refAgg = db.prepare('SELECT COUNT(*) cnt, COALESCE(SUM(points_awarded),0) pts FROM referrals WHERE referrer_user_id = ?').get(user.id) as { cnt: number; pts: number };
  const langChosen = Boolean(db.prepare("SELECT 1 FROM user_settings WHERE user_id = ? AND key = 'lang_chosen'").get(user.id));
  return c.json({
    user,
    langChosen,
    wallet,
    referral: {
      code: user.referralCode,
      count: Number(refAgg.cnt),
      earnedPoints: Number(refAgg.pts),
      rewardPoints: cfg.referralRewardPoints,
      welcomePoints: cfg.referralWelcomePoints,
    },
    config: {
      afnPerUsd: cfg.afnPerUsd,
      pointsPerUsd: cfg.pointsPerUsd,
      starsPerUsd: cfg.starsPerUsd,
      markupPercent: cfg.markupPercent,
      methods: {
        stars: Boolean(getBotToken()),
        hesabpay: Boolean(cfg.hesabpayApiKey),
        binance: Boolean(cfg.binanceUid),
        usdt_bep20: Boolean(cfg.usdtBep20),
        usdc_bep20: Boolean(cfg.usdcBep20),
      },
      vnConfigured: Boolean(cfg.providerApiKey),
      smmConfigured: Boolean(cfg.prosmmApiKey),
      digitalConfigured: Boolean(cfg.prodsellerApiKey),
      miniAppUrl: (process.env.MINIAPP_URL || process.env.PUBLIC_URL || '').replace(/\/+$/, '') || null,
      supportUsername: getSetting('support_username') || null,
    },
  });
});

// ---------------- Telegram Stars ----------------

export interface StarsPayload {
  userId: number;
  cents: number;
  stars: number;
  service?: string;
  country?: string;
}

/** `t:<userId>:<cents>:<stars>[:n:<service>:<country>]:<sig>` (≤128 bytes, signed). */
export function encodeStarsPayload(p: StarsPayload): string {
  const body = ['t', p.userId, p.cents, p.stars, ...(p.service && p.country ? ['n', p.service, p.country] : [])].join(':');
  return `${body}:${signPayload(body)}`;
}

export function decodeStarsPayload(raw: string): StarsPayload | null {
  const parts = String(raw || '').split(':');
  if (parts.length < 5 || parts[0] !== 't') return null;
  const sig = parts.pop()!;
  const body = parts.join(':');
  const expected = signPayload(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const [, uid, cents, stars, kind, service, country] = parts;
  const p: StarsPayload = { userId: Number(uid), cents: Number(cents), stars: Number(stars) };
  if (!Number.isSafeInteger(p.userId) || p.cents <= 0 || p.stars <= 0) return null;
  if (kind === 'n' && service && country) Object.assign(p, { service, country });
  return p;
}

export function starsForCents(cents: number): number {
  // Same rounding as the wallet page's preview.
  return Math.max(1, Math.round((cents / 100) * getAllConfig().starsPerUsd));
}

function checkPayer(p: StarsPayload, payerTelegramId: number): AuthUser | null {
  const u = getUserById(p.userId);
  if (!u || u.status !== 'active') return null;
  // The invoice can only be paid by the account it was created for.
  return u.telegramId === payerTelegramId ? u : null;
}

botRoutes.post('/stars/precheckout', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const p = decodeStarsPayload(String(body.payload || ''));
  if (!p) return c.json({ ok: false, error: 'Invalid invoice.' });
  if (String(body.currency) !== 'XTR' || Number(body.totalAmount) !== p.stars) return c.json({ ok: false, error: 'Invoice amount mismatch.' });
  if (!checkPayer(p, Number(body.payerTelegramId))) return c.json({ ok: false, error: 'This invoice belongs to another account.' });
  return c.json({ ok: true });
});

/** successful_payment: credit exactly once per Telegram charge id; optionally buy the number. */
botRoutes.post('/stars/paid', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const chargeId = String(body.chargeId || '').trim();
  const p = decodeStarsPayload(String(body.payload || ''));
  if (!chargeId || !p) return c.json({ error: 'Invalid payment.', code: 'BAD_PAYMENT' }, 400);
  if (String(body.currency) !== 'XTR' || Number(body.totalAmount) !== p.stars) {
    return c.json({ error: 'Payment amount does not match the invoice.', code: 'AMOUNT_MISMATCH' }, 400);
  }
  const user = checkPayer(p, Number(body.payerTelegramId));
  if (!user) return c.json({ error: 'Payment does not belong to this account.', code: 'WRONG_PAYER' }, 400);

  if (!claimPaymentReceipt({ provider: 'stars', externalId: chargeId, userId: user.id, amountCents: p.cents, meta: { stars: p.stars, providerChargeId: body.providerChargeId ?? null } })) {
    return c.json({ ok: true, duplicate: true });
  }
  let wallet;
  try {
    wallet = creditWallet({ userId: user.id, amountCents: p.cents, type: 'deposit', referenceId: `stars:${chargeId}`, note: `Telegram Stars (${p.stars}⭐)` });
    setReceiptStatus('stars', chargeId, 'credited');
  } catch (err) {
    releasePaymentReceipt('stars', chargeId);
    throw err;
  }
  // Pay-for-one-number: the credit is final; the purchase is a separate, normal purchase.
  let purchase: unknown = null;
  if (p.service && p.country) {
    const r = await buyNumber(user.id, { serviceCode: p.service, countryId: p.country, paymentMethod: 'wallet', source: 'bot' });
    purchase = r.ok ? { ok: true, ...r.data } : { ok: false, error: r.error, code: r.code };
  }
  return c.json({ ok: true, creditedCents: p.cents, balanceCents: wallet.balanceCents, purchase });
});
