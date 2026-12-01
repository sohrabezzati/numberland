import { findSupplierLeaks } from '../glossary.js';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** Persian/Arabic-Indic digits → Latin; drops thousands separators inside numbers. */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/(\d)[,٬'’ ](?=\d{3}\b)/g, '$1')
    .replace(/٫/g, '.');
}

/** Numeric tokens of a text (integers/decimals), after digit normalization. */
export function numberTokens(s: string): string[] {
  return (normalizeDigits(s).match(/\d+(?:\.\d+)?/g) || []).map((n) => String(Number(n)));
}

/** Locale-specific cleanup applied before validation (never changes meaning). */
export function polish(locale: string, text: string): string {
  let t = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (locale === 'fa') t = t.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  if (locale === 'fa' || locale === 'ar') t = normalizeDigits(t); // rule 3: Latin digits everywhere
  return t;
}

const SCRIPT: Record<string, RegExp> = {
  fa: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g,
  ar: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g,
  ru: /[Ѐ-ӿ]/g,
};

function scriptRatio(locale: string, text: string): number | null {
  const re = SCRIPT[locale];
  if (!re) return null;
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.length < 6) return null;
  return (text.match(re) || []).length / letters.length;
}

/**
 * Validates one translated field. Returns a list of problems (empty = valid).
 * `source` is the brand-stripped source text.
 */
export function validateField(locale: string, field: string, source: string, out: string): string[] {
  const problems: string[] = [];
  if (!source.trim()) return problems; // nothing to translate
  if (!out.trim()) return [`${locale}.${field}: empty`];

  const leaks = findSupplierLeaks(out);
  if (leaks.length) problems.push(`${locale}.${field}: supplier name (${leaks.join(', ')})`);

  // Every number in the source must survive (outputs may add none-critical numbers, e.g. "24/7").
  const want = numberTokens(source);
  const have = numberTokens(out);
  const pool = [...have];
  const missing: string[] = [];
  for (const n of want) {
    const i = pool.indexOf(n);
    if (i >= 0) pool.splice(i, 1);
    else missing.push(n);
  }
  if (missing.length) problems.push(`${locale}.${field}: numbers changed/missing (${missing.slice(0, 5).join(', ')})`);

  if (source.length >= 12) {
    const ratio = out.length / source.length;
    if (ratio < 0.3 || ratio > 4) problems.push(`${locale}.${field}: length ratio ${ratio.toFixed(2)}`);
  }

  const sr = scriptRatio(locale, out);
  if (sr !== null && sr < 0.4) problems.push(`${locale}.${field}: not in ${locale} script (${Math.round(sr * 100)}%)`);
  return problems;
}
