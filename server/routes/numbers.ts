import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthUser, requireAuth } from '../lib/auth.js';
import {
  getAllConfig,
  usdToCents,
  calculateRequiredPoints,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  ensureWallet,
  addNotification,
} from '../lib/store.js';
import { createSecondNumberClient, applyMarkup, ActivationSetStatus } from '../lib/secondnumber.js';
import {
  ALL_COUNTRIES,
  POPULAR_COUNTRY_IDS,
  findService,
  findCountry,
  searchCountries,
} from '../lib/catalog.js';

type Env = { Variables: { user: AuthUser } };
export const numbersRoutes = new Hono<Env>();

const POPULAR_RANK = new Map(POPULAR_COUNTRY_IDS.map((id, idx) => [id, idx]));
const FALLBACK_IDS = ['16', '187', '36', '43', '48', '78', '6', '4', '22', '73', '15', '74', '62', '95'];

numbersRoutes.get('/prices', requireAuth, async (c) => {
  const serviceCode = String(c.req.query('serviceCode') || '').trim();
  const countryId = String(c.req.query('countryId') || '').trim();
  const countryQuery = String(c.req.query('countryQuery') || '').trim();
  if (!serviceCode) return c.json({ error: 'serviceCode is required' }, 400);

  const cfg = getAllConfig();
  if (!cfg.providerApiKey) {
    return c.json({ error: 'Virtual Numbers gateway is not configured yet. Configure it in Admin -> Settings.' }, 400);
  }

  const client = createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl);
  const byCountry = new Map<string, { basePrice: number; phones: number }>();

  // Synced snapshot first (refreshed every few minutes by the scheduler); live fallback when stale/empty.
  const fresh = db
    .prepare(
      `SELECT country_id, wholesale_micros, stock FROM number_offers
       WHERE vendor_id = 'secondnumber' AND service_code = ? AND updated_at >= unixepoch() - 900`,
    )
    .all(serviceCode.toLowerCase()) as { country_id: string; wholesale_micros: number; stock: number }[];
  for (const o of fresh) byCountry.set(o.country_id, { basePrice: Number(o.wholesale_micros) / 1_000_000, phones: Number(o.stock) });

  if (byCountry.size === 0) {
    try {
      const direct = await client.getPrices(serviceCode);
      if (direct.ok && direct.byCountry.size > 0) {
        for (const [cid, item] of direct.byCountry.entries()) byCountry.set(cid, item);
      }
    } catch {}
  }

  if (byCountry.size === 0) {
    const ids = Array.from(new Set([...(countryId ? [countryId] : []), ...FALLBACK_IDS]));
    const settled = await Promise.allSettled(
      ids.map(async (cid) => {
        const res = await client.getPrices(serviceCode, cid);
        if (!res.ok) return null;
        const item = res.byCountry.get(cid) || res.byService.get(serviceCode.toLowerCase()) || res.entries[0];
        return item ? { cid, item } : null;
      })
    );
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value) byCountry.set(r.value.cid, r.value.item);
    }
  }

  const baseCountries = countryQuery ? searchCountries(countryQuery, 80) : ALL_COUNTRIES;
  const merged: Array<{ id: string; name: string; flag: string; retailPrice: number | null; requiredPoints: number | null; phones: number; popRank: number }> = [];
  const seen = new Set<string>();

  for (const ctry of baseCountries) {
    seen.add(ctry.id);
    const live = byCountry.get(ctry.id);
    if (!live && !countryQuery) continue;
    const retailPrice = live ? applyMarkup(live.basePrice, cfg.markupPercent) : null;
    const retailCents = retailPrice !== null ? Math.max(1, usdToCents(retailPrice)) : null;
    const phones = live ? live.phones : 0;
    if (!countryQuery && phones <= 0) continue;
    merged.push({
      id: ctry.id,
      name: ctry.name,
      flag: ctry.flag,
      retailPrice,
      requiredPoints: retailCents !== null ? calculateRequiredPoints(retailCents) : null,
      phones,
      popRank: POPULAR_RANK.get(ctry.id) ?? 999,
    });
  }

  merged.sort((a, b) => {
    if ((a.phones > 0) !== (b.phones > 0)) return a.phones > 0 ? -1 : 1;
    if (a.popRank !== b.popRank) return a.popRank - b.popRank;
    if (a.retailPrice !== null && b.retailPrice !== null && a.retailPrice !== b.retailPrice) return a.retailPrice - b.retailPrice;
    return a.name.localeCompare(b.name);
  });

  const svc = findService(serviceCode);
  return c.json({ service: svc || { code: serviceCode, name: serviceCode, emoji: '' }, countries: merged });
});

numbersRoutes.post('/buy', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const serviceCode = String(body.serviceCode || '').trim();
  const countryId = String(body.countryId || '').trim();
  const paymentMethod = body.paymentMethod === 'points' ? 'points' : 'wallet';
  if (!serviceCode || !countryId) return c.json({ error: 'serviceCode and countryId are required.' }, 400);

  const cfg = getAllConfig();
  if (!cfg.providerApiKey) return c.json({ error: 'Virtual Numbers gateway is not configured.' }, 400);

  const client = createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl);
  const priceRes = await client.getPrices(serviceCode, countryId);
  const live = priceRes.ok ? priceRes.byCountry.get(countryId) : null;
  if (!live || !Number.isFinite(live.basePrice)) {
    return c.json({ error: 'No numbers currently available for this service & country.' }, 400);
  }

  const wholesalePrice = live.basePrice;
  const retailPrice = applyMarkup(wholesalePrice, cfg.markupPercent) ?? wholesalePrice;
  const wholesaleCents = usdToCents(wholesalePrice);
  const retailCents = Math.max(1, usdToCents(retailPrice));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);

  const svc = findService(serviceCode);
  const ctry = findCountry(countryId);
  const label = `${svc ? svc.name : serviceCode} (${ctry ? ctry.name : countryId})`;

  let requiredPoints = 0;
  let updatedWallet;

  if (paymentMethod === 'points') {
    requiredPoints = calculateRequiredPoints(retailCents);
    const debit = debitPointsAtomic({ userId: user.id, amountPoints: requiredPoints, type: 'purchase', note: label });
    if (!debit.ok) return c.json({ error: 'Insufficient referral points.', code: 'INSUFFICIENT_POINTS' }, 400);
    updatedWallet = debit.wallet;
  } else {
    const debit = debitWalletAtomic({ userId: user.id, amountCents: retailCents, type: 'purchase', note: label });
    if (!debit.ok) return c.json({ error: 'Insufficient wallet balance.', code: 'INSUFFICIENT_BALANCE' }, 400);
    updatedWallet = debit.wallet;
  }

  const refund = (reason: string) => {
    if (paymentMethod === 'points') {
      creditPoints({ userId: user.id, amountPoints: requiredPoints, type: 'refund', note: `Auto-refund (${reason}): ${label}` });
    } else {
      creditWallet({ userId: user.id, amountCents: retailCents, type: 'refund', note: `Auto-refund (${reason}): ${label}` });
    }
  };

  try {
    const res = await client.getNumber(serviceCode, countryId, wholesalePrice);
    if (!res.ok) {
      refund('unavailable');
      return c.json({ error: res.error || 'Could not activate number. Refunded.' }, 400);
    }

    db.prepare(
      `INSERT OR IGNORE INTO orders
       (activation_id, phone_number, service_code, country_id, user_id, status, wholesale_cents, retail_cents, commission_cents, payment_method, points_spent)
       VALUES (?, ?, ?, ?, ?, 'WAIT_CODE', ?, ?, ?, ?, ?)`
    ).run(
      res.activationId,
      res.phoneNumber,
      serviceCode,
      countryId,
      user.id,
      wholesaleCents,
      paymentMethod === 'points' ? 0 : retailCents,
      paymentMethod === 'points' ? 0 : commissionCents,
      paymentMethod,
      paymentMethod === 'points' ? requiredPoints : 0
    );

    return c.json({
      activationId: res.activationId,
      phoneNumber: res.phoneNumber,
      serviceCode,
      serviceName: svc ? svc.name : serviceCode,
      countryId,
      countryName: ctry ? ctry.name : `Country #${countryId}`,
      countryFlag: ctry ? ctry.flag : '',
      status: 'WAIT_CODE',
      smsCode: null,
      retailCents: paymentMethod === 'points' ? 0 : retailCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
      balanceCents: updatedWallet.balanceCents,
      pointsBalance: updatedWallet.pointsBalance,
    });
  } catch {
    refund('network');
    return c.json({ error: 'Gateway network error. Balance/points refunded.' }, 502);
  }
});

numbersRoutes.post('/status', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const activationId = String(body.activationId || '').trim();
  const order = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Record<string, unknown> | undefined;
  if (!order || (Number(order.user_id) !== user.id && user.role === 'user')) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const cfg = getAllConfig();
  if (!cfg.providerApiKey) return c.json({ error: 'Gateway not configured.' }, 400);
  const res = await createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl).getStatus(activationId);
  if (res.ok) {
    db.prepare('UPDATE orders SET status = ?, sms_code = COALESCE(?, sms_code) WHERE activation_id = ?').run(res.state, res.code, activationId);
    if (res.state === 'OK' && res.code && res.code !== order.sms_code) {
      addNotification({
        userId: Number(order.user_id),
        titleEn: `SMS Code Received: ${res.code}`,
        titleFa: `کد پیامک دریافت شد: ${res.code}`,
        bodyEn: `Your OTP for +${String(order.phone_number).replace(/^\+/, '')} arrived.`,
        bodyFa: `کد تایید برای شماره +${String(order.phone_number).replace(/^\+/, '')} رسید.`,
        kind: 'success',
      });
    }
  }
  return c.json(res);
});

numbersRoutes.post('/action', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const activationId = String(body.activationId || '').trim();
  const status = Number(body.status);
  if (!activationId || ![3, 6, 8].includes(status)) return c.json({ error: 'Invalid input.' }, 400);

  const order = db.prepare('SELECT * FROM orders WHERE activation_id = ?').get(activationId) as Record<string, unknown> | undefined;
  if (!order || (Number(order.user_id) !== user.id && user.role === 'user')) {
    return c.json({ error: 'Order not found.' }, 404);
  }

  const cfg = getAllConfig();
  if (!cfg.providerApiKey) return c.json({ error: 'Gateway not configured.' }, 400);
  const res = await createSecondNumberClient(cfg.providerApiKey, cfg.providerBaseUrl).setStatus(activationId, status);
  if (!res.ok) return c.json({ error: res.error }, 400);

  const dbStatus = status === ActivationSetStatus.CANCEL ? 'CANCEL' : status === ActivationSetStatus.COMPLETE ? 'COMPLETE' : 'WAIT_RESEND';
  db.prepare('UPDATE orders SET status = ? WHERE activation_id = ?').run(dbStatus, activationId);

  let refundedCents = 0;
  let refundedPoints = 0;
  if (status === ActivationSetStatus.CANCEL) {
    const marked = db.prepare('UPDATE orders SET refunded = 1 WHERE activation_id = ? AND refunded = 0').run(activationId);
    if (marked.changes) {
      if (order.payment_method === 'points' && Number(order.points_spent) > 0) {
        creditPoints({ userId: Number(order.user_id), amountPoints: Number(order.points_spent), type: 'refund', referenceId: activationId, note: `Cancelled #${activationId}` });
        refundedPoints = Number(order.points_spent);
      } else if (Number(order.retail_cents) > 0) {
        creditWallet({ userId: Number(order.user_id), amountCents: Number(order.retail_cents), type: 'refund', referenceId: activationId, note: `Cancelled #${activationId}` });
        refundedCents = Number(order.retail_cents);
      }
    }
  }
  const wallet = ensureWallet(user.id);
  return c.json({ ok: true, status: dbStatus, refundedCents, refundedPoints, balanceCents: wallet.balanceCents, pointsBalance: wallet.pointsBalance });
});

