import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, channelSource, requireAuth } from '../lib/auth.js';
import { getAllConfig, usdToCents, calculateRequiredPoints } from '../lib/store.js';
import { applyMarkup } from '../lib/herosms.js';
import { ALL_COUNTRIES, POPULAR_COUNTRY_IDS, findService, searchCountries } from '../lib/catalog.js';
import {
  buyNumber,
  getOwnedOrder,
  listActiveNumbers,
  numberAction,
  numbersClient,
  operatorsFor,
  orderView,
  prolongNumber,
  prolongOptions,
  reactivateNumber,
  reactivateOptions,
  refreshActivation,
  rentQuotes,
  replaceNumber,
  type ServiceResult,
} from '../services/numbers.js';

type Env = { Variables: { user: AuthUser; authChannel: AuthChannel } };
export const numbersRoutes = new Hono<Env>();

const POPULAR_RANK = new Map(POPULAR_COUNTRY_IDS.map((id, idx) => [id, idx]));
const send = (c: { json: (b: unknown, s?: number) => Response }, r: ServiceResult<unknown>) =>
  r.ok ? c.json(r.data) : c.json({ error: r.error, code: r.code }, r.status);

/** Activation prices per country for one service (synced snapshot, live fallback). */
numbersRoutes.get('/prices', requireAuth, async (c) => {
  const serviceCode = String(c.req.query('serviceCode') || '').trim().toLowerCase();
  const countryQuery = String(c.req.query('countryQuery') || '').trim();
  if (!serviceCode) return c.json({ error: 'serviceCode is required' }, 400);

  const cfg = getAllConfig();
  const client = numbersClient();
  if (!client) return c.json({ error: 'Virtual numbers are not configured yet.', code: 'NOT_CONFIGURED' }, 400);

  const byCountry = new Map<string, { basePrice: number; phones: number }>();
  const fresh = db
    .prepare(
      `SELECT country_id, wholesale_micros, stock FROM number_offers
       WHERE vendor_id = 'herosms' AND service_code = ? AND updated_at >= unixepoch() - 900`,
    )
    .all(serviceCode) as { country_id: string; wholesale_micros: number; stock: number }[];
  for (const o of fresh) byCountry.set(o.country_id, { basePrice: Number(o.wholesale_micros) / 1_000_000, phones: Number(o.stock) });

  if (byCountry.size === 0) {
    const live = await client.getOffers({ services: [serviceCode] }).catch(() => null);
    if (live?.ok) for (const o of live.offers) if (o.service === serviceCode) byCountry.set(o.country, { basePrice: o.price, phones: o.stock });
  }

  const baseCountries = countryQuery ? searchCountries(countryQuery, 80) : ALL_COUNTRIES;
  const merged: Array<{ id: string; name: string; flag: string; retailPrice: number | null; retailCents: number | null; requiredPoints: number | null; phones: number; popRank: number }> = [];
  for (const ctry of baseCountries) {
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
      retailCents,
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

/** Rental prices: { [countryId]: [{hours, retailCents, requiredPoints, stock}] }. */
numbersRoutes.get('/rent-prices', requireAuth, async (c) => {
  const serviceCode = String(c.req.query('serviceCode') || '').trim().toLowerCase();
  const countryId = String(c.req.query('countryId') || '').trim() || undefined;
  const operator = String(c.req.query('operator') || '').trim() || undefined;
  if (!serviceCode) return c.json({ error: 'serviceCode is required' }, 400);
  return send(c, await rentQuotes(serviceCode, countryId, operator));
});

/** Mobile operators available in one country. */
numbersRoutes.get('/operators', requireAuth, async (c) => {
  const countryId = String(c.req.query('countryId') || '').trim();
  if (!/^\d{1,3}$/.test(countryId)) return c.json({ error: 'countryId is required' }, 400);
  return send(c, await operatorsFor(countryId));
});

numbersRoutes.post('/buy', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const r = await buyNumber(c.get('user').id, {
    serviceCode: body.serviceCode,
    countryId: body.countryId,
    paymentMethod: body.paymentMethod === 'points' ? 'points' : 'wallet',
    operator: body.operator ? String(body.operator) : undefined,
    durationHours: body.durationHours ? Number(body.durationHours) : undefined,
    source: channelSource(c.get('authChannel')),
  });
  return send(c, r);
});

/** The caller's live and recent numbers (with every received SMS). */
numbersRoutes.get('/active', requireAuth, (c) => c.json({ orders: listActiveNumbers(c.get('user').id) }));

numbersRoutes.post('/status', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const order = getOwnedOrder(c.get('user').id, String(body.activationId || '').trim());
  if (!order) return c.json({ error: 'Order not found.' }, 404);
  const r = await refreshActivation(order);
  if (!r.ok) {
    const fresh = getOwnedOrder(c.get('user').id, String(order.activation_id));
    return c.json({ ...r, order: fresh ? orderView(fresh) : null });
  }
  return c.json(r);
});

/** action: 'resend' | 'finish' | 'cancel' — or legacy numeric `status` 3 / 6 / 8. */
numbersRoutes.post('/action', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const action = ['resend', 'finish', 'cancel'].includes(body.action) ? body.action : Number(body.status);
  return send(c, await numberAction(c.get('user').id, String(body.activationId || '').trim(), action));
});

numbersRoutes.post('/replace', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return send(c, await replaceNumber(c.get('user').id, String(body.activationId || '').trim()));
});

numbersRoutes.post('/reactivate/options', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return send(c, await reactivateOptions(c.get('user').id, String(body.activationId || '').trim()));
});

numbersRoutes.post('/reactivate', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return send(
    c,
    await reactivateNumber(c.get('user').id, String(body.activationId || '').trim(), Number(body.hours), body.paymentMethod === 'points' ? 'points' : 'wallet'),
  );
});

numbersRoutes.post('/prolong/options', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return send(c, await prolongOptions(c.get('user').id, String(body.activationId || '').trim()));
});

numbersRoutes.post('/prolong', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  return send(c, await prolongNumber(c.get('user').id, String(body.activationId || '').trim(), Number(body.hours)));
});
