/**
 * i18n parity check for both dictionaries:
 *  - src/i18n/index.ts      (Mini App, DICT)
 *  - tgcloud/lib/i18n.js    (bot, MESSAGES + lib/locales/*.js)
 * Fails when a key is missing in any of fa/en/ar/ru/tr, when {placeholders} differ from English,
 * or when a non-English entry is an untranslated copy of a long English sentence.
 * Usage: npx tsx scripts/check-i18n.ts
 */
import { DICT } from '../src/i18n/index';
// @ts-ignore — plain ESM module from the tgcloud isolate (no types)
import { ALL_MESSAGES } from '../tgcloud/lib/i18n.js';

const LANGS = ['fa', 'en', 'ar', 'ru', 'tr'] as const;
const problems: string[] = [];

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
// Strings that are legitimately identical across languages (brands, codes, symbols).
const looksTranslatable = (s: string) => /[A-Za-z]{3,}.*\s+.*[A-Za-z]{3,}/.test(s.replace(/<[^>]+>|\{\w+\}/g, '')) && s.length > 24;

function check(name: string, table: Record<string, Record<string, string>>) {
  const allKeys = new Set<string>();
  for (const l of LANGS) for (const k of Object.keys(table[l] || {})) allKeys.add(k);
  for (const key of allKeys) {
    const en = table.en?.[key];
    for (const l of LANGS) {
      const v = table[l]?.[key];
      if (v === undefined) { problems.push(`${name}: [${l}] missing "${key}"`); continue; }
      if (en === undefined) continue;
      if (placeholders(v) !== placeholders(en)) problems.push(`${name}: [${l}] "${key}" placeholders {${placeholders(v)}} ≠ en {${placeholders(en)}}`);
      if (l !== 'en' && v === en && looksTranslatable(en)) problems.push(`${name}: [${l}] "${key}" is untranslated English`);
    }
  }
  return allKeys.size;
}

const a = check('src/i18n', DICT as Record<string, Record<string, string>>);
const b = check('tgcloud/i18n', ALL_MESSAGES);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\ni18n check failed: ${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`i18n check passed: ${a} Mini App keys, ${b} bot keys × 5 languages.`);
