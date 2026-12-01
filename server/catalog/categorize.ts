import { db } from '../db/index.js';
import { detectSmmPlatform } from '../lib/prosmm.js';
import { classifyDigitalProduct } from '../lib/prodseller.js';
import type { SanitizedItem } from './normalize.js';
import type { ServiceType } from './types.js';

/**
 * Tier 1 (deterministic) categorization. Returns a category slug, or null when the rules can't
 * decide — the item then goes to `<type>-other` and the Gemini batch picks a better slug
 * (tier 2) from the allowed list in the same translation call.
 */
export function ruleCategorySlug(type: ServiceType, item: SanitizedItem): { slug: string; confident: boolean } {
  if (type === 'smm') {
    const platform = detectSmmPlatform(item.sourceGroup || '', item.sourceTitle, item.categoryHint || '');
    return { slug: `smm-${platform}`, confident: platform !== 'other' };
  }
  const cat = classifyDigitalProduct(`${item.sourceTitle} ${item.categoryHint || ''}`);
  return { slug: `digital-${cat === 'all' ? 'other' : cat}`, confident: cat !== 'other' };
}

let slugCache: { at: number; map: Map<string, number> } | null = null;

export function categoryIdBySlug(slug: string): number | null {
  if (!slugCache || Date.now() - slugCache.at > 60_000) {
    const rows = db.prepare('SELECT id, slug FROM categories').all() as { id: number; slug: string }[];
    slugCache = { at: Date.now(), map: new Map(rows.map((r) => [r.slug, Number(r.id)])) };
  }
  return slugCache.map.get(slug) ?? null;
}

export function invalidateCategoryCache() {
  slugCache = null;
}

/** Allowed slugs for a service type (sent to Gemini for tier-2 categorization). */
export function categorySlugs(type: ServiceType): string[] {
  return (
    db.prepare('SELECT slug FROM categories WHERE service_type = ? AND active = 1 ORDER BY sort_order').all(type) as {
      slug: string;
    }[]
  ).map((r) => r.slug);
}
