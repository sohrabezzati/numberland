import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, requireAuth } from '../lib/auth.js';
import { getAllConfig, creditWallet, addNotification } from '../lib/store.js';
import {
  PAYMENT_METHODS,
  formatKabulTime,
  buildQrImageUrl,
  extractTxId,
  verifyBep20Transfer,
  verifyBinancePayOrder,
} from '../lib/verifier.js';
import { createHesabPayClient } from '../lib/hesabpay.js';
import { botApi } from '../lib/telegram.js';
import { alertAdmins } from '../notify/outbox.js';
import { encodeStarsPayload, starsForCents } from './bot.js';

type Env = { Variables: { user: AuthUser; authChannel: AuthChannel } };
export const walletRoutes = new Hono<Env>();

/**
 * Telegram Stars invoice link (Mini App: Telegram.WebApp.openInvoice; bot: sent as a pay button).
 * Crediting happens when the bot receives successful_payment → /api/bot/stars/paid.
 */
walletRoutes.post('/stars-invoice', requireAuth, async (c) => {
  const user = c.get('user');
  if (c.get('authChannel') === 'web') return c.json({ error: 'Telegram Stars are available inside Telegram.', code: 'NOT_AVAILABLE' }, 400);
  if (!user.telegramId) return c.json({ error: 'Connect your Telegram account first.', code: 'NO_TELEGRAM' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const cents = Math.round(Number(body.amountCents ?? Number(body.amountUsd) * 100));
  if (!Number.isFinite(cents) || cents < 100 || cents > 50000) return c.json({ error: 'Stars top-ups must be between $1 and $500.', code: 'BAD_INPUT' }, 400);
  const service = body.serviceCode ? String(body.serviceCode).trim().slice(0, 16) : undefined;
  const country = body.countryId ? String(body.countryId).trim().slice(0, 8) : undefined;
  if ((service && !/^[a-z0-9_]+$/i.test(service)) || (country && !/^\d+$/.test(country))) return c.json({ error: 'Invalid service.', code: 'BAD_INPUT' }, 400);
  const stars = starsForCents(cents);
  const usd = (cents / 100).toFixed(2);
  try {
    const invoiceUrl = await botApi<string>('createInvoiceLink', {
      title: service && country ? `Gelim number · $${usd}` : `Gelim wallet top-up · $${usd}`,
      description: service && country ? `Payment of $${usd} for your virtual number.` : `Adds $${usd} to your Gelim wallet.`,
      payload: encodeStarsPayload({ userId: user.id, cents, stars, service, country }),
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: `$${usd}`, amount: stars }],
    });
    return c.json({ invoiceUrl, starAmount: stars, amountCents: cents });
  } catch (err) {
    console.error('[stars] createInvoiceLink failed', err);
    return c.json({ error: 'Could not create the Stars invoice. Please try again.', code: 'STARS_UNAVAILABLE' }, 502);
  }
});

walletRoutes.post('/deposit-order', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const method = String(body.method || '').trim().toLowerCase();
  const meta = PAYMENT_METHODS[method];
  if (!meta) return c.json({ error: 'Unsupported payment method.' }, 400);

  const amountCents = Math.round(Number(body.amountCents || 0));
  if (!Number.isFinite(amountCents) || amountCents < 100 || amountCents > 1000000) {
    return c.json({ error: 'Amount must be between $1.00 and $10,000.00.' }, 400);
  }

  const cfg = getAllConfig();
  const address =
    method === 'binance' ? cfg.binanceUid : method === 'usdt_bep20' ? cfg.usdtBep20 : cfg.usdcBep20;
  if (!address) {
    return c.json({ error: `${meta.title} is not configured by admin yet.` }, 400);
  }

  const expiresAtSec = Math.floor(Date.now() / 1000) + meta.sessionMinutes * 60;
  const res = db
    .prepare(
      `INSERT INTO deposit_requests (user_id, amount_cents, method, target_service, target_country, expires_at, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(user.id, amountCents, method, body.serviceCode || null, body.countryId || null, expiresAtSec);

  return c.json({
    orderId: Number(res.lastInsertRowid),
    method: meta.id,
    title: meta.title,
    currency: meta.currency,
    network: meta.network,
    amountCents,
    address,
    qrUrl: meta.hasQr ? buildQrImageUrl(address) : null,
    sessionMinutes: meta.sessionMinutes,
    expiresAtMs: expiresAtSec * 1000,
    kabulDeadline: formatKabulTime(expiresAtSec * 1000),
  });
});

walletRoutes.post('/verify-order', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const orderId = Number(body.orderId || 0);
  const rawTx = String(body.txId || '').trim();
  if (!orderId || !rawTx) return c.json({ error: 'Order ID and TxID are required.' }, 400);

  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!dep || Number(dep.user_id) !== user.id) return c.json({ error: 'Deposit order not found.' }, 404);
  if (dep.status === 'approved') return c.json({ error: 'Order already completed.' }, 400);
  if (dep.status === 'rejected' || dep.status === 'expired') return c.json({ error: 'Order is no longer active.' }, 400);

  const method = String(dep.method);
  const txId = extractTxId(rawTx, method);
  if (!txId) return c.json({ error: 'Invalid transaction ID format.' }, 400);

  const dup = db.prepare('SELECT id FROM deposit_requests WHERE tx_id = ? AND id != ?').get(txId, orderId);
  if (dup) return c.json({ error: 'This TxID has already been submitted on another order.' }, 400);

  const cfg = getAllConfig();
  const isExpired = dep.expires_at && Math.floor(Date.now() / 1000) > Number(dep.expires_at);

  const result =
    method === 'binance'
      ? await verifyBinancePayOrder({
          orderId: txId,
          expectedCents: Number(dep.amount_cents),
          apiKey: cfg.binanceApiKey,
          apiSecret: cfg.binanceApiSecret,
        })
      : await verifyBep20Transfer({
          txHash: txId,
          expectedAddress: method === 'usdt_bep20' ? cfg.usdtBep20 : cfg.usdcBep20,
          expectedCents: Number(dep.amount_cents),
          method,
        });

  if (!result.verified && !result.needsReview) {
    return c.json({ error: result.reason }, 400);
  }

  if (result.verified && !isExpired) {
    const creditedCents = Number(dep.amount_cents);
    // Conditional transition + duplicate-tx check in one synchronous step: concurrent
    // submissions (or the same TxID on two orders) can credit at most once.
    const dupTx = db.prepare('SELECT id FROM deposit_requests WHERE tx_id = ? AND id != ?').get(txId, orderId);
    if (dupTx) return c.json({ error: 'This TxID / Order ID has already been used.' }, 400);
    const won = db
      .prepare(
        "UPDATE deposit_requests SET tx_id = ?, proof_text = ?, status = 'approved', auto_verified = 1 WHERE id = ? AND status IN ('pending', 'review')"
      )
      .run(txId, rawTx, orderId);
    if (!won.changes) return c.json({ error: 'This payment order has already been processed.' }, 409);
    const wallet = creditWallet({
      userId: user.id,
      amountCents: creditedCents,
      type: 'deposit',
      referenceId: txId,
      note: `${PAYMENT_METHODS[method]?.title || method} #${orderId} (Auto-Verified)`,
    });
    addNotification({
      userId: user.id,
      titleEn: 'Deposit Approved',
      titleFa: 'واریز تایید شد',
      bodyEn: `+$${(creditedCents / 100).toFixed(2)} credited to your wallet.`,
      bodyFa: `مبلغ $${(creditedCents / 100).toFixed(2)} به کیف پول شما اضافه شد.`,
      kind: 'success',
    });
    return c.json({ status: 'approved', creditedCents, balanceCents: wallet.balanceCents, reason: result.reason });
  }

  db.prepare("UPDATE deposit_requests SET tx_id = ?, proof_text = ?, status = 'review', auto_verified = ? WHERE id = ?").run(
    txId,
    rawTx,
    result.verified ? 1 : 0,
    orderId
  );
  alertAdmins(`Deposit #${orderId} needs review (${(Number(dep.amount_cents) / 100).toFixed(2)} USD, ${dep.method}).`);
  return c.json({ status: 'review', reason: isExpired ? `Late transfer submitted for review. ${result.reason}` : result.reason });
});

const HESAB_SUCCESS_STATUSES = new Set(['success', 'successful', 'succeeded', 'completed', 'complete', 'paid', 'approved', 'done']);

/**
 * Validates a HesabPay transaction (as reported by HesabPay's own API, never by a client or
 * webhook body) against a deposit order. Returns an error message, or null when it may be credited.
 */
function checkHesabDetail(
  dep: Record<string, unknown>,
  detail: { status: string; amountAfn: number; transactionDate?: string | null },
  afnPerUsd: number
): string | null {
  if (String(dep.method || '') !== 'hesabpay') return 'Deposit order not found.';
  if (!HESAB_SUCCESS_STATUSES.has(String(detail.status || '').toLowerCase())) {
    return `HesabPay transaction status is "${detail.status || 'unknown'}". Contact support if you were charged.`;
  }
  const expectedAfn = (Number(dep.amount_cents) / 100) * afnPerUsd;
  if (!(detail.amountAfn > 0) || detail.amountAfn < expectedAfn * 0.97) {
    return `Received ${detail.amountAfn} AFN is below the expected ${Math.ceil(expectedAfn)} AFN.`;
  }
  const createdMs = Number(dep.created_at || 0) * 1000;
  const txMs = detail.transactionDate ? Date.parse(detail.transactionDate) : NaN;
  if (createdMs > 0 && Number.isFinite(txMs) && txMs < createdMs - 24 * 60 * 60 * 1000) {
    return 'This HesabPay transaction is older than the deposit order.';
  }
  return null;
}

function approveHesabDeposit(orderId: number, txId: string, noteSuffix: string) {
  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!dep) return { ok: false as const, error: 'Deposit order not found.' };
  if (dep.status === 'approved') {
    const w = db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(Number(dep.user_id)) as { balance_cents: number } | undefined;
    return { ok: true as const, alreadyApproved: true, creditedCents: Number(dep.amount_cents), balanceCents: Number(w?.balance_cents || 0) };
  }
  const dup = db.prepare('SELECT id FROM deposit_requests WHERE tx_id = ? AND id != ?').get(txId, orderId);
  if (dup) return { ok: false as const, error: 'This HesabPay transaction ID was already used.' };

  const upd = db
    .prepare("UPDATE deposit_requests SET tx_id = ?, status = 'approved', auto_verified = 1 WHERE id = ? AND status IN ('pending', 'review')")
    .run(txId, orderId);
  if (!upd.changes) return { ok: false as const, error: `Deposit is ${dep.status}.` };

  const creditedCents = Number(dep.amount_cents);
  const wallet = creditWallet({
    userId: Number(dep.user_id),
    amountCents: creditedCents,
    type: 'deposit',
    referenceId: `hesab:${txId}`,
    note: `HesabPay #${orderId} (${noteSuffix})`,
  });
  addNotification({
    userId: Number(dep.user_id),
    titleEn: 'HesabPay Deposit Approved',
    titleFa: 'واریز حساب‌پی تایید شد',
    bodyEn: `+$${(creditedCents / 100).toFixed(2)} credited to your wallet via HesabPay.`,
    bodyFa: `مبلغ $${(creditedCents / 100).toFixed(2)} از طریق حساب‌پی به کیف پول شما اضافه شد.`,
    kind: 'success',
  });
  return { ok: true as const, alreadyApproved: false, creditedCents, balanceCents: wallet.balanceCents };
}

walletRoutes.post('/hesab-session', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const amountCents = Math.round(Number(body.amountCents || 0));
  if (!Number.isFinite(amountCents) || amountCents < 100 || amountCents > 1000000) {
    return c.json({ error: 'Amount must be between $1.00 and $10,000.00.' }, 400);
  }

  const cfg = getAllConfig();
  if (!cfg.hesabpayApiKey) {
    return c.json({ error: 'HesabPay is not configured by admin yet.', code: 'NOT_CONFIGURED' }, 400);
  }

  const amountAfn = Math.max(1, Math.round((amountCents / 100) * cfg.afnPerUsd * 100) / 100);
  const expiresAtSec = Math.floor(Date.now() / 1000) + 15 * 60;
  const ins = db
    .prepare(
      `INSERT INTO deposit_requests (user_id, amount_cents, method, expires_at, status)
       VALUES (?, ?, 'hesabpay', ?, 'pending')`
    )
    .run(user.id, amountCents, expiresAtSec);
  const orderId = Number(ins.lastInsertRowid);

  const reqUrl = new URL(c.req.url);
  const proto = c.req.header('x-forwarded-proto') || reqUrl.protocol.replace(':', '');
  const host = c.req.header('x-forwarded-host') || c.req.header('host') || reqUrl.host;
  const origin = String(body.origin || `${proto}://${host}`).replace(/\/+$/, '');
  const returnPath = c.get('authChannel') === 'web' ? '/panel/wallet' : '/tg-return';

  const res = await createHesabPayClient(cfg.hesabpayApiKey, cfg.hesabpayBaseUrl).createSession({
    orderId,
    amountAfn,
    title: `Gelim Wallet Top-Up #${orderId} ($${(amountCents / 100).toFixed(2)})`,
    email: user.email,
    // Inside Telegram the checkout opens in the phone's browser, which has no session: return via /tg-return.
    successUrl: `${origin}${returnPath}?hesab=success&orderId=${orderId}`,
    failureUrl: `${origin}${returnPath}?hesab=failure&orderId=${orderId}`,
  });

  if (!res.ok) {
    db.prepare("UPDATE deposit_requests SET status = 'rejected', proof_text = ? WHERE id = ?").run(res.error, orderId);
    return c.json({ error: res.error }, 502);
  }

  db.prepare('UPDATE deposit_requests SET proof_text = ? WHERE id = ?').run(res.sessionId, orderId);
  return c.json({
    orderId,
    sessionId: res.sessionId,
    checkoutUrl: res.url,
    amountCents,
    amountAfn,
    expiresAt: res.expiresAt,
    kabulDeadline: formatKabulTime(expiresAtSec * 1000),
  });
});

walletRoutes.post('/hesab-verify', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const orderId = Number(body.orderId || 0);
  const transactionId = String(body.transactionId || '').trim();
  if (!orderId || !transactionId) return c.json({ error: 'Order ID and HesabPay Transaction ID are required.' }, 400);

  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  if (!dep || Number(dep.user_id) !== user.id) return c.json({ error: 'Deposit order not found.' }, 404);
  if (dep.status === 'approved') {
    const w = db.prepare('SELECT balance_cents FROM wallets WHERE user_id = ?').get(user.id) as { balance_cents: number } | undefined;
    return c.json({ status: 'approved', creditedCents: Number(dep.amount_cents), balanceCents: Number(w?.balance_cents || 0) });
  }

  const cfg = getAllConfig();
  if (!cfg.hesabpayApiKey) return c.json({ error: 'HesabPay is not configured.', code: 'NOT_CONFIGURED' }, 400);

  const detail = await createHesabPayClient(cfg.hesabpayApiKey, cfg.hesabpayBaseUrl).getTransactionDetail(transactionId);
  if (!detail.ok) return c.json({ error: detail.error }, 400);

  const problem = checkHesabDetail(dep, detail, cfg.afnPerUsd);
  if (problem) return c.json({ error: problem }, 400);

  const approved = approveHesabDeposit(orderId, detail.transactionId, 'Verified');
  if (!approved.ok) return c.json({ error: approved.error }, 400);
  return c.json({ status: 'approved', creditedCents: approved.creditedCents, balanceCents: approved.balanceCents });
});

walletRoutes.post('/hesab-webhook', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const cfg = getAllConfig();
  if (!cfg.hesabpayApiKey) return c.json({ error: 'Not configured' }, 503);

  const sig = String(body.signature || '');
  const ts = String(body.timestamp || '');
  const valid = await createHesabPayClient(cfg.hesabpayApiKey, cfg.hesabpayBaseUrl).verifyWebhookSignature(sig, ts);
  if (!valid) return c.json({ error: 'Invalid webhook signature' }, 401);

  if (body.type === 'webhook.validation') {
    return c.json({ success: true });
  }

  const userRef = String(body.user_id || '');
  const match = /^dep_(\d+)$/.exec(userRef);
  if (!match) return c.json({ success: true });
  const orderId = Number(match[1]);

  if (body.success === true && body.transaction_id) {
    // The signature check does not cover the body, so never trust its fields: re-fetch the
    // transaction from HesabPay and validate it against the order before crediting.
    const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (!dep) return c.json({ success: true });
    const detail = await createHesabPayClient(cfg.hesabpayApiKey, cfg.hesabpayBaseUrl).getTransactionDetail(
      String(body.transaction_id)
    );
    if (!detail.ok) return c.json({ success: true });
    const problem = checkHesabDetail(dep, detail, cfg.afnPerUsd);
    if (problem) {
      console.warn('HesabPay webhook rejected', { orderId, problem });
      return c.json({ success: true });
    }
    approveHesabDeposit(orderId, detail.transactionId, 'Webhook');
  } else if (body.success === false) {
    db.prepare("UPDATE deposit_requests SET status = 'rejected' WHERE id = ? AND status = 'pending'").run(orderId);
  }
  return c.json({ success: true });
});

