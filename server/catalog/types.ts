export type ServiceType = 'smm' | 'digital' | 'numbers';
export type ItemStatus = 'draft' | 'published' | 'out_of_stock' | 'archived';

/** Translatable text fields per entity type. Order matters only for prompts/UI. */
export const TEXT_FIELDS = {
  smm: ['title', 'group', 'tagline', 'description', 'highlights'],
  digital: ['title', 'tagline', 'description', 'highlights', 'instructions'],
  number_service: ['name'],
  category: ['name'],
} as const;

/** One vendor item after adapter normalization (before brand-stripping / hashing). */
export interface NormalizedItem {
  vendorItemId: string;
  sourceTitle: string;
  /** SMM: the vendor's own grouping label (e.g. "Instagram Followers [Real]"). */
  sourceGroup?: string | null;
  sourceDescription?: string | null;
  sourceInstructions?: string | null;
  /** Hint for the rule categorizer (e.g. platform text). */
  categoryHint?: string;
  /** USD × 1e6 (SMM: per 1,000; digital: per unit). */
  wholesaleMicros: number;
  currency?: string;
  minQty?: number | null;
  maxQty?: number | null;
  /** null = unknown/unlimited, 0 = out of stock. */
  stock?: number | null;
  attrs?: Record<string, unknown>;
  /** Vendor-supplied translations, stored with origin 'vendor' (replaced by AI unless locked). */
  vendorTranslations?: Record<string, Partial<Record<string, string>>>;
  raw?: unknown;
}

export interface NumberOffer {
  serviceCode: string;
  countryId: string;
  wholesaleMicros: number;
  stock: number;
}

export interface AdapterResult {
  items?: NormalizedItem[];
  offers?: NumberOffer[];
}

export interface VendorRow {
  id: string;
  kind: ServiceType;
  adapter: string;
  name: string;
  enabled: boolean;
  baseUrl: string | null;
  config: Record<string, unknown>;
  markupPercent: number | null;
  publishMode: 'auto' | 'review';
  syncIntervalSec: number | null;
  lastSyncAt: number | null;
  lastStatus: string | null;
  hasApiKey: boolean;
}

export interface VendorContext {
  vendor: VendorRow;
  apiKey: string;
  baseUrl: string | null;
}

export interface VendorAdapter {
  id: string;
  kind: ServiceType;
  /** Human label for the admin "add vendor" picker. */
  label: string;
  /** Whether this adapter needs an API key to fetch the catalog at all. */
  requiresKey: boolean;
  fetchCatalog(ctx: VendorContext): Promise<AdapterResult>;
  testConnection(ctx: VendorContext): Promise<{ ok: boolean; balance?: string; currency?: string; error?: string }>;
}
