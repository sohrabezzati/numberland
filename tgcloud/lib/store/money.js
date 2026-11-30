/**
 * Money helpers & economic defaults (USD cents, AFN display).
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */


export const DEFAULT_STARS_PER_USD = 50;
export const DEFAULT_REFERRAL_REWARD_POINTS = 10;
export const DEFAULT_REFERRAL_WELCOME_POINTS = 0;
export const DEFAULT_POINTS_PER_USD = 100;
export const DEFAULT_AFN_PER_USD = 70;
export const DEFAULT_SMM_MARKUP_PERCENT = 25;

export function usdToCents(usd) {
  const num = Number(usd);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function centsToUsdString(cents) {
  const num = Number(cents || 0) / 100;
  return `$${num.toFixed(2)}`;
}

export function normalizeCurrency(code) {
  const c = String(code || '').trim().toUpperCase();
  if (c === 'AFN' || c === 'AFG' || c === 'افغانی') return 'AFN';
  return 'USD';
}

export function formatMoneyUsd(usd, currency = 'USD', afnPerUsd = DEFAULT_AFN_PER_USD, lang = 'en') {
  const num = Number(usd);
  if (!Number.isFinite(num)) return 'N/A';
  const cur = normalizeCurrency(currency);
  if (cur === 'AFN') {
    const rate = Number.isFinite(Number(afnPerUsd)) && Number(afnPerUsd) > 0 ? Number(afnPerUsd) : DEFAULT_AFN_PER_USD;
    const afn = num * rate;
    const unit = lang === 'fa' || lang === 'ar' ? 'افغانی' : 'AFG';
    if (afn === 0) return `0 ${unit}`;
    if (afn < 10) return `${afn.toFixed(1)} ${unit}`;
    return `${Math.round(afn).toLocaleString()} ${unit}`;
  }
  if (num > 0 && num < 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(2)}`;
}

export function formatMoneyCents(cents, currency = 'USD', afnPerUsd = DEFAULT_AFN_PER_USD, lang = 'en') {
  return formatMoneyUsd(Number(cents || 0) / 100, currency, afnPerUsd, lang);
}
