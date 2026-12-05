import crypto from 'node:crypto';
import { Hono } from 'hono';
import { db } from '../../db/index.js';
import {
  addNotification,
  creditPoints,
  creditWallet,
  debitPointsAtomic,
  debitWalletAtomic,
  getAllConfig,
  getNumSetting,
  getPlatformStats,
  getSetting,
  setSetting,
  usdToCents,
} from '../../lib/store.js';
import { createProSmmClient, PROSMM_API_URL } from '../../lib/prosmm.js';
import { createProdSellerClient } from '../../lib/prodseller.js';
import { maskSecret } from '../../lib/secrets.js';
import { getVendorSecrets, listVendors } from '../../catalog/vendorStore.js';
import { getAdapter } from '../../catalog/vendors/registry.js';
import { aiActive } from '../../catalog/scheduler.js';
import { workerStatus } from '../../catalog/translationWorker.js';
import { type AdminEnv, auditFrom, ownerOnly } from '../auth.js';
import { broadcastTelegram } from '../../notify/outbox.js';
import { buyNumber, numbersClient, refreshActivation, refundOrder } from '../../services/numbers.js';
import { botApi, getBotToken } from '../../lib/telegram.js';
import { miniAppUrl } from '../../notify/outbox.js';

export const opsRoutes = new Hono<AdminEnv>();

const count = (sql: string, ...p: (string | number)[]) => Number((db.prepare(sql).get(...p) as { n: number }).n);

// ---------- Dashboard ----------

let balanceCache: { at: number; data: Record<string, unknown> } | null = null;

async function vendorBalances() {
  if (balanceCache && Date.now() - balanceCache.at < 60_000) return balanceCache.data;
  const out: Record<string, unknown> = {};
  await Promise.all(
    listVendors()
      .filter((v) => v.enabled)
      .map(async (v) => {
        const a = getAdapter(v.adapter);
        if (!a) return;
        const { apiKey, baseUrl } = getVendorSecrets(v.id);
        out[v.id] = await a.testConnection({ vendor: v, apiKey, baseUrl }).catch((e: Error) => ({ ok: false, error: e.message }));
      }),
  );
  balanceCache = { at: Date.now(), data: out };
  return out;
}

opsRoutes.get('/dashboard', async (c) => {
  const stats = getPlatformStats();
  const day = Math.floor(Date.now() / 1000) - 86400;
  const vendors = listVendors().map((v) => {
    const last = db.prepare('SELECT * FROM sync_runs WHERE vendor_id = ? ORDER BY id DESC LIMIT 1').get(v.id) as Record<string, unknown> | undefined;
    return {
      id: v.id,
      name: v.name,
      kind: v.kind,
      enabled: v.enabled,
      lastSyncAt: v.lastSyncAt,
      lastStatus: v.lastStatus,
      lastError: last?.error_summary ?? null,
      lastDurationMs: last?.duration_ms ?? null,
      items: count('SELECT COUNT(*) n FROM catalog_items WHERE vendor_id = ?', v.id),
      published: count("SELECT COUNT(*) n FROM catalog_items WHERE vendor_id = ? AND status = 'published'", v.id),
      failedRuns24h: count("SELECT COUNT(*) n FROM sync_runs WHERE vendor_id = ? AND status = 'failed' AND started_at >= ?", v.id, day),
    };
  });
  const queue = Object.fromEntries(
    (db.prepare('SELECT status, COUNT(*) n FROM translation_jobs GROUP BY status').all() as { status: string; n: number }[]).map((r) => [r.status, Number(r.n)]),
  );
  const ws = workerStatus();
  return c.json({
    stats,
    vendors,
    balances: await vendorBalances(),
    queue,
    ai: { active: aiActive(), pausedUntil: ws.pausedUntil, pauseReason: ws.pauseReason },
    pendingDeposits: count("SELECT COUNT(*) n FROM deposit_requests WHERE status IN ('pending','review')"),
    telegram: {
      configured: Boolean(getBotToken()),
      queued: count("SELECT COUNT(*) n FROM telegram_outbox WHERE status = 'queued'"),
      failed24h: count("SELECT COUNT(*) n FROM telegram_outbox WHERE status = 'failed' AND created_at >= ?", day),
      sent24h: count("SELECT COUNT(*) n FROM telegram_outbox WHERE status = 'sent' AND sent_at >= ?", day),
      blockedBot: count('SELECT COUNT(*) n FROM users WHERE tg_bot_blocked = 1'),
      telegramUsers: count('SELECT COUNT(*) n FROM users WHERE telegram_id IS NOT NULL'),
      migratedUsers: count("SELECT COUNT(*) n FROM migration_map WHERE source = 'tg_user'"),
    },
    alerts: {
      priceAlerts: count('SELECT COUNT(*) n FROM catalog_items WHERE price_alert IS NOT NULL'),
      failedTranslations: count("SELECT COUNT(*) n FROM catalog_items WHERE translation_state = 'failed'"),
      failedRuns24h: count("SELECT COUNT(*) n FROM sync_runs WHERE status = 'failed' AND started_at >= ?", day),
      partialRuns24h: count("SELECT COUNT(*) n FROM sync_runs WHERE status = 'partial' AND started_at >= ?", day),
    },
    catalog: Object.fromEntries(
      (db.prepare('SELECT status, COUNT(*) n FROM catalog_items GROUP BY status').all() as { status: string; n: number }[]).map((r) => [r.status, Number(r.n)]),
    ),
  });
});

// ---------- Deposits ----------

opsRoutes.get('/deposits', (c) => {
  const status = String(c.req.query('status') || 'pending_all');
  const where = status === 'all' ? '' : "WHERE d.status IN ('pending', 'review')";
  const rows = db
    .prepare(
      `SELECT d.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
       FROM deposit_requests d JOIN users u ON u.id = d.user_id ${where} ORDER BY d.id DESC LIMIT 100`,
    )
    .all() as Record<string, unknown>[];
  return c.json({
    deposits: rows.map((r) => ({
      id: Number(r.id),
      userId: Number(r.user_id),
      userName: String(r.user_name || ''),
      userContact: String(r.user_email || r.user_phone || ''),
      amountCents: Number(r.amount_cents),
      method: String(r.method),
      txId: r.tx_id ? String(r.tx_id) : null,
      proofText: r.proof_text ? String(r.proof_text) : null,
      status: String(r.status),
      createdAt: Number(r.created_at || 0),
    })),
  });
});

opsRoutes.post('/deposits/:id/resolve', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  const action = body.action === 'approve' ? 'approved' : 'rejected';
  const dep = db.prepare('SELECT * FROM deposit_requests WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!dep) return c.json({ error: 'Deposit not found.' }, 404);
  // Guarded transition: only pending/review can be resolved, exactly once.
  const upd = db.prepare("UPDATE deposit_requests SET status = ? WHERE id = ? AND status IN ('pending', 'review')").run(action, id);
  if (!upd.changes) return c.json({ error: `Deposit already ${dep.status}.` }, 409);
  if (action === 'approved') {
    creditWallet({ userId: Number(dep.user_id), amountCents: Number(dep.amount_cents), type: 'deposit', referenceId: `dep:${id}`, note: `Approved Deposit #${id} (${dep.method})` });
  }
  auditFrom(c, `deposit.${action}`, { targetType: 'deposit', targetId: id, before: { status: dep.status }, after: { status: action, amountCents: dep.amount_cents } });
  try {
    const usd = (Number(dep.amount_cents) / 100).toFixed(2);
    addNotification(
      action === 'approved'
        ? { userId: Number(dep.user_id), titleEn: `Deposit #${id} Approved`, titleFa: `واریز #${id} تایید شد`, bodyEn: `+$${usd} credited to your wallet.`, bodyFa: `مبلغ $${usd} به کیف پول شما اضافه شد.`, kind: 'success' }
        : { userId: Number(dep.user_id), titleEn: `Deposit #${id} Rejected`, titleFa: `واریز #${id} رد شد`, bodyEn: 'Your deposit request could not be verified. Contact support if needed.', bodyFa: 'درخواست واریز شما تایید نشد. در صورت نیاز با پشتیبانی تماس بگیرید.', kind: 'warning' },
    );
  } catch {}
  // "Pay for one number" deposits: once approved here, buy the number the customer paid for
  // (a normal wallet purchase — if it fails, the money simply stays in their wallet).
  let purchase: { ok: boolean; error?: string; phoneNumber?: unknown } | null = null;
  if (action === 'approved' && dep.target_service && dep.target_country) {
    const r = await buyNumber(Number(dep.user_id), { serviceCode: String(dep.target_service), countryId: String(dep.target_country), paymentMethod: 'wallet', source: 'deposit' });
    purchase = r.ok ? { ok: true, phoneNumber: r.data.phoneNumber } : { ok: false, error: r.error };
    const phone = r.ok ? `+${String(r.data.phoneNumber).replace(/^\+/, '')}` : '';
    addNotification(
      r.ok
        ? { userId: Number(dep.user_id), titleEn: `Your number is ready: ${phone}`, titleFa: `شماره شما آماده است: ${phone}`, bodyEn: 'Use it now — the SMS code will be sent to you here.', bodyFa: 'همین حالا استفاده کنید — کد پیامک همین‌جا برای شما ارسال می‌شود.', kind: 'success', link: '/panel/orders' }
        : { userId: Number(dep.user_id), titleEn: 'Number not available right now', titleFa: 'شماره فعلاً موجود نیست', bodyEn: 'Your payment is in your wallet — pick another country or try again later.', bodyFa: 'مبلغ پرداختی در کیف پول شماست — کشور دیگری انتخاب کنید یا بعداً دوباره امتحان کنید.', kind: 'warning', link: '/panel/numbers' },
    );
  }
  return c.json({ ok: true, status: action, purchase });
});

// ---------- Orders ----------

type Kind = 'numbers' | 'smm' | 'digital';
const TABLE: Record<Kind, string> = { numbers: 'orders', smm: 'smm_orders', digital: 'digital_orders' };
const kindOf = (v: unknown): Kind => (v === 'smm' || v === 'digital' ? v : 'numbers');

function parseArr(v: unknown): string[] {
  try {
    const a = JSON.parse(String(v || '[]'));
    return Array.isArray(a) ? a.map(String) : [];
  } catch {
    return [];
  }
}

function orderView(kind: Kind, o: Record<string, unknown>) {
  const base = {
    id: Number(o.id),
    key: String(o.id),
    userId: Number(o.user_id),
    userName: String(o.user_name || ''),
    userEmail: String(o.user_email || ''),
    status: String(o.status),
    retailCents: Number(o.retail_cents || 0),
    wholesaleCents: Number(o.wholesale_cents || 0),
    commissionCents: Number(o.commission_cents || 0),
    paymentMethod: String(o.payment_method || 'wallet'),
    pointsSpent: Number(o.points_spent || 0),
    refunded: Boolean(o.refunded),
    createdAt: Number(o.created_at || 0),
  };
  if (kind === 'numbers') {
    return { ...base, activationId: String(o.activation_id), phoneNumber: String(o.phone_number), serviceCode: String(o.service_code), countryId: String(o.country_id), smsCode: o.sms_code ? String(o.sms_code) : null };
  }
  let title: Record<string, string> | null = null;
  try {
    title = o.title_i18n_json ? JSON.parse(String(o.title_i18n_json)) : null;
  } catch {}
  if (kind === 'smm') {
    return {
      ...base,
      providerOrderId: String(o.provider_order_id),
      vendorId: o.vendor_id ? String(o.vendor_id) : 'prosmm',
      catalogItemId: o.catalog_item_id ? Number(o.catalog_item_id) : null,
      serviceId: Number(o.service_id),
      serviceName: String(o.service_name_en),
      serviceNameFa: o.service_name_fa ? String(o.service_name_fa) : null,
      title,
      category: String(o.category_en || ''),
      link: String(o.link),
      quantity: Number(o.quantity),
      startCount: o.start_count ? String(o.start_count) : null,
      remains: o.remains ? String(o.remains) : null,
      refillAllowed: Boolean(o.refill_allowed),
      cancelAllowed: Boolean(o.cancel_allowed),
    };
  }
  return {
    ...base,
    providerOrderId: String(o.provider_order_id),
    catalogItemId: o.catalog_item_id ? Number(o.catalog_item_id) : null,
    productId: String(o.product_id),
    productName: String(o.product_name),
    title,
    quantity: Number(o.quantity || 1),
    deliveryType: String(o.delivery_type || 'instant'),
    activationEmails: parseArr(o.activation_emails),
    deliveredKeys: parseArr(o.delivered_keys),
    activationInstructions: parseArr(o.activation_instructions).join('\n') || null,
  };
}

opsRoutes.get('/orders', (c) => {
  const kind = kindOf(c.req.query('kind'));
  const status = String(c.req.query('status') || 'all');
  const q = String(c.req.query('q') || '').trim();
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const pageSize = 25;
  const t = TABLE[kind];
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (status === 'refunded') where.push('o.refunded = 1');
  if (status === 'open') where.push("o.refunded = 0 AND lower(o.status) NOT IN ('ok','completed','canceled','cancelled','cancel','failed','partial','delivered')");
  if (q) {
    const like = `%${q}%`;
    const cols =
      kind === 'numbers'
        ? ['o.activation_id', 'o.phone_number', 'o.service_code']
        : kind === 'smm'
          ? ['o.provider_order_id', 'o.service_name_en', 'o.service_name_fa', 'o.link']
          : ['o.provider_order_id', 'o.product_name'];
    where.push(`(${[...cols, 'u.email', 'u.name'].map((col) => `${col} LIKE ?`).join(' OR ')} OR CAST(o.id AS TEXT) = ? OR CAST(o.user_id AS TEXT) = ?)`);
    params.push(...[...cols, 'u.email', 'u.name'].map(() => like), q, q);
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = `FROM ${t} o LEFT JOIN users u ON u.id = o.user_id ${w}`;
  const total = count(`SELECT COUNT(*) n ${from}`, ...params);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(page, totalPages - 1);
  const rows = db.prepare(`SELECT o.*, u.name AS user_name, u.email AS user_email ${from} ORDER BY o.id DESC LIMIT ? OFFSET ?`).all(...params, pageSize, p * pageSize) as Record<string, unknown>[];
  return c.json({ kind, orders: rows.map((r) => orderView(kind, r)), total, page: p, totalPages });
});

function loadOrder(kind: Kind, key: unknown) {
  return db.prepare(`SELECT * FROM ${TABLE[kind]} WHERE id = ?`).get(Number(key)) as Record<string, unknown> | undefined;
}

/** Full refund of any order. Idempotent: the refunded flag flips first, so it can pay out once. */
opsRoutes.post('/orders/refund', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const kind = kindOf(body.kind);
  const o = loadOrder(kind, body.key);
  if (!o) return c.json({ error: 'Order not found.' }, 404);
  const flip = db.prepare(`UPDATE ${TABLE[kind]} SET refunded = 1 WHERE id = ? AND refunded = 0`).run(Number(o.id));
  if (!flip.changes) return c.json({ error: 'This order was already refunded.' }, 409);
  const ref = `${kind}:${o.id}`;
  let refundedCents = 0;
  let refundedPoints = 0;
  if (o.payment_method === 'points' && Number(o.points_spent) > 0) {
    creditPoints({ userId: Number(o.user_id), amountPoints: Number(o.points_spent), type: 'refund', referenceId: ref, note: `Admin refund ${ref}` });
    refundedPoints = Number(o.points_spent);
  } else if (Number(o.retail_cents) > 0) {
    creditWallet({ userId: Number(o.user_id), amountCents: Number(o.retail_cents), type: 'refund', referenceId: ref, note: `Admin refund ${ref}` });
    refundedCents = Number(o.retail_cents);
  }
  auditFrom(c, 'order.refund', { targetType: kind, targetId: Number(o.id), after: { refundedCents, refundedPoints, userId: o.user_id } });
  try {
    addNotification({ userId: Number(o.user_id), titleEn: 'Order refunded', titleFa: 'سفارش بازپرداخت شد', bodyEn: 'An administrator refunded one of your orders.', bodyFa: 'یکی از سفارش‌های شما توسط پشتیبانی بازپرداخت شد.', kind: 'info' });
  } catch {}
  return c.json({ ok: true, refundedCents, refundedPoints });
});

/** Manual status override (bookkeeping only; never moves money). */
opsRoutes.post('/orders/status', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const kind = kindOf(body.kind);
  const o = loadOrder(kind, body.key);
  if (!o) return c.json({ error: 'Order not found.' }, 404);
  const status = String(body.status || '').trim().slice(0, 40);
  if (!status) return c.json({ error: 'Status is required.' }, 400);
  db.prepare(`UPDATE ${TABLE[kind]} SET status = ? WHERE id = ?`).run(status, Number(o.id));
  auditFrom(c, 'order.status', { targetType: kind, targetId: Number(o.id), before: { status: o.status }, after: { status } });
  return c.json({ ok: true, status });
});

/** Hero-SMS overview for admins: balance, today's stats, live provider activations, recent history. */
opsRoutes.get('/numbers/provider', async (c) => {
  const client = numbersClient();
  if (!client) return c.json({ configured: false });
  const now = new Date();
  const from = new Date(now.getTime() - 7 * 86400_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const to = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const [balance, stats, active, history] = await Promise.all([
    client.getBalance().catch((e: Error) => ({ ok: false as const, error: e.message })),
    client.getStats().catch((e: Error) => ({ ok: false as const, error: e.message })),
    client.getActive(1, 50).catch((e: Error) => ({ ok: false as const, error: e.message })),
    client.getHistory(from, to, 1, 50).catch((e: Error) => ({ ok: false as const, error: e.message })),
  ]);
  const local = db
    .prepare(
      `SELECT order_type, status, COUNT(*) n, COALESCE(SUM(retail_cents + extra_retail_cents),0) retail, COALESCE(SUM(wholesale_cents),0) wholesale
       FROM orders WHERE created_at >= unixepoch() - 7 * 86400 GROUP BY order_type, status`,
    )
    .all();
  return c.json({ configured: true, balance, stats, active, history, local });
});

/** Provider-side actions on an order (check status, next SMS, complete, cancel, refill). */
opsRoutes.post('/orders/:kind/:id/provider', async (c) => {
  const kind = kindOf(c.req.param('kind'));
  const o = loadOrder(kind, c.req.param('id'));
  if (!o) return c.json({ error: 'Order not found.' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const action = String(body.action || 'check');
  const cfg = getAllConfig();

  if (kind === 'numbers') {
    const client = numbersClient();
    if (!client) return c.json({ error: 'Provider not configured.' }, 400);
    const id = String(o.activation_id);
    if (action !== 'check') {
      let r: { ok: boolean; error?: string };
      if (action === 'next_sms') r = await client.requestResend(id);
      else if (action === 'complete') r = await client.finish(id);
      else if (action === 'cancel') r = await client.cancel(id);
      else return c.json({ error: 'Unsupported action.' }, 400);
      auditFrom(c, `order.provider.${action}`, { targetType: kind, targetId: Number(o.id), after: { ok: r.ok } });
      if (!r.ok) return c.json({ error: r.error }, 400);
      if (action === 'complete' || action === 'cancel') {
        db.prepare('UPDATE orders SET status = ?, updated_at = unixepoch() WHERE id = ?').run(action === 'cancel' ? 'CANCEL' : 'COMPLETE', Number(o.id));
      }
      // A successful provider cancel means Hero-SMS refunded us: refund the customer (idempotent).
      if (action === 'cancel') {
        const refunded = refundOrder(o, 'Cancelled by admin', true);
        return c.json({ ok: true, state: 'CANCEL', ...refunded });
      }
    }
    const st = await refreshActivation(o);
    return c.json(st.ok ? { ok: true, state: st.state, code: st.code, order: st.order } : { ok: false, error: st.error });
  }

  if (kind === 'smm') {
    const { apiKey, baseUrl } = getVendorSecrets(o.vendor_id ? String(o.vendor_id) : 'prosmm');
    if (!apiKey) return c.json({ error: 'Provider not configured.' }, 400);
    const client = createProSmmClient(apiKey, baseUrl || PROSMM_API_URL);
    const pid = String(o.provider_order_id);
    if (action === 'refill' || action === 'cancel') {
      const r = action === 'refill' ? await client.createRefill(pid) : await client.cancelOrder(pid);
      auditFrom(c, `order.provider.${action}`, { targetType: kind, targetId: Number(o.id), after: { ok: r.ok } });
      if (!r.ok) return c.json({ error: r.error }, 400);
      return c.json({ ok: true, status: action });
    }
    const st = await client.getOrderStatus(pid);
    if (!st.ok) return c.json({ error: st.error }, 400);
    db.prepare('UPDATE smm_orders SET status = ?, start_count = ?, remains = ? WHERE id = ?').run(st.status, st.startCount, st.remains, Number(o.id));
    return c.json({ ok: true, status: st.status, remains: st.remains });
  }

  const { apiKey } = getVendorSecrets('prodseller');
  if (!apiKey) return c.json({ error: 'Provider not configured.' }, 400);
  const st = await createProdSellerClient(apiKey).getOrder(String(o.provider_order_id));
  if (!st.ok) return c.json({ error: st.error }, 400);
  db.prepare(
    'UPDATE digital_orders SET status = ?, delivered_keys = COALESCE(?, delivered_keys), activation_instructions = COALESCE(?, activation_instructions) WHERE id = ?',
  ).run(st.status, st.deliveredKeys.length ? JSON.stringify(st.deliveredKeys) : null, st.activationInstructions.length ? JSON.stringify(st.activationInstructions) : null, Number(o.id));
  return c.json({ ok: true, status: st.status });
});

// ---------- Users ----------

opsRoutes.get('/users', (c) => {
  const q = String(c.req.query('q') || '').trim().replace(/^@/, '');
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const pageSize = 20;
  const kind = String(c.req.query('kind') || 'all');
  const conds: string[] = [];
  const params: unknown[] = [];
  if (q) {
    conds.push('(u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR CAST(u.id AS TEXT) = ? OR u.telegram_username LIKE ? OR CAST(u.telegram_id AS TEXT) = ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, q, `%${q}%`, q);
  }
  if (kind === 'telegram') conds.push("u.auth_kind = 'telegram'");
  else if (kind === 'web') conds.push("u.auth_kind <> 'telegram' AND u.telegram_id IS NULL");
  else if (kind === 'linked') conds.push("u.auth_kind <> 'telegram' AND u.telegram_id IS NOT NULL");
  if (kind !== 'merged') conds.push('u.merged_into IS NULL');
  else conds.push('u.merged_into IS NOT NULL');
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const total = count(`SELECT COUNT(*) n FROM users u ${where}`, ...(params as any[]));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(page, totalPages - 1);
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.created_at, u.telegram_id, u.telegram_username, u.auth_kind, u.merged_into, u.tg_bot_blocked,
              COALESCE(w.balance_cents, 0) AS balance_cents, COALESCE(w.total_deposited_cents, 0) AS total_deposited_cents,
              COALESCE(w.total_spent_cents, 0) AS total_spent_cents, COALESCE(w.points_balance, 0) AS points_balance,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) + (SELECT COUNT(*) FROM smm_orders s WHERE s.user_id = u.id)
                + (SELECT COUNT(*) FROM digital_orders d WHERE d.user_id = u.id) AS order_count,
              (SELECT COUNT(*) FROM referrals r WHERE r.referrer_user_id = u.id) AS referral_count
       FROM users u LEFT JOIN wallets w ON w.user_id = u.id ${where} ORDER BY u.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...(params as any[]), pageSize, p * pageSize) as Record<string, unknown>[];
  return c.json({
    users: rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      email: r.email ? String(r.email) : null,
      phone: r.phone ? String(r.phone) : null,
      role: String(r.role),
      status: String(r.status),
      balanceCents: Number(r.balance_cents || 0),
      totalDepositedCents: Number(r.total_deposited_cents || 0),
      totalSpentCents: Number(r.total_spent_cents || 0),
      pointsBalance: Number(r.points_balance || 0),
      orderCount: Number(r.order_count || 0),
      referralCount: Number(r.referral_count || 0),
      createdAt: Number(r.created_at || 0),
      telegramId: r.telegram_id ? Number(r.telegram_id) : null,
      telegramUsername: r.telegram_username ? String(r.telegram_username) : null,
      authKind: String(r.auth_kind || 'password'),
      mergedInto: r.merged_into ? Number(r.merged_into) : null,
      botBlocked: Boolean(r.tg_bot_blocked),
    })),
    total,
    page: p,
    totalPages,
  });
});

/** Disconnects a user's Telegram account (e.g. a customer lost access to it). Owner only. */
opsRoutes.post('/users/:id/telegram-unlink', ownerOnly, async (c) => {
  const id = Number(c.req.param('id'));
  const u = db.prepare('SELECT telegram_id, auth_kind, email, phone, google_sub FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!u?.telegram_id) return c.json({ error: 'No Telegram account is connected.' }, 400);
  if (u.auth_kind === 'telegram' && !u.email && !u.phone && !u.google_sub) {
    return c.json({ error: 'This account only signs in with Telegram — unlinking would lock the customer out.' }, 400);
  }
  db.prepare('UPDATE users SET telegram_id = NULL, telegram_username = NULL WHERE id = ?').run(id);
  auditFrom(c, 'user.telegram_unlink', { targetType: 'user', targetId: id, before: { telegramId: u.telegram_id } });
  return c.json({ ok: true });
});

opsRoutes.post('/users/:id/adjust', async (c) => {
  const actor = c.get('admin');
  const targetId = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  const kind = String(body.kind || '');
  const amount = Number(body.amount);
  const note = String(body.note || 'Admin adjustment').trim().slice(0, 200);
  if (!Number.isFinite(amount) || amount <= 0) return c.json({ error: 'Amount must be positive.' }, 400);
  if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(targetId)) return c.json({ error: 'User not found.' }, 404);
  // Staff admins have a per-adjustment ceiling; the owner does not.
  const limitUsd = getNumSetting('admin_adjust_limit_usd', 50, 0);
  const asUsd = kind.endsWith('_usd') ? amount : amount / Math.max(1, getAllConfig().pointsPerUsd);
  if (actor.role !== 'owner' && asUsd > limitUsd) {
    return c.json({ error: `Adjustments above $${limitUsd} need the owner.`, code: 'OWNER_ONLY' }, 403);
  }

  let res: unknown;
  if (kind === 'credit_usd') {
    const cents = usdToCents(amount);
    res = creditWallet({ userId: targetId, amountCents: cents, type: 'admin_credit', note });
    try {
      addNotification({ userId: targetId, titleEn: 'Wallet Credited', titleFa: 'شارژ کیف پول', bodyEn: `+$${(cents / 100).toFixed(2)} added (${note}).`, bodyFa: `مبلغ $${(cents / 100).toFixed(2)} به حساب شما اضافه شد (${note}).`, kind: 'success' });
    } catch {}
  } else if (kind === 'debit_usd') {
    const r = debitWalletAtomic({ userId: targetId, amountCents: usdToCents(amount), type: 'admin_debit', note });
    if (!r.ok) return c.json({ error: 'User has insufficient USD balance.' }, 400);
    res = r.wallet;
  } else if (kind === 'credit_points') {
    res = creditPoints({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_credit', note });
  } else if (kind === 'debit_points') {
    const r = debitPointsAtomic({ userId: targetId, amountPoints: Math.round(amount), type: 'admin_debit', note });
    if (!r.ok) return c.json({ error: 'User has insufficient points.' }, 400);
    res = r.wallet;
  } else {
    return c.json({ error: 'Invalid adjustment kind.' }, 400);
  }
  auditFrom(c, `wallet.${kind}`, { targetType: 'user', targetId, after: { amount, note } });
  return c.json({ ok: true, wallet: res });
});

opsRoutes.post('/users/:id/status', async (c) => {
  const actor = c.get('admin');
  const targetId = Number(c.req.param('id'));
  if (targetId === actor.id) return c.json({ error: 'You cannot modify your own role/status.' }, 400);
  const body = await c.req.json().catch(() => ({}));
  const target = db.prepare('SELECT role, status FROM users WHERE id = ?').get(targetId) as { role?: string; status?: string } | undefined;
  if (!target) return c.json({ error: 'User not found.' }, 404);
  if (target.role === 'owner' || (target.role === 'admin' && actor.role !== 'owner')) return c.json({ error: 'You cannot modify this account.' }, 403);
  if ((body.role === 'user' || body.role === 'admin') && actor.role !== 'owner') return c.json({ error: 'Only the owner can change roles.', code: 'OWNER_ONLY' }, 403);
  if (body.status === 'active' || body.status === 'blocked') {
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(body.status, targetId);
    if (body.status === 'blocked') {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
      db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(targetId);
    }
  }
  if (body.role === 'user' || body.role === 'admin') {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(body.role, targetId);
    if (body.role === 'user') db.prepare('DELETE FROM admin_sessions WHERE user_id = ?').run(targetId);
  }
  auditFrom(c, 'user.update', { targetType: 'user', targetId, before: target, after: { role: body.role, status: body.status } });
  return c.json({ ok: true });
});

// ---------- Promos ----------

opsRoutes.get('/promos', (c) => {
  const rows = db.prepare('SELECT * FROM promo_codes ORDER BY id DESC LIMIT 100').all() as Record<string, unknown>[];
  return c.json({
    promos: rows.map((r) => ({
      id: Number(r.id),
      code: String(r.code),
      titleEn: String(r.title_en),
      titleFa: String(r.title_fa),
      rewardType: String(r.reward_type),
      rewardValue: Number(r.reward_value),
      maxUses: Number(r.max_uses),
      usedCount: Number(r.used_count),
      featured: Boolean(r.featured),
      active: Boolean(r.active),
      createdAt: Number(r.created_at || 0),
    })),
  });
});

opsRoutes.post('/promos', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const titleEn = String(body.titleEn || `Gift Code ${code}`).trim();
  const titleFa = String(body.titleFa || `کد هدیه ${code}`).trim();
  const rewardType = body.rewardType === 'wallet' ? 'wallet' : 'points';
  const rewardValue = Math.round(Number(body.rewardValue || 0));
  const maxUses = Math.max(1, Math.round(Number(body.maxUses || 100)));
  if (code.length < 3 || rewardValue <= 0) return c.json({ error: 'Valid code (3+ chars) and positive reward are required.' }, 400);
  try {
    const res = db
      .prepare('INSERT INTO promo_codes (code, title_en, title_fa, reward_type, reward_value, max_uses, featured, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
      .run(code, titleEn, titleFa, rewardType, rewardValue, maxUses, body.featured ? 1 : 0);
    auditFrom(c, 'promo.create', { targetType: 'promo', targetId: Number(res.lastInsertRowid), after: { code, rewardType, rewardValue, maxUses } });
    return c.json({ ok: true, id: Number(res.lastInsertRowid), code });
  } catch {
    return c.json({ error: 'Promo code already exists.' }, 409);
  }
});

opsRoutes.patch('/promos/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = await c.req.json().catch(() => ({}));
  if (body.active !== undefined) db.prepare('UPDATE promo_codes SET active = ? WHERE id = ?').run(body.active ? 1 : 0, id);
  if (body.featured !== undefined) db.prepare('UPDATE promo_codes SET featured = ? WHERE id = ?').run(body.featured ? 1 : 0, id);
  auditFrom(c, 'promo.update', { targetType: 'promo', targetId: id, after: { active: body.active, featured: body.featured } });
  return c.json({ ok: true });
});

opsRoutes.delete('/promos/:id', (c) => {
  const id = Number(c.req.param('id'));
  db.prepare('DELETE FROM promo_codes WHERE id = ?').run(id);
  auditFrom(c, 'promo.delete', { targetType: 'promo', targetId: id });
  return c.json({ ok: true });
});

// ---------- Broadcast ----------

opsRoutes.post('/broadcast', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const titleEn = String(body.titleEn || '').trim();
  const titleFa = String(body.titleFa || titleEn).trim();
  const bodyEn = String(body.bodyEn || '').trim();
  const bodyFa = String(body.bodyFa || bodyEn).trim();
  if (!titleEn || !bodyEn) return c.json({ error: 'Title and message are required.' }, 400);
  const users = db.prepare("SELECT id FROM users WHERE status = 'active'").all() as { id: number }[];
  const stmt = db.prepare("INSERT INTO notifications (user_id, title_en, title_fa, body_en, body_fa, kind) VALUES (?, ?, ?, ?, ?, 'info')");
  for (let i = 0; i < users.length; i += 500) {
    db.exec('BEGIN');
    try {
      for (const u of users.slice(i, i + 500)) stmt.run(u.id, titleEn, titleFa, bodyEn, bodyFa);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  const telegram = body.telegram === false ? 0 : broadcastTelegram(titleFa, bodyFa, titleEn, bodyEn);
  auditFrom(c, 'broadcast.send', { after: { titleEn, recipients: users.length, telegram } });
  return c.json({ ok: true, sent: users.length, telegram });
});

// ---------- Settings (secrets masked, write-only; owner only to change) ----------

const SECRET_FIELDS: Array<[string, string]> = [
  ['providerApiKey', 'provider_api_key'],
  ['prosmmApiKey', 'prosmm_api_key'],
  ['prodsellerApiKey', 'prodseller_api_key'],
  ['hesabpayApiKey', 'hesabpay_api_key'],
  ['binanceApiKey', 'binance_api_key'],
  ['binanceApiSecret', 'binance_api_secret'],
  ['catalogExportToken', 'catalog_export_token'],
  ['telegramBotToken', 'telegram_bot_token'],
  ['botApiToken', 'bot_api_token'],
];

opsRoutes.get('/settings', (c) => {
  const cfg = getAllConfig();
  return c.json({
    markupPercent: cfg.markupPercent,
    smmMarkupPercent: cfg.smmMarkupPercent,
    digitalMarkupPercent: cfg.digitalMarkupPercent,
    afnPerUsd: cfg.afnPerUsd,
    pointsPerUsd: cfg.pointsPerUsd,
    referralRewardPoints: cfg.referralRewardPoints,
    referralWelcomePoints: cfg.referralWelcomePoints,
    binanceUid: cfg.binanceUid,
    usdtBep20: cfg.usdtBep20,
    usdcBep20: cfg.usdcBep20,
    adminAdjustLimitUsd: getNumSetting('admin_adjust_limit_usd', 50, 0),
    providerBaseUrl: cfg.providerBaseUrl,
    starsPerUsd: cfg.starsPerUsd,
    supportUsername: getSetting('support_username') || '',
    telegram: {
      botUsername: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '') || null,
      miniAppUrl: miniAppUrl('/panel'),
      tokenSet: Boolean(getBotToken()),
    },
    secrets: Object.fromEntries(SECRET_FIELDS.map(([f, k]) => [f, maskSecret(getSetting(k))])),
  });
});

opsRoutes.post('/settings', ownerOnly, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const pct = (v: unknown) => (Number(v) >= 0 && Number(v) <= 500 ? String(Number(v)) : null);
  const map: Array<[string, string, (v: unknown) => string | null]> = [
    ['markupPercent', 'markup_percent', pct],
    ['smmMarkupPercent', 'smm_markup_percent', pct],
    ['digitalMarkupPercent', 'digital_markup_percent', pct],
    ['afnPerUsd', 'afn_per_usd', (v) => (Number(v) > 0 && Number(v) <= 10000 ? String(Number(v)) : null)],
    ['pointsPerUsd', 'points_per_usd', (v) => (Number(v) >= 1 ? String(Math.round(Number(v))) : null)],
    ['referralRewardPoints', 'referral_reward_points', (v) => (Number(v) >= 0 ? String(Math.round(Number(v))) : null)],
    ['referralWelcomePoints', 'referral_welcome_points', (v) => (Number(v) >= 0 ? String(Math.round(Number(v))) : null)],
    ['adminAdjustLimitUsd', 'admin_adjust_limit_usd', (v) => (Number(v) >= 0 ? String(Number(v)) : null)],
    ['binanceUid', 'pay_binance_uid', (v) => String(v ?? '').trim()],
    ['usdtBep20', 'pay_usdt_bep20', (v) => String(v ?? '').trim()],
    ['usdcBep20', 'pay_usdc_bep20', (v) => String(v ?? '').trim()],
    ['starsPerUsd', 'stars_per_usd', (v) => (Number(v) >= 1 && Number(v) <= 10000 ? String(Math.round(Number(v))) : null)],
    ['supportUsername', 'support_username', (v) => String(v ?? '').trim().replace(/^@/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 32)],
    ['providerBaseUrl', 'provider_base_url', (v) => (/^https:\/\//.test(String(v || '')) ? String(v).trim() : null)],
    // Secrets: an empty string means "unchanged" (the UI never receives the stored value).
    ...SECRET_FIELDS.map(([f, k]) => [f, k, (v: unknown) => (String(v || '').trim() ? String(v).trim() : null)] as [string, string, (v: unknown) => string | null]),
  ];
  const changed: string[] = [];
  for (const [field, key, parse] of map) {
    if (body[field] === undefined) continue;
    const val = parse(body[field]);
    if (val !== null) {
      setSetting(key, val);
      changed.push(field);
    }
  }
  balanceCache = null;
  auditFrom(c, 'settings.update', { after: Object.fromEntries(changed.map((f) => [f, body[f]])) });
  return c.json({ ok: true, changed });
});

/** Generates a fresh bot API token (owner only). Returned once — paste it into the bot setup. */
opsRoutes.post('/settings/bot-api-token/rotate', ownerOnly, (c) => {
  const token = crypto.randomBytes(24).toString('base64url');
  setSetting('bot_api_token', token);
  auditFrom(c, 'settings.bot_api_token_rotate', {});
  return c.json({ ok: true, token });
});

/** Sends a test message to the signed-in admin's linked Telegram. */
opsRoutes.post('/telegram/test', async (c) => {
  const admin = c.get('admin');
  const row = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(admin.id) as { telegram_id: number | null } | undefined;
  if (!row?.telegram_id) return c.json({ error: 'Connect your Telegram on the website profile first.' }, 400);
  try {
    await botApi('sendMessage', { chat_id: row.telegram_id, text: '✅ Gelim admin: Telegram delivery works.' });
    return c.json({ ok: true });
  } catch (err) {
    return c.json({ error: (err as Error).message }, 502);
  }
});

/** Refunds a Telegram Stars payment to the payer and takes the credited amount back from the wallet. Owner only. */
opsRoutes.post('/stars/refund', ownerOnly, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const chargeId = String(body.chargeId || '').trim();
  const rc = db.prepare("SELECT * FROM payment_receipts WHERE provider = 'stars' AND external_id = ?").get(chargeId) as Record<string, unknown> | undefined;
  if (!rc) return c.json({ error: 'Stars payment not found.' }, 404);
  if (rc.status === 'refunded') return c.json({ error: 'Already refunded.' }, 409);
  const user = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(Number(rc.user_id)) as { telegram_id: number | null } | undefined;
  if (!user?.telegram_id) return c.json({ error: 'The payer no longer has Telegram connected.' }, 400);
  const cents = Number(rc.amount_cents || 0);
  // Take the credit back first (fails if already spent), then refund the Stars.
  const debit = debitWalletAtomic({ userId: Number(rc.user_id), amountCents: cents, type: 'admin_debit', referenceId: `stars_refund:${chargeId}`, note: 'Telegram Stars refunded' });
  if (!debit.ok) return c.json({ error: 'The customer has already spent this balance — cannot refund.', code: 'INSUFFICIENT_BALANCE' }, 400);
  try {
    await botApi('refundStarPayment', { user_id: user.telegram_id, telegram_payment_charge_id: chargeId });
  } catch (err) {
    creditWallet({ userId: Number(rc.user_id), amountCents: cents, type: 'refund', referenceId: `stars_refund_failed:${chargeId}`, note: 'Stars refund failed — balance restored' });
    return c.json({ error: `Telegram refused the refund: ${(err as Error).message}` }, 502);
  }
  db.prepare("UPDATE payment_receipts SET status = 'refunded', updated_at = unixepoch() WHERE key = ?").run(String(rc.key));
  auditFrom(c, 'stars.refund', { targetType: 'user', targetId: Number(rc.user_id), after: { chargeId, cents } });
  return c.json({ ok: true, refundedCents: cents });
});

opsRoutes.get('/stars/payments', (c) => {
  const rows = db
    .prepare(
      `SELECT r.external_id, r.user_id, r.amount_cents, r.status, r.created_at, r.meta_json, u.name, u.telegram_username
       FROM payment_receipts r LEFT JOIN users u ON u.id = r.user_id WHERE r.provider = 'stars' ORDER BY r.created_at DESC LIMIT 100`,
    )
    .all() as Record<string, unknown>[];
  return c.json({
    payments: rows.map((r) => {
      let stars: number | null = null;
      try {
        stars = Number(JSON.parse(String(r.meta_json || '{}')).stars) || null;
      } catch {}
      return { chargeId: String(r.external_id), userId: Number(r.user_id), userName: String(r.name || ''), telegramUsername: r.telegram_username ? String(r.telegram_username) : null, amountCents: Number(r.amount_cents || 0), stars, status: String(r.status), createdAt: Number(r.created_at) };
    }),
  });
});

// ---------- Audit log ----------

opsRoutes.get('/audit', (c) => {
  const page = Math.max(0, Number(c.req.query('page')) || 0);
  const action = String(c.req.query('action') || '').trim();
  const where = action ? 'WHERE a.action LIKE ?' : '';
  const params = action ? [`${action}%`] : [];
  const total = count(`SELECT COUNT(*) n FROM audit_log a ${where}`, ...params);
  const rows = db
    .prepare(`SELECT a.*, u.name AS actor_name, u.email AS actor_email FROM audit_log a LEFT JOIN users u ON u.id = a.actor_user_id ${where} ORDER BY a.id DESC LIMIT 50 OFFSET ?`)
    .all(...params, page * 50) as Record<string, unknown>[];
  return c.json({
    entries: rows.map((r) => ({
      id: Number(r.id),
      actor: r.actor_user_id ? { id: Number(r.actor_user_id), name: String(r.actor_name || ''), email: String(r.actor_email || '') } : null,
      action: String(r.action),
      targetType: r.target_type ? String(r.target_type) : null,
      targetId: r.target_id ? String(r.target_id) : null,
      before: r.before_json ? JSON.parse(String(r.before_json)) : null,
      after: r.after_json ? JSON.parse(String(r.after_json)) : null,
      ip: r.ip ? String(r.ip) : null,
      createdAt: Number(r.created_at),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / 50)),
  });
});
