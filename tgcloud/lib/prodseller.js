import { fetch } from './http.js';

export const PRODSELLER_API_BASE = 'https://prodseller.com/v1';
export const DEFAULT_DIGITAL_MARKUP_PERCENT = 25;
const CATALOG_CACHE_MS = 2 * 60 * 1000;

export const DIGITAL_CATEGORIES = [
  { id: 'all', labelEn: 'All', labelFa: 'همه' },
  { id: 'ai', labelEn: 'AI & APIs', labelFa: 'هوش مصنوعی' },
  { id: 'vpn', labelEn: 'VPN & Proxy', labelFa: 'وی‌پی‌ان و پروکسی' },
  { id: 'design', labelEn: 'Design & Video', labelFa: 'طراحی و ویدیو' },
  { id: 'streaming', labelEn: 'Streaming', labelFa: 'فیلم و موزیک' },
  { id: 'productivity', labelEn: 'Productivity', labelFa: 'اداری و ایمیل' },
  { id: 'dev', labelEn: 'Dev & Cloud', labelFa: 'برنامه‌نویسی' },
];

export function classifyDigitalProduct(name) {
  const s = String(name || '').toLowerCase();
  if (/(chatgpt|claude|codex|elevenlabs|eleven labs|meta ai|muse|kimi|deepseek|framer ai|\bai\b)/i.test(s)) return 'ai';
  if (/(vpn|v2ray|proxy|surfshark|nord|proton|expressvpn|hma)/i.test(s)) return 'vpn';
  if (/(canva|capcut|figma|adobe|autodesk|alight|miro)/i.test(s)) return 'design';
  if (/(netflix|spotify|prime video|amazon prime|shahid|apple tv|youtube|scribd)/i.test(s)) return 'streaming';
  if (/(jetbrains|replit|render|github|cursor)/i.test(s)) return 'dev';
  if (/(office|ms365|notion|pdf|zoom|gmail|outlook|hotmail|udemy|edx|amazon)/i.test(s)) return 'productivity';
  return 'other';
}

export function applyDigitalMarkup(wholesaleUsd, markupPercent = DEFAULT_DIGITAL_MARKUP_PERCENT) {
  const base = Number(wholesaleUsd);
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_DIGITAL_MARKUP_PERCENT;
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Number((base * (1 + pct / 100)).toFixed(4));
}

export function calculateDigitalOrderPricing(wholesaleUnitUsd, quantity, markupPercent = DEFAULT_DIGITAL_MARKUP_PERCENT) {
  const unit = Number(wholesaleUnitUsd);
  const qty = Math.max(1, Math.round(Number(quantity) || 1));
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_DIGITAL_MARKUP_PERCENT;

  const wholesaleUsd = unit * qty;
  const retailUnitUsd = applyDigitalMarkup(unit, pct);
  const retailUsd = wholesaleUsd * (1 + pct / 100);
  const wholesaleCents = Math.round(wholesaleUsd * 100);
  const retailCents = Math.max(1, Math.ceil(retailUsd * 100));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);

  return { retailUnitUsd, wholesaleUsd, retailUsd, wholesaleCents, retailCents, commissionCents };
}

function normalizeProduct(raw) {
  const name = String(raw?.name || '').trim();
  const price = Number(raw?.finalPrice ?? raw?.price ?? 0);
  return {
    id: String(raw?.id || ''),
    name,
    description: String(raw?.description || '').trim(),
    price: Number.isFinite(price) ? price : 0,
    publicPrice: Number.isFinite(Number(raw?.publicPrice)) ? Number(raw.publicPrice) : price,
    imageUrl: raw?.imageUrl ? String(raw.imageUrl) : null,
    deliveryType: String(raw?.delivery?.type || 'instant'),
    sold: Number(raw?.sold || 0),
    inStock: Boolean(raw?.inStock),
    requiresEmailActivation: Boolean(raw?.requiresEmailActivation),
    activationPrompt: raw?.activationPrompt ? String(raw.activationPrompt) : null,
    category: classifyDigitalProduct(name),
  };
}

let catalogCache = null;

export function createProdSellerClient(apiKey) {
  const key = String(apiKey || '').trim();

  async function req(method, path, body, extraHeaders) {
    const headers = {
      'X-API-Key': key,
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(extraHeaders || {}),
    };
    const res = await fetch(`${PRODSELLER_API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {}
    if (!res.ok) {
      return { ok: false, status: res.status, error: String(data?.error || `ProdSeller HTTP ${res.status}`) };
    }
    return { ok: true, status: res.status, data };
  }

  return {
    async getBalance() {
      const r = await req('GET', '/balance');
      if (!r.ok) return r;
      return {
        ok: true,
        balance: Number(r.data.balance ?? 0),
        membership: String(r.data.membership || ''),
        username: String(r.data.username || ''),
      };
    },

    async listProducts(force = false) {
      if (!force && catalogCache && catalogCache.apiKey === key && Date.now() - catalogCache.fetchedAt < CATALOG_CACHE_MS) {
        return { ok: true, products: catalogCache.products };
      }
      const r = await req('GET', '/products');
      if (!r.ok) return r;
      const products = (Array.isArray(r.data.products) ? r.data.products : []).map(normalizeProduct);
      catalogCache = { apiKey: key, fetchedAt: Date.now(), products };
      return { ok: true, products };
    },

    async createOrder({ productId, quantity, email, emails, idempotencyKey }) {
      const payload = { productId, quantity };
      if (emails && emails.length > 0) payload.emails = emails;
      else if (email) payload.email = email;

      const r = await req(
        'POST',
        '/orders',
        payload,
        idempotencyKey ? { 'Idempotency-Key': String(idempotencyKey).slice(0, 100) } : undefined
      );
      if (!r.ok) return r;
      const d = r.data || {};
      const keys = Array.isArray(d.deliveredKeys)
        ? d.deliveredKeys.map(String)
        : d.deliveredKey
          ? [String(d.deliveredKey)]
          : [];
      const instructions = Array.isArray(d.activationInstructions) ? d.activationInstructions.map(String) : [];
      return {
        ok: true,
        orderId: String(d.orderId || d.id || d.order_id || (idempotencyKey ? `local_${String(idempotencyKey).slice(0, 90)}` : `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`)),
        status: String(d.status || 'pending'),
        amount: Number(d.amount ?? 0),
        deliveredKeys: keys,
        activationInstructions: instructions,
      };
    },

    async getOrder(orderId) {
      const r = await req('GET', `/orders/${encodeURIComponent(orderId)}`);
      if (!r.ok) return r;
      const d = r.data || {};
      const keys = Array.isArray(d.deliveredKeys)
        ? d.deliveredKeys.map(String)
        : d.deliveredKey
          ? [String(d.deliveredKey)]
          : [];
      const instructions = Array.isArray(d.activationInstructions) ? d.activationInstructions.map(String) : [];
      return {
        ok: true,
        orderId: String(d.orderId || orderId),
        status: String(d.status || 'pending'),
        deliveredKeys: keys,
        activationInstructions: instructions,
      };
    },
  };
}

