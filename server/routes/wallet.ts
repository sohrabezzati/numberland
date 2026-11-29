import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthUser, requireAuth } from '../lib/auth.js';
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

type Env = { Variables: { user: AuthUser } };
export const walletRoutes = new Hono<Env>();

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
    const creditedCents = Math.max(Number(dep.amount_cents), result.paidCents || Number(dep.amount_cents));
    db.prepare("UPDATE deposit_requests SET tx_id = ?, proof_text = ?, status = 'approved', auto_verified = 1 WHERE id = ?").run(
      txId,
      rawTx,
      orderId
    );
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
  return c.json({ status: 'review', reason: isExpired ? `Late transfer submitted for review. ${result.reason}` : result.reason });
});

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

  const res = await createHesabPayClient(cfg.hesabpayApiKey, cfg.hesabpayBaseUrl).createSession({
    orderId,
    amountAfn,
    title: `YekTap Wallet Top-Up #${orderId} ($${(amountCents / 100).toFixed(2)})`,
    email: user.email,
    successUrl: `${origin}/panel/wallet?hesab=success&orderId=${orderId}`,
    failureUrl: `${origin}/panel/wallet?hesab=failure&orderId=${orderId}`,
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

  if (detail.status && /(fail|cancel|reject|declin)/i.test(detail.status)) {
    return c.json({ error: `HesabPay transaction status is "${detail.status}".` }, 400);
  }

  const expectedAfn = (Number(dep.amount_cents) / 100) * cfg.afnPerUsd;
  if (detail.amountAfn > 0 && detail.amountAfn < expectedAfn * 0.88) {
    return c.json({ error: `Received ${detail.amountAfn} AFN is below expected ${Math.round(expectedAfn)} AFN.` }, 400);
  }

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
    approveHesabDeposit(orderId, String(body.transaction_id), 'Webhook');
  } else if (body.success === false) {
    db.prepare("UPDATE deposit_requests SET status = 'rejected' WHERE id = ? AND status = 'pending'").run(orderId);
  }
  return c.json({ success: true });
});

