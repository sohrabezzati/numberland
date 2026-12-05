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
export function polish(locale: string, text: string, multiline = false): string {
  let t = multiline
    ? String(text ?? '')
        .split(/\r?\n/)
        .map((line) => line.replace(/\s+/g, ' ').replace(/^[-*•·]\s*/, '').trim())
        .filter(Boolean)
        .join('\n')
    : String(text ?? '').replace(/\s+/g, ' ').trim();
  if (locale === 'fa') t = t.replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  if (locale === 'fa') t = normalizeDigits(t); // rule 3: Latin digits everywhere
  return t;
}

const SCRIPT: Record<string, RegExp> = {
  fa: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g,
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

/**
 * Validates one WRITTEN (not translated) field — tagline / description / highlights — against the
 * product facts it was written from. The copy may rephrase freely but must not invent numbers
 * (prices, speeds, guarantees, quantities) that are not in the facts, nor name a supplier.
 */
export function validateComposed(locale: string, field: string, facts: string, out: string): string[] {
  const problems: string[] = [];
  if (!out.trim()) return [`${locale}.${field}: empty`];
  const leaks = findSupplierLeaks(out);
  if (leaks.length) problems.push(`${locale}.${field}: supplier name (${leaks.join(', ')})`);
  const allowed = new Set([...numberTokens(facts), '1']);
  const invented = numberTokens(out).filter((n) => !allowed.has(n));
  if (invented.length) problems.push(`${locale}.${field}: numbers not in the facts (${[...new Set(invented)].slice(0, 5).join(', ')})`);
  const min = field === 'tagline' ? 8 : field === 'highlights' ? 30 : 120;
  const max = field === 'tagline' ? 140 : field === 'highlights' ? 700 : 1400;
  if (out.length < min || out.length > max) problems.push(`${locale}.${field}: length ${out.length} (expected ${min}-${max})`);
  if (field === 'highlights') {
    const lines = out.split('\n').filter(Boolean).length;
    if (lines < 3 || lines > 6) problems.push(`${locale}.${field}: ${lines} bullets (expected 3-6)`);
  }
  const sr = scriptRatio(locale, out);
  if (sr !== null && sr < 0.4) problems.push(`${locale}.${field}: not in ${locale} script (${Math.round(sr * 100)}%)`);
  return problems;
}
