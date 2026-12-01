import { db } from '../db/index.js';
import { getSetting } from '../lib/store.js';

export interface GlossaryTerm {
  id: number;
  term: string;
  kind: 'protect' | 'strip';
  localeForms: Record<string, string>;
  caseSensitive: boolean;
  note: string | null;
}

/** Platform locales (fa,en,ar,ru,tr by default). Adding one here needs no schema change. */
export function getPlatformLocales(): string[] {
  const raw = getSetting('platform_locales') || 'fa,en,ar,ru,tr';
  const list = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(s));
  return list.length ? [...new Set(list)] : ['fa', 'en', 'ar', 'ru', 'tr'];
}

export const RTL_LOCALES = new Set(['fa', 'ar', 'he', 'ur', 'ps']);

let cache: { at: number; terms: GlossaryTerm[] } | null = null;

export function listGlossary(): GlossaryTerm[] {
  if (cache && Date.now() - cache.at < 30_000) return cache.terms;
  const rows = db.prepare('SELECT * FROM glossary_terms ORDER BY kind, term').all() as Record<string, unknown>[];
  const terms = rows.map((r) => ({
    id: Number(r.id),
    term: String(r.term),
    kind: r.kind === 'strip' ? ('strip' as const) : ('protect' as const),
    localeForms: (() => {
      try {
        return JSON.parse(String(r.locale_forms_json || '{}')) as Record<string, string>;
      } catch {
        return {};
      }
    })(),
    caseSensitive: Boolean(r.case_sensitive),
    note: r.note ? String(r.note) : null,
  }));
  cache = { at: Date.now(), terms };
  return terms;
}

export function invalidateGlossary() {
  cache = null;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Regex matching a term as a whole word-ish token (also inside URLs like prosmm.io). */
function termRegex(t: GlossaryTerm) {
  const core = escapeRe(t.term).replace(/\\ /g, '\\s*');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${core}(?=$|[^\\p{L}\\p{N}])`, t.caseSensitive ? 'gu' : 'giu');
}

/** Removes every 'strip' term (supplier names) and tidies the whitespace/punctuation left behind. */
export function stripSupplierTerms(text: string | null | undefined): string {
  let out = String(text ?? '');
  if (!out) return out;
  for (const t of listGlossary()) {
    if (t.kind !== 'strip') continue;
    out = out.replace(termRegex(t), '$1');
  }
  return out
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/\s+([,.;:!?،؛])/g, '$1')
    .replace(/^[\s\-–—|:·]+|[\s\-–—|:·]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Returns the strip terms found in a text (used to validate AI output). */
export function findSupplierLeaks(text: string): string[] {
  const hits: string[] = [];
  const lower = text.toLowerCase();
  for (const t of listGlossary()) {
    if (t.kind !== 'strip') continue;
    const re = termRegex(t);
    const once = new RegExp(re.source, re.flags.replace('g', '')); // .test on a /g regex is stateful
    if (once.test(text) || lower.replace(/[\s.\-_]/g, '').includes(t.term.toLowerCase().replace(/[\s.\-_]/g, ''))) {
      hits.push(t.term);
    }
  }
  return hits;
}
