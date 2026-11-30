import { db } from 'sdk';
import { fetch } from './http.js';
import { eq, desc, sql } from 'sdk/db';
import { smmServices } from '../schema.js';
import { getSetting, setSetting } from './store.js';

export const PROSMM_API_URL = 'https://prosmm.io/api/v2';
export const PROSMM_EN_SERVICES_URL = 'https://prosmm.io/services';
export const PROSMM_FA_SERVICES_URL = 'https://prosmm.io/fa/services';
export const DEFAULT_SMM_MARKUP_PERCENT = 25; // Over 20% default markup
const CATALOG_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export const SMM_PLATFORMS = [
  { id: 'telegram', labelEn: 'Telegram', labelFa: 'تلگرام', emoji: '✈️' },
  { id: 'instagram', labelEn: 'Instagram', labelFa: 'اینستاگرام', emoji: '📸' },
  { id: 'tiktok', labelEn: 'TikTok', labelFa: 'تیک‌تاک', emoji: '🎵' },
  { id: 'youtube', labelEn: 'YouTube', labelFa: 'یوتیوب', emoji: '▶️' },
  { id: 'twitter', labelEn: 'X / Twitter', labelFa: 'توییتر / X', emoji: '𝕏' },
  { id: 'facebook', labelEn: 'Facebook', labelFa: 'فیسبوک', emoji: '📘' },
  { id: 'other', labelEn: 'Other', labelFa: 'سایر', emoji: '🌐' },
];

/** Customers must never see the supplier's brand: strip it from synced category/service names. */
export function hideSupplierName(text) {
  if (text == null) return text;
  const out = String(text).replace(/\s*\bpro\s?smm\b\s*/gi, ' ').replace(/\s{2,}/g, ' ').trim();
  return out || text;
}

export function detectSmmPlatform(categoryEn = '', nameEn = '', categoryFa = '') {
  const hay = `${categoryEn} ${nameEn} ${categoryFa}`.toLowerCase();
  if (hay.includes('telegram') || hay.includes('تلگرام')) return 'telegram';
  if (hay.includes('instagram') || hay.includes('اینستاگرام')) return 'instagram';
  if (hay.includes('tiktok') || hay.includes('تیک‌تاک') || hay.includes('تیک تاک')) return 'tiktok';
  if (hay.includes('youtube') || hay.includes('یوتیوب')) return 'youtube';
  if (hay.includes('twitter') || hay.includes('توییتر') || /\bx\b/.test(hay)) return 'twitter';
  if (hay.includes('facebook') || hay.includes('فیسبوک')) return 'facebook';
  return 'other';
}

export function applySmmMarkup(ratePer1000Usd, markupPercent = DEFAULT_SMM_MARKUP_PERCENT) {
  const num = Number(ratePer1000Usd);
  if (!Number.isFinite(num) || num < 0) return 0;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_SMM_MARKUP_PERCENT;
  return Math.round(num * (1 + pct / 100) * 10000) / 10000;
}

export function calculateSmmOrderPricing(wholesaleRatePer1000, quantity, markupPercent = DEFAULT_SMM_MARKUP_PERCENT) {
  const rate = Math.max(0, Number(wholesaleRatePer1000) || 0);
  const qty = Math.max(0, Math.round(Number(quantity) || 0));
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_SMM_MARKUP_PERCENT;

  const wholesaleUsd = (rate * qty) / 1000;
  const retailRatePer1000 = applySmmMarkup(rate, pct);
  const retailUsd = wholesaleUsd * (1 + pct / 100);
  const wholesaleCents = Math.round(wholesaleUsd * 100);
  const retailCents = Math.max(1, Math.ceil(retailUsd * 100));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);

  return {
    wholesaleRatePer1000: rate,
    retailRatePer1000,
    wholesaleUsd,
    retailUsd,
    wholesaleCents,
    retailCents,
    commissionCents,
  };
}

export function localizeSmmService(svc, lang = 'en') {
  const isFa = lang === 'fa';
  return {
    ...svc,
    name: isFa && svc.nameFa ? svc.nameFa : svc.nameEn,
    category: isFa && svc.categoryFa ? svc.categoryFa : svc.categoryEn,
  };
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(str) {
  return decodeHtmlEntities(String(str || '').replace(/<[^>]+>/g, ' '));
}

function parseNumberText(str) {
  const cleaned = String(str || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parses ProSMM public /services or /fa/services HTML table into structured rows.
 * Extracts category name, service ID, service name, rate ($/1000), min, and max.
 */
export function parseProSmmServicesHtml(html) {
  const categories = new Map();
  const services = new Map();
  if (!html || typeof html !== 'string') return { categories, services };

  const catRe = /<tr[^>]*class="[^"]*\bcat\b[^"]*"[^>]*data-c="([^"]+)"[^>]*>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/gi;
  let m;
  while ((m = catRe.exec(html)) !== null) {
    const cid = String(m[1]).trim();
    const cname = stripTags(m[2]);
    if (cid && cname) categories.set(cid, cname);
  }

  const svcRe =
    /<tr[^>]*class="[^"]*\bsvc\b[^"]*"[^>]*data-c="([^"]+)"[^>]*data-id="(\d+)"[^>]*>([\s\S]*?)<\/tr>/gi;
  while ((m = svcRe.exec(html)) !== null) {
    const categoryId = String(m[1]).trim();
    const serviceId = Number(m[2]);
    const body = m[3];
    if (!Number.isFinite(serviceId) || serviceId <= 0) continue;

    const nameMatch = body.match(/<td[^>]*class="[^"]*\bnm\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const rateMatch = body.match(/<td[^>]*class="[^"]*\brate\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const numMatches = [...body.matchAll(/<td[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>([\s\S]*?)<\/td>/gi)];

    const name = nameMatch ? stripTags(nameMatch[1]) : '';
    const rate = rateMatch ? parseNumberText(stripTags(rateMatch[1])) : 0;
    // num columns in ProSMM table: [0]=rate, [1]=min, [2]=max
    const minQty = numMatches[1] ? Math.max(1, Math.round(parseNumberText(stripTags(numMatches[1][1])))) : 10;
    const maxQty = numMatches[2] ? Math.max(minQty, Math.round(parseNumberText(stripTags(numMatches[2][1])))) : 100000;

    if (!name) continue;
    services.set(serviceId, {
      serviceId,
      categoryId,
      category: categories.get(categoryId) || '',
      name,
      rateUsd: rate > 0 ? String(rate) : '0',
      minQty,
      maxQty,
    });
  }

  return { categories, services };
}

export function createProSmmClient(apiKey, apiUrl = PROSMM_API_URL) {
  async function post(params) {
    const bodyParts = [];
    const payload = { key: apiKey, ...params };
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined && v !== null && v !== '') {
        bodyParts.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
      }
    }

    const res = await fetch(apiUrl || PROSMM_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: bodyParts.join('&'),
    });

    const text = (await res.text()).trim();
    if (!res.ok) {
      throw new Error(`ProSMM HTTP ${res.status}: ${text.slice(0, 160)}`);
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Invalid JSON from ProSMM: ${text.slice(0, 120)}`);
    }
    return data;
  }

  return {
    async getBalance() {
      const data = await post({ action: 'balance' });
      if (data && data.error) {
        return { ok: false, error: String(data.error) };
      }
      if (data && data.balance !== undefined) {
        return {
          ok: true,
          balance: String(data.balance),
          currency: String(data.currency || 'USD'),
        };
      }
      return { ok: false, error: 'Unexpected balance response from ProSMM.' };
    },

    async getServices() {
      const data = await post({ action: 'services' });
      if (data && !Array.isArray(data) && data.error) {
        return { ok: false, error: String(data.error), services: [] };
      }
      if (!Array.isArray(data)) {
        return { ok: false, error: 'Unexpected services response from ProSMM.', services: [] };
      }
      return { ok: true, services: data };
    },

    async addOrder({ service, link, quantity, runs, interval }) {
      const params = {
        action: 'add',
        service: Number(service),
        link: String(link).trim(),
        quantity: Math.round(Number(quantity)),
      };
      if (runs) params.runs = Math.round(Number(runs));
      if (interval) params.interval = Math.round(Number(interval));

      const data = await post(params);
      if (data && data.error) {
        return { ok: false, error: String(data.error) };
      }
      if (data && data.order !== undefined) {
        return { ok: true, orderId: String(data.order) };
      }
      return { ok: false, error: 'Unexpected order response from ProSMM.' };
    },

    async getOrderStatus(orderId) {
      const data = await post({ action: 'status', order: String(orderId).trim() });
      if (data && data.error) {
        return { ok: false, error: String(data.error) };
      }
      return {
        ok: true,
        status: String(data.status || 'Pending'),
        charge: data.charge !== undefined ? String(data.charge) : null,
        startCount: data.start_count !== undefined ? String(data.start_count) : null,
        remains: data.remains !== undefined ? String(data.remains) : null,
        currency: String(data.currency || 'USD'),
      };
    },

    async createRefill(orderId) {
      const data = await post({ action: 'refill', order: String(orderId).trim() });
      if (data && data.error) {
        return { ok: false, error: String(data.error) };
      }
      if (data && data.refill !== undefined) {
        return { ok: true, refillId: String(data.refill) };
      }
      return { ok: false, error: 'Refill request could not be created.' };
    },

    async cancelOrder(orderId) {
      const data = await post({ action: 'cancel', orders: String(orderId).trim() });
      if (data && data.error) {
        return { ok: false, error: String(data.error) };
      }
      if (Array.isArray(data) && data[0]) {
        const entry = data[0];
        if (entry.cancel && typeof entry.cancel === 'object' && entry.cancel.error) {
          return { ok: false, error: String(entry.cancel.error) };
        }
        return { ok: true, result: entry.cancel };
      }
      return { ok: true, result: data };
    },
  };
}

/**
 * Syncs the ProSMM catalog into SQLite in BOTH English and Persian.
 * Uses ProSMM API v2 for authoritative live rates/limits when API key is configured,
 * and merges Persian names & categories from https://prosmm.io/fa/services.
 * Falls back to https://prosmm.io/services for English if API key isn't configured yet.
 */
export async function syncSmmCatalog({ force = false } = {}) {
  const lastSyncRaw = await getSetting('smm_catalog_synced_at');
  const lastSyncMs = lastSyncRaw ? Number(lastSyncRaw) : 0;
  const countRow = await db.get(sql`SELECT COUNT(*) AS c FROM smm_services WHERE active = 1`);
  const existingCount = Number(countRow?.c || 0);

  if (!force && existingCount > 0 && lastSyncMs > 0 && Date.now() - lastSyncMs < CATALOG_TTL_MS) {
    return { ok: true, synced: false, count: existingCount };
  }

  const apiKey = await getSetting('prosmm_api_key');

  // Fetch English data (API v2 preferred, public HTML fallback) + Persian HTML in parallel
  const enPromise = apiKey
    ? createProSmmClient(apiKey)
        .getServices()
        .then((res) => (res.ok ? { source: 'api', items: res.services } : { source: 'api_err', error: res.error }))
        .catch((err) => ({ source: 'api_err', error: err.message }))
    : fetch(PROSMM_EN_SERVICES_URL, { headers: { Accept: 'text/html' } })
        .then((r) => (r.ok ? r.text() : ''))
        .then((html) => ({ source: 'html', parsed: parseProSmmServicesHtml(html) }))
        .catch(() => ({ source: 'html', parsed: { services: new Map() } }));

  const faPromise = fetch(PROSMM_FA_SERVICES_URL, { headers: { Accept: 'text/html' } })
    .then((r) => (r.ok ? r.text() : ''))
    .then((html) => parseProSmmServicesHtml(html))
    .catch(() => ({ services: new Map() }));

  let [enResult, faParsed] = await Promise.all([enPromise, faPromise]);

  // If API failed, fall back to public English HTML so catalog still loads
  if (enResult.source === 'api_err') {
    try {
      const html = await fetch(PROSMM_EN_SERVICES_URL, { headers: { Accept: 'text/html' } }).then((r) =>
        r.ok ? r.text() : ''
      );
      enResult = { source: 'html', parsed: parseProSmmServicesHtml(html) };
    } catch {
      enResult = { source: 'html', parsed: { services: new Map() } };
    }
  }

  const rowsToUpsert = [];
  const now = new Date();

  if (enResult.source === 'api' && Array.isArray(enResult.items)) {
    for (const item of enResult.items) {
      const serviceId = Number(item.service);
      if (!Number.isFinite(serviceId) || serviceId <= 0) continue;
      const fa = faParsed.services.get(serviceId);
      const nameEn = String(item.name || '').trim();
      const categoryEn = String(item.category || 'General').trim();
      const nameFa = fa ? fa.name : null;
      const categoryFa = fa ? fa.category : null;
      const rateUsd = String(item.rate ?? '0');
      const minQty = Math.max(1, Math.round(Number(item.min || 10)));
      const maxQty = Math.max(minQty, Math.round(Number(item.max || 100000)));
      rowsToUpsert.push({
        serviceId,
        categoryId: fa ? fa.categoryId : null,
        platform: detectSmmPlatform(categoryEn, nameEn, categoryFa || ''),
        categoryEn,
        categoryFa,
        nameEn,
        nameFa,
        type: String(item.type || 'Default'),
        rateUsd,
        minQty,
        maxQty,
        refill: Boolean(item.refill),
        cancel: Boolean(item.cancel),
        active: true,
        updatedAt: now,
      });
    }
  } else if (enResult.parsed && enResult.parsed.services.size > 0) {
    for (const [serviceId, en] of enResult.parsed.services.entries()) {
      const fa = faParsed.services.get(serviceId);
      const categoryEn = en.category || 'General';
      const categoryFa = fa ? fa.category : null;
      rowsToUpsert.push({
        serviceId,
        categoryId: en.categoryId || (fa ? fa.categoryId : null),
        platform: detectSmmPlatform(categoryEn, en.name, categoryFa || ''),
        categoryEn,
        categoryFa,
        nameEn: en.name,
        nameFa: fa ? fa.name : null,
        type: 'Default',
        rateUsd: en.rateUsd,
        minQty: en.minQty,
        maxQty: en.maxQty,
        refill: false,
        cancel: false,
        active: true,
        updatedAt: now,
      });
    }
  } else if (faParsed.services.size > 0) {
    for (const [serviceId, fa] of faParsed.services.entries()) {
      const categoryFa = fa.category || 'عمومی';
      rowsToUpsert.push({
        serviceId,
        categoryId: fa.categoryId,
        platform: detectSmmPlatform('', '', categoryFa),
        categoryEn: categoryFa,
        categoryFa,
        nameEn: fa.name,
        nameFa: fa.name,
        type: 'Default',
        rateUsd: fa.rateUsd,
        minQty: fa.minQty,
        maxQty: fa.maxQty,
        refill: false,
        cancel: false,
        active: true,
        updatedAt: now,
      });
    }
  }

  for (const r of rowsToUpsert) {
    for (const k of ['categoryEn', 'categoryFa', 'nameEn', 'nameFa']) r[k] = hideSupplierName(r[k]);
  }

  if (rowsToUpsert.length === 0) {
    return { ok: false, synced: false, count: existingCount, error: 'Could not fetch ProSMM services.' };
  }

  // Upsert in batches, then deactivate services missing from this sync. Never empties the
  // catalog: a failure mid-way leaves the previous rows intact and active.
  const CHUNK = 150;
  for (let i = 0; i < rowsToUpsert.length; i += CHUNK) {
    const slice = rowsToUpsert.slice(i, i + CHUNK);
    await db
      .insert(smmServices)
      .values(slice)
      .onConflictDoUpdate({
        target: smmServices.serviceId,
        set: {
          categoryId: sql`excluded.category_id`,
          platform: sql`excluded.platform`,
          categoryEn: sql`excluded.category_en`,
          categoryFa: sql`excluded.category_fa`,
          nameEn: sql`excluded.name_en`,
          nameFa: sql`excluded.name_fa`,
          type: sql`excluded.type`,
          rateUsd: sql`excluded.rate_usd`,
          minQty: sql`excluded.min_qty`,
          maxQty: sql`excluded.max_qty`,
          refill: sql`excluded.refill`,
          cancel: sql`excluded.cancel`,
          active: sql`excluded.active`,
          updatedAt: sql`excluded.updated_at`,
        },
      })
      .run();
  }
  const syncStartedSec = Math.floor(now.getTime() / 1000);
  await db.run(sql`UPDATE smm_services SET active = 0 WHERE updated_at < ${syncStartedSec}`);

  await setSetting('smm_catalog_synced_at', String(Date.now()));

  return {
    ok: true,
    synced: true,
    count: rowsToUpsert.length,
    source: enResult.source,
    faCount: faParsed.services.size,
  };
}

export async function getSmmServiceById(serviceId) {
  return await db
    .select()
    .from(smmServices)
    .where(eq(smmServices.serviceId, Number(serviceId)))
    .get();
}

export async function listSmmCategories({ platform = null, lang = 'en' } = {}) {
  const rows = platform && platform !== 'all'
    ? await db.all(
        sql`SELECT category_en, category_fa, platform, COUNT(*) AS svc_count
            FROM smm_services
            WHERE active = 1 AND platform = ${String(platform)}
            GROUP BY category_en
            ORDER BY svc_count DESC, category_en ASC`
      )
    : await db.all(
        sql`SELECT category_en, category_fa, platform, COUNT(*) AS svc_count
            FROM smm_services
            WHERE active = 1
            GROUP BY category_en
            ORDER BY svc_count DESC, category_en ASC`
      );

  const isFa = lang === 'fa';
  return (rows || []).map((r) => ({
    categoryEn: r.category_en,
    categoryFa: r.category_fa || r.category_en,
    label: isFa && r.category_fa ? r.category_fa : r.category_en,
    platform: r.platform,
    count: Number(r.svc_count || 0),
  }));
}

export async function querySmmServices({
  platform = null,
  categoryEn = null,
  query = '',
  page = 0,
  pageSize = 20,
} = {}) {
  const safeSize = Math.max(1, Math.min(50, Number(pageSize) || 20));
  const safePage = Math.max(0, Number(page) || 0);
  const offset = safePage * safeSize;
  const q = String(query || '').trim();
  const like = q ? `%${q}%` : null;

  let whereSql = sql`active = 1`;
  if (platform && platform !== 'all') {
    whereSql = sql`${whereSql} AND platform = ${String(platform)}`;
  }
  if (categoryEn) {
    whereSql = sql`${whereSql} AND category_en = ${String(categoryEn)}`;
  }
  if (like) {
    const idNum = /^\d+$/.test(q) ? Number(q) : -1;
    whereSql = sql`${whereSql} AND (
      name_en LIKE ${like} OR
      name_fa LIKE ${like} OR
      category_en LIKE ${like} OR
      category_fa LIKE ${like} OR
      service_id = ${idNum}
    )`;
  }

  const countRow = await db.get(sql`SELECT COUNT(*) AS c FROM smm_services WHERE ${whereSql}`);
  const total = Number(countRow?.c || 0);
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const clampedPage = Math.max(0, Math.min(safePage, totalPages - 1));
  const clampedOffset = clampedPage * safeSize;

  const rows = await db.all(
    sql`SELECT service_id, category_id, platform, category_en, category_fa,
               name_en, name_fa, type, rate_usd, min_qty, max_qty, refill, cancel
        FROM smm_services
        WHERE ${whereSql}
        ORDER BY CAST(rate_usd AS REAL) ASC, service_id ASC
        LIMIT ${safeSize} OFFSET ${clampedOffset}`
  );

  const items = (rows || []).map((r) => ({
    serviceId: Number(r.service_id),
    categoryId: r.category_id,
    platform: r.platform,
    categoryEn: r.category_en,
    categoryFa: r.category_fa || r.category_en,
    nameEn: r.name_en,
    nameFa: r.name_fa || r.nameEn || r.name_en,
    type: r.type,
    rateUsd: Number(r.rate_usd || 0),
    minQty: Number(r.min_qty || 10),
    maxQty: Number(r.max_qty || 100000),
    refill: Boolean(r.refill),
    cancel: Boolean(r.cancel),
  }));

  return { items, total, page: clampedPage, totalPages };
}

