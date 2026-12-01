import { db, runInTx } from '../db/index.js';
import { getSetting, setSetting } from './store.js';
import { httpFetch } from './http.js';

const SCRAPE_OPTS = { timeoutMs: 30_000, retries: 1 };

export const PROSMM_API_URL = 'https://prosmm.io/api/v2';
export const PROSMM_EN_SERVICES_URL = 'https://prosmm.io/services';
export const PROSMM_FA_SERVICES_URL = 'https://prosmm.io/fa/services';
export const DEFAULT_SMM_MARKUP_PERCENT = 25;
const CATALOG_TTL_MS = 12 * 60 * 60 * 1000;

export const SMM_PLATFORMS = [
  { id: 'telegram', labelEn: 'Telegram', labelFa: 'تلگرام' },
  { id: 'instagram', labelEn: 'Instagram', labelFa: 'اینستاگرام' },
  { id: 'tiktok', labelEn: 'TikTok', labelFa: 'تیک‌تاک' },
  { id: 'youtube', labelEn: 'YouTube', labelFa: 'یوتیوب' },
  { id: 'twitter', labelEn: 'X / Twitter', labelFa: 'توییتر / X' },
  { id: 'facebook', labelEn: 'Facebook', labelFa: 'فیسبوک' },
  { id: 'other', labelEn: 'More', labelFa: 'سایر' },
];

/** Customers must never see the supplier's brand: strip it from synced category/service names. */
export function hideSupplierName<T extends string | null>(text: T): T {
  if (text == null) return text;
  const out = String(text).replace(/\s*\bpro\s?smm\b\s*/gi, ' ').replace(/\s{2,}/g, ' ').trim();
  return (out || text) as T;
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

export function applySmmMarkup(ratePer1000Usd: number, markupPercent = DEFAULT_SMM_MARKUP_PERCENT) {
  const num = Number(ratePer1000Usd);
  if (!Number.isFinite(num) || num < 0) return 0;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_SMM_MARKUP_PERCENT;
  return Math.round(num * (1 + pct / 100) * 10000) / 10000;
}

export function calculateSmmOrderPricing(
  wholesaleRatePer1000: number,
  quantity: number,
  markupPercent = DEFAULT_SMM_MARKUP_PERCENT
) {
  const rate = Math.max(0, Number(wholesaleRatePer1000) || 0);
  const qty = Math.max(0, Math.round(Number(quantity) || 0));
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_SMM_MARKUP_PERCENT;

  const wholesaleUsd = (rate * qty) / 1000;
  const retailRatePer1000 = applySmmMarkup(rate, pct);
  const retailUsd = wholesaleUsd * (1 + pct / 100);
  const wholesaleCents = Math.round(wholesaleUsd * 100);
  const retailCents = Math.max(1, Math.ceil(retailUsd * 100));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);

  return { wholesaleRatePer1000: rate, retailRatePer1000, wholesaleUsd, retailUsd, wholesaleCents, retailCents, commissionCents };
}

function stripTags(str: string) {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumberText(str: string) {
  const cleaned = String(str || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

interface ParsedHtmlService {
  serviceId: number;
  categoryId: string;
  category: string;
  name: string;
  rateUsd: string;
  minQty: number;
  maxQty: number;
}

export function parseProSmmServicesHtml(html: string) {
  const categories = new Map<string, string>();
  const services = new Map<number, ParsedHtmlService>();
  if (!html) return { categories, services };

  const catRe = /<tr[^>]*class="[^"]*\bcat\b[^"]*"[^>]*data-c="([^"]+)"[^>]*>[\s\S]*?<td[^>]*>([\s\S]*?)<\/td>/gi;
  let m: RegExpExecArray | null;
  while ((m = catRe.exec(html)) !== null) {
    const cid = m[1].trim();
    const cname = stripTags(m[2]);
    if (cid && cname) categories.set(cid, cname);
  }

  const svcRe =
    /<tr[^>]*class="[^"]*\bsvc\b[^"]*"[^>]*data-c="([^"]+)"[^>]*data-id="(\d+)"[^>]*>([\s\S]*?)<\/tr>/gi;
  while ((m = svcRe.exec(html)) !== null) {
    const categoryId = m[1].trim();
    const serviceId = Number(m[2]);
    const body = m[3];
    if (!Number.isFinite(serviceId) || serviceId <= 0) continue;

    const nameMatch = body.match(/<td[^>]*class="[^"]*\bnm\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const rateMatch = body.match(/<td[^>]*class="[^"]*\brate\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const numMatches = [...body.matchAll(/<td[^>]*class="[^"]*\bnum\b[^"]*"[^>]*>([\s\S]*?)<\/td>/gi)];

    const name = nameMatch ? stripTags(nameMatch[1]) : '';
    const rate = rateMatch ? parseNumberText(stripTags(rateMatch[1])) : 0;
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

/** SMM panel API v2 client. ProSMM by default; any v2-compatible panel via `apiUrl`. */
export function createProSmmClient(apiKey: string, apiUrl: string = PROSMM_API_URL) {
  async function post(params: Record<string, string | number | undefined>) {
    const body = new URLSearchParams();
    body.set('key', apiKey);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') body.set(k, String(v));
    }
    // Reads retry; 'add' / 'refill' / 'cancel' never do (a retried order could double-charge).
    const idempotent = ['balance', 'services', 'status'].includes(String(params.action));
    const res = await httpFetch(
      apiUrl,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: body.toString(),
      },
      { timeoutMs: params.action === 'services' ? 45_000 : 20_000, retries: idempotent ? 2 : 0 },
    );
    const text = (await res.text()).trim();
    if (!res.ok) throw new Error(`SMM panel HTTP ${res.status}`);
    return JSON.parse(text);
  }

  return {
    async getBalance() {
      const data = await post({ action: 'balance' });
      if (data?.error) return { ok: false as const, error: String(data.error) };
      return { ok: true as const, balance: String(data.balance ?? '0'), currency: String(data.currency || 'USD') };
    },
    async getServices() {
      const data = await post({ action: 'services' });
      if (!Array.isArray(data)) return { ok: false as const, error: String(data?.error || 'Unexpected response'), services: [] as Record<string, unknown>[] };
      return { ok: true as const, services: data as Record<string, unknown>[] };
    },
    async addOrder(input: { service: number; link: string; quantity: number }) {
      const data = await post({ action: 'add', service: input.service, link: input.link, quantity: input.quantity });
      if (data?.error) return { ok: false as const, error: String(data.error) };
      if (data?.order !== undefined) return { ok: true as const, orderId: String(data.order) };
      return { ok: false as const, error: 'Unexpected ProSMM add response' };
    },
    async getOrderStatus(orderId: string) {
      const data = await post({ action: 'status', order: orderId });
      if (data?.error) return { ok: false as const, error: String(data.error) };
      return {
        ok: true as const,
        status: String(data.status || 'Pending'),
        startCount: data.start_count !== undefined ? String(data.start_count) : null,
        remains: data.remains !== undefined ? String(data.remains) : null,
      };
    },
    async createRefill(orderId: string) {
      const data = await post({ action: 'refill', order: orderId });
      if (data?.error) return { ok: false as const, error: String(data.error) };
      return { ok: true as const, refillId: String(data.refill ?? '1') };
    },
    async cancelOrder(orderId: string) {
      const data = await post({ action: 'cancel', orders: orderId });
      if (data?.error) return { ok: false as const, error: String(data.error) };
      if (Array.isArray(data) && data[0]?.cancel?.error) {
        return { ok: false as const, error: String(data[0].cancel.error) };
      }
      return { ok: true as const };
    },
  };
}

export async function syncSmmCatalog({ force = false } = {}) {
  const lastSyncMs = Number(getSetting('smm_catalog_synced_at') || 0);
  const countRow = db.prepare('SELECT COUNT(*) AS c FROM smm_services WHERE active = 1').get() as { c: number };
  const existingCount = Number(countRow?.c || 0);
  if (!force && existingCount > 0 && lastSyncMs > 0 && Date.now() - lastSyncMs < CATALOG_TTL_MS) {
    return { ok: true, synced: false, count: existingCount, faCount: existingCount };
  }

  const apiKey = getSetting('prosmm_api_key');

  const enPromise = apiKey
    ? createProSmmClient(apiKey)
        .getServices()
        .then((r) => (r.ok ? { source: 'api' as const, items: r.services } : { source: 'err' as const }))
        .catch(() => ({ source: 'err' as const }))
    : httpFetch(PROSMM_EN_SERVICES_URL, {}, SCRAPE_OPTS)
        .then((r) => (r.ok ? r.text() : ''))
        .then((html) => ({ source: 'html' as const, parsed: parseProSmmServicesHtml(html) }))
        .catch(() => ({ source: 'html' as const, parsed: { services: new Map<number, ParsedHtmlService>() } }));

  const faPromise = httpFetch(PROSMM_FA_SERVICES_URL, {}, SCRAPE_OPTS)
    .then((r) => (r.ok ? r.text() : ''))
    .then((html) => parseProSmmServicesHtml(html))
    .catch(() => ({ services: new Map<number, ParsedHtmlService>() }));

  let [enRes, faParsed] = await Promise.all([enPromise, faPromise]);
  if (enRes.source === 'err') {
    const html = await httpFetch(PROSMM_EN_SERVICES_URL, {}, SCRAPE_OPTS).then((r) => (r.ok ? r.text() : '')).catch(() => '');
    enRes = { source: 'html' as const, parsed: parseProSmmServicesHtml(html) };
  }

  const rows: Array<{
    serviceId: number; categoryId: string | null; platform: string;
    categoryEn: string; categoryFa: string | null; nameEn: string; nameFa: string | null;
    type: string; rateUsd: string; minQty: number; maxQty: number; refill: number; cancel: number;
  }> = [];

  if (enRes.source === 'api') {
    for (const item of enRes.items) {
      const sid = Number(item.service);
      if (!Number.isFinite(sid) || sid <= 0) continue;
      const fa = faParsed.services.get(sid);
      const nameEn = String(item.name || '').trim();
      const categoryEn = String(item.category || 'General').trim();
      rows.push({
        serviceId: sid,
        categoryId: fa?.categoryId ?? null,
        platform: detectSmmPlatform(categoryEn, nameEn, fa?.category || ''),
        categoryEn,
        categoryFa: fa?.category ?? null,
        nameEn,
        nameFa: fa?.name ?? null,
        type: String(item.type || 'Default'),
        rateUsd: String(item.rate ?? '0'),
        minQty: Math.max(1, Math.round(Number(item.min || 10))),
        maxQty: Math.max(10, Math.round(Number(item.max || 100000))),
        refill: item.refill ? 1 : 0,
        cancel: item.cancel ? 1 : 0,
      });
    }
  } else if (enRes.parsed.services.size > 0) {
    for (const [sid, en] of enRes.parsed.services.entries()) {
      const fa = faParsed.services.get(sid);
      const categoryEn = en.category || 'General';
      rows.push({
        serviceId: sid,
        categoryId: en.categoryId || fa?.categoryId || null,
        platform: detectSmmPlatform(categoryEn, en.name, fa?.category || ''),
        categoryEn,
        categoryFa: fa?.category ?? null,
        nameEn: en.name,
        nameFa: fa?.name ?? null,
        type: 'Default',
        rateUsd: en.rateUsd,
        minQty: en.minQty,
        maxQty: en.maxQty,
        refill: 0,
        cancel: 0,
      });
    }
  }

  for (const r of rows) {
    r.categoryEn = hideSupplierName(r.categoryEn);
    r.categoryFa = hideSupplierName(r.categoryFa);
    r.nameEn = hideSupplierName(r.nameEn);
    r.nameFa = hideSupplierName(r.nameFa);
  }

  if (rows.length === 0) {
    return { ok: false, synced: false, count: existingCount, faCount: 0, error: 'Could not fetch ProSMM catalog.' };
  }

  runInTx(() => {
    db.exec('DELETE FROM smm_services');
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO smm_services
      (service_id, category_id, platform, category_en, category_fa, name_en, name_fa, type, rate_usd, min_qty, max_qty, refill, cancel, active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, unixepoch())
    `);
    for (const r of rows) {
      stmt.run(
        r.serviceId, r.categoryId, r.platform, r.categoryEn, r.categoryFa,
        r.nameEn, r.nameFa, r.type, r.rateUsd, r.minQty, r.maxQty, r.refill, r.cancel
      );
    }
  });

  setSetting('smm_catalog_synced_at', String(Date.now()));
  return { ok: true, synced: true, count: rows.length, faCount: faParsed.services.size };
}

export function getSmmServiceById(serviceId: number) {
  const r = db
    .prepare('SELECT * FROM smm_services WHERE service_id = ?')
    .get(Number(serviceId)) as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    serviceId: Number(r.service_id),
    platform: String(r.platform),
    categoryEn: String(r.category_en),
    categoryFa: r.category_fa ? String(r.category_fa) : String(r.category_en),
    nameEn: String(r.name_en),
    nameFa: r.name_fa ? String(r.name_fa) : String(r.name_en),
    rateUsd: Number(r.rate_usd || 0),
    minQty: Number(r.min_qty || 10),
    maxQty: Number(r.max_qty || 100000),
    refill: Boolean(r.refill),
    cancel: Boolean(r.cancel),
  };
}

export function listSmmCategories(platform?: string, lang = 'en') {
  const rows =
    platform && platform !== 'all'
      ? (db
          .prepare(
            `SELECT category_en, category_fa, platform, COUNT(*) AS svc_count
             FROM smm_services WHERE active = 1 AND platform = ?
             GROUP BY category_en ORDER BY svc_count DESC, category_en ASC`
          )
          .all(platform) as Record<string, unknown>[])
      : (db
          .prepare(
            `SELECT category_en, category_fa, platform, COUNT(*) AS svc_count
             FROM smm_services WHERE active = 1
             GROUP BY category_en ORDER BY svc_count DESC, category_en ASC`
          )
          .all() as Record<string, unknown>[]);

  return rows.map((r) => ({
    categoryEn: String(r.category_en),
    categoryFa: r.category_fa ? String(r.category_fa) : String(r.category_en),
    label: lang === 'fa' && r.category_fa ? String(r.category_fa) : String(r.category_en),
    platform: String(r.platform),
    count: Number(r.svc_count || 0),
  }));
}

export function querySmmServices(opts: {
  platform?: string;
  categoryEn?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}) {
  const safeSize = Math.max(1, Math.min(40, Number(opts.pageSize) || 18));
  const safePage = Math.max(0, Number(opts.page) || 0);
  const where: string[] = ['active = 1'];
  const params: (string | number)[] = [];

  if (opts.platform && opts.platform !== 'all') {
    where.push('platform = ?');
    params.push(opts.platform);
  }
  if (opts.categoryEn) {
    where.push('category_en = ?');
    params.push(opts.categoryEn);
  }
  const q = String(opts.query || '').trim();
  if (q) {
    const like = `%${q}%`;
    const idNum = /^\d+$/.test(q) ? Number(q) : -1;
    where.push('(name_en LIKE ? OR name_fa LIKE ? OR category_en LIKE ? OR category_fa LIKE ? OR service_id = ?)');
    params.push(like, like, like, like, idNum);
  }

  const whereSql = where.join(' AND ');
  const countRow = db.prepare(`SELECT COUNT(*) AS c FROM smm_services WHERE ${whereSql}`).get(...params) as { c: number };
  const total = Number(countRow?.c || 0);
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const clampedPage = Math.max(0, Math.min(safePage, totalPages - 1));
  const offset = clampedPage * safeSize;

  const rows = db
    .prepare(
      `SELECT service_id, category_id, platform, category_en, category_fa,
              name_en, name_fa, type, rate_usd, min_qty, max_qty, refill, cancel
       FROM smm_services WHERE ${whereSql}
       ORDER BY CAST(rate_usd AS REAL) ASC, service_id ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, safeSize, offset) as Record<string, unknown>[];

  return {
    items: rows.map((r) => ({
      serviceId: Number(r.service_id),
      categoryId: r.category_id ? String(r.category_id) : null,
      platform: String(r.platform),
      categoryEn: String(r.category_en),
      categoryFa: r.category_fa ? String(r.category_fa) : String(r.category_en),
      nameEn: String(r.name_en),
      nameFa: r.name_fa ? String(r.name_fa) : String(r.name_en),
      type: String(r.type || 'Default'),
      rateUsd: Number(r.rate_usd || 0),
      minQty: Number(r.min_qty || 10),
      maxQty: Number(r.max_qty || 100000),
      refill: Boolean(r.refill),
      cancel: Boolean(r.cancel),
    })),
    total,
    page: clampedPage,
    totalPages,
  };
}

