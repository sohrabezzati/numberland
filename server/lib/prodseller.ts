import { getSetting } from './store.js';
import { httpFetch } from './http.js';

export const PRODSELLER_API_BASE = 'https://prodseller.com/v1';
export const DEFAULT_DIGITAL_MARKUP_PERCENT = 25;
const CATALOG_CACHE_MS = 2 * 60 * 1000;

export type DigitalCategoryId = 'all' | 'ai' | 'vpn' | 'design' | 'streaming' | 'productivity' | 'dev' | 'other';

export const DIGITAL_CATEGORIES: Array<{ id: DigitalCategoryId; labelEn: string; labelFa: string }> = [
  { id: 'all', labelEn: 'All', labelFa: 'همه' },
  { id: 'ai', labelEn: 'AI & APIs', labelFa: 'هوش مصنوعی' },
  { id: 'vpn', labelEn: 'VPN & Proxy', labelFa: 'وی‌پی‌ان و پروکسی' },
  { id: 'design', labelEn: 'Design & Video', labelFa: 'طراحی و ویدیو' },
  { id: 'streaming', labelEn: 'Streaming', labelFa: 'فیلم و موزیک' },
  { id: 'productivity', labelEn: 'Productivity', labelFa: 'اداری و ایمیل' },
  { id: 'dev', labelEn: 'Dev & Cloud', labelFa: 'برنامه‌نویسی' },
];

export interface ProdSellerProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  publicPrice: number;
  imageUrl: string | null;
  deliveryType: string;
  sold: number;
  inStock: boolean;
  requiresEmailActivation: boolean;
  activationPrompt: string | null;
  category: DigitalCategoryId;
}

export function classifyDigitalProduct(name: string): DigitalCategoryId {
  const s = name.toLowerCase();
  if (/(chatgpt|claude|codex|elevenlabs|eleven labs|meta ai|muse|kimi|deepseek|framer ai|\bai\b)/i.test(s)) return 'ai';
  if (/(vpn|v2ray|proxy|surfshark|nord|proton|expressvpn|hma)/i.test(s)) return 'vpn';
  if (/(canva|capcut|figma|adobe|autodesk|alight|miro)/i.test(s)) return 'design';
  if (/(netflix|spotify|prime video|amazon prime|shahid|apple tv|youtube|scribd)/i.test(s)) return 'streaming';
  if (/(jetbrains|replit|render|github|cursor)/i.test(s)) return 'dev';
  if (/(office|ms365|notion|pdf|zoom|gmail|outlook|hotmail|udemy|edx|amazon)/i.test(s)) return 'productivity';
  return 'other';
}

export function applyDigitalMarkup(wholesaleUsd: number, markupPercent = DEFAULT_DIGITAL_MARKUP_PERCENT) {
  const base = Number(wholesaleUsd);
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_DIGITAL_MARKUP_PERCENT;
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Number((base * (1 + pct / 100)).toFixed(4));
}

export function calculateDigitalOrderPricing(wholesaleUnitUsd: number, quantity: number, markupPercent = DEFAULT_DIGITAL_MARKUP_PERCENT) {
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

export function normalizeProduct(raw: Record<string, unknown>): ProdSellerProduct {
  const name = String(raw.name || '').trim();
  const delivery = (raw.delivery as Record<string, unknown> | undefined) || {};
  const price = Number(raw.finalPrice ?? raw.price ?? 0);
  return {
    id: String(raw.id || ''),
    name,
    description: String(raw.description || '').trim(),
    price: Number.isFinite(price) ? price : 0,
    publicPrice: Number.isFinite(Number(raw.publicPrice)) ? Number(raw.publicPrice) : price,
    imageUrl: raw.imageUrl ? String(raw.imageUrl) : null,
    deliveryType: String(delivery.type || 'instant'),
    sold: Number(raw.sold || 0),
    inStock: Boolean(raw.inStock),
    requiresEmailActivation: Boolean(raw.requiresEmailActivation),
    activationPrompt: raw.activationPrompt ? String(raw.activationPrompt) : null,
    category: classifyDigitalProduct(name),
  };
}

let catalogCache: { apiKey: string; fetchedAt: number; products: ProdSellerProduct[] } | null = null;

export function createProdSellerClient(apiKey: string) {
  const key = String(apiKey || '').trim();

  async function req<T>(method: 'GET' | 'POST', path: string, body?: unknown, extraHeaders?: Record<string, string>) {
    // GETs retry; POST (order creation) never does — it also carries an Idempotency-Key.
    const res = await httpFetch(`${PRODSELLER_API_BASE}${path}`, {
      method,
      headers: {
        'X-API-Key': key,
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(extraHeaders || {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }, { timeoutMs: path.startsWith('/products') ? 45_000 : 25_000, retries: method === 'GET' ? 2 : 0 });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return { ok: false as const, status: res.status, error: String(data?.error || `ProdSeller HTTP ${res.status}`) };
    }
    return { ok: true as const, status: res.status, data: data as T };
  }

  return {
    async getBalance() {
      const r = await req<{ balance: number; membership?: string; username?: string }>('GET', '/balance');
      if (!r.ok) return r;
      return {
        ok: true as const,
        balance: Number(r.data.balance ?? 0),
        membership: String(r.data.membership || ''),
        username: String(r.data.username || ''),
      };
    },

    async listProducts(force = false) {
      if (!force && catalogCache && catalogCache.apiKey === key && Date.now() - catalogCache.fetchedAt < CATALOG_CACHE_MS) {
        return { ok: true as const, products: catalogCache.products };
      }
      const r = await req<{ products: Record<string, unknown>[] }>('GET', '/products');
      if (!r.ok) return r;
      const products = (Array.isArray(r.data.products) ? r.data.products : []).map(normalizeProduct);
      catalogCache = { apiKey: key, fetchedAt: Date.now(), products };
      return { ok: true as const, products };
    },

    async getProduct(id: string) {
      const r = await req<Record<string, unknown>>('GET', `/products/${encodeURIComponent(id)}`);
      if (!r.ok) return r;
      return {
        ok: true as const,
        product: normalizeProduct(r.data),
        stock: r.data.stock === null || r.data.stock === undefined ? null : Number(r.data.stock),
      };
    },

    async createOrder(input: { productId: string; quantity: number; email?: string; emails?: string[]; idempotencyKey?: string }) {
      const payload: Record<string, unknown> = {
        productId: input.productId,
        quantity: input.quantity,
      };
      if (input.emails && input.emails.length > 0) payload.emails = input.emails;
      else if (input.email) payload.email = input.email;

      const r = await req<Record<string, unknown>>(
        'POST',
        '/orders',
        payload,
        input.idempotencyKey ? { 'Idempotency-Key': input.idempotencyKey.slice(0, 100) } : undefined
      );
      if (!r.ok) return r;
      const d = r.data;
      const keys = Array.isArray(d.deliveredKeys)
        ? d.deliveredKeys.map(String)
        : d.deliveredKey
          ? [String(d.deliveredKey)]
          : [];
      const instructions = Array.isArray(d.activationInstructions) ? d.activationInstructions.map(String) : [];
      return {
        ok: true as const,
        orderId: String(d.orderId || ''),
        status: String(d.status || 'pending'),
        amount: Number(d.amount ?? 0),
        deliveredKeys: keys,
        activationInstructions: instructions,
      };
    },

    async getOrder(orderId: string) {
      const r = await req<Record<string, unknown>>('GET', `/orders/${encodeURIComponent(orderId)}`);
      if (!r.ok) return r;
      const d = r.data;
      const keys = Array.isArray(d.deliveredKeys)
        ? d.deliveredKeys.map(String)
        : d.deliveredKey
          ? [String(d.deliveredKey)]
          : [];
      const instructions = Array.isArray(d.activationInstructions) ? d.activationInstructions.map(String) : [];
      return {
        ok: true as const,
        orderId: String(d.orderId || orderId),
        status: String(d.status || 'pending'),
        deliveredKeys: keys,
        activationInstructions: instructions,
      };
    },
  };
}

export function getProdSellerKey() {
  return getSetting('prodseller_api_key') || '';
}
