import { Hono } from 'hono';
import { db } from '../db/index.js';
import { type AuthChannel, type AuthUser, channelSource, requireAuth } from '../lib/auth.js';
import {
  getAllConfig,
  usdToCents,
  calculateRequiredPoints,
} from '../lib/store.js';
import { createSecondNumberClient, applyMarkup } from '../lib/secondnumber.js';
import {
  ALL_COUNTRIES,
  POPULAR_COUNTRY_IDS,
  findService,
  searchCountries,
} from '../lib/catalog.js';
import { buyNumber, getOwnedOrder, refreshActivation, setActivationStatus } from '../services/numbers.js';

type Env = { Variables: { user: AuthUser; authChannel: AuthChannel } };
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
  const body = await c.req.json().catch(() => ({}));
  const r = await buyNumber(c.get('user').id, {
    serviceCode: body.serviceCode,
    countryId: body.countryId,
    paymentMethod: body.paymentMethod === 'points' ? 'points' : 'wallet',
    source: channelSource(c.get('authChannel')),
  });
  return r.ok ? c.json(r.data) : c.json({ error: r.error, code: r.code }, r.status as 400);
});

numbersRoutes.post('/status', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const order = getOwnedOrder(c.get('user').id, String(body.activationId || '').trim());
  if (!order) return c.json({ error: 'Order not found.' }, 404);
  return c.json(await refreshActivation(order));
});

numbersRoutes.post('/action', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const r = await setActivationStatus(c.get('user').id, String(body.activationId || '').trim(), Number(body.status));
  return r.ok ? c.json(r.data) : c.json({ error: r.error, code: r.code }, r.status as 400);
});
