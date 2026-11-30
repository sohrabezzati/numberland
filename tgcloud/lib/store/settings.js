/**
 * Key-value settings, provider/gateway config, per-user prefs (language, currency) and bot UI state.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, and } from 'sdk/db';
import { settings } from '../../schema.js';
import { DEFAULT_BASE_URL, DEFAULT_MARKUP_PERCENT } from '../provider.js';
import { normalizeLang } from '../i18n.js';
import { DEFAULT_STARS_PER_USD, DEFAULT_AFN_PER_USD, DEFAULT_SMM_MARKUP_PERCENT, normalizeCurrency } from './money.js';

export async function getSetting(key) {
  const row = await db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? row.value : null;
}

export async function setSetting(key, value) {
  await db
    .insert(settings)
    .values({ key, value: String(value), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: String(value), updatedAt: new Date() },
    })
    .run();
}

export async function deleteSetting(key) {
  await db.delete(settings).where(eq(settings.key, key)).run();
}

export async function getApiConfig() {
  const apiKey =
    (await getSetting('provider_api_key')) || (await getSetting('secondnumber_api_key'));
  const baseUrl =
    (await getSetting('provider_base_url')) ||
    (await getSetting('secondnumber_base_url')) ||
    DEFAULT_BASE_URL;
  return { apiKey, baseUrl };
}

export async function getMarkupPercent() {
  const raw = await getSetting('markup_percent');
  if (raw === null || raw === '') return DEFAULT_MARKUP_PERCENT;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : DEFAULT_MARKUP_PERCENT;
}

export async function setMarkupPercent(percent) {
  await setSetting('markup_percent', String(percent));
}

export async function getStarsPerUsd() {
  const raw = await getSetting('stars_per_usd');
  if (!raw) return DEFAULT_STARS_PER_USD;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : DEFAULT_STARS_PER_USD;
}

export async function setStarsPerUsd(rate) {
  await setSetting('stars_per_usd', String(Math.round(Number(rate))));
}

export async function getPayInfo() {
  return await getSetting('crypto_pay_info');
}

export async function setPayInfo(info) {
  await setSetting('crypto_pay_info', String(info));
}

export async function getPaymentAddresses() {
  const [binanceUid, usdtBep20, usdcBep20, binanceApiKey, binanceApiSecret] =
    await Promise.all([
      getSetting('pay_binance_uid'),
      getSetting('pay_usdt_bep20'),
      getSetting('pay_usdc_bep20'),
      getSetting('binance_api_key'),
      getSetting('binance_api_secret'),
    ]);
  return {
    binance: binanceUid || '',
    usdt_bep20: usdtBep20 || usdcBep20 || '',
    usdc_bep20: usdcBep20 || usdtBep20 || '',
    binanceApiKey: binanceApiKey || '',
    binanceApiSecret: binanceApiSecret || '',
  };
}

export async function setPaymentAddress(method, value) {
  const m = String(method || '').toLowerCase();
  const v = String(value || '').trim();
  // Validate before saving: a typo in a receiving address sends customer funds to the wrong place.
  if (v) {
    const isBep20 = ['bep20', 'bsc', 'usdt_bep20', 'usdt', 'usdc_bep20', 'usdc'].includes(m);
    if (isBep20 && !/^0x[a-fA-F0-9]{40}$/.test(v)) {
      throw new Error('Invalid BEP20 address. Expected 0x followed by 40 hex characters.');
    }
    if ((m === 'binance' || m === 'uid') && !/^\d{5,20}$/.test(v)) {
      throw new Error('Invalid Binance Pay UID. Expected digits only.');
    }
  }
  if (m === 'binance' || m === 'uid') {
    await setSetting('pay_binance_uid', v);
  } else if (m === 'bep20' || m === 'bsc') {
    await setSetting('pay_usdt_bep20', v);
    await setSetting('pay_usdc_bep20', v);
  } else if (m === 'usdt_bep20' || m === 'usdt') {
    await setSetting('pay_usdt_bep20', v);
  } else if (m === 'usdc_bep20' || m === 'usdc') {
    await setSetting('pay_usdc_bep20', v);
  } else {
    throw new Error('Unknown payment method. Use: binance, bep20, usdt_bep20, or usdc_bep20.');
  }
}

export async function setBinanceApiCredentials(apiKey, apiSecret) {
  await setSetting('binance_api_key', String(apiKey).trim());
  await setSetting('binance_api_secret', String(apiSecret).trim());
}

export async function hasUserSelectedLang(userId) {
  if (!userId) return false;
  const saved = await getSetting(`user_lang:${userId}`);
  return Boolean(saved);
}

export async function getUserLang(userId, fallbackCode = 'en') {
  if (userId) {
    const saved = await getSetting(`user_lang:${userId}`);
    if (saved) return normalizeLang(saved);
  }
  return normalizeLang(fallbackCode);
}

export async function setUserLang(userId, lang) {
  if (!userId) return 'en';
  const norm = normalizeLang(lang);
  await setSetting(`user_lang:${userId}`, norm);
  return norm;
}

export async function setUserState(userId, state) {
  const payload = {
    ...state,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 min TTL
  };
  await setSetting(`ui_state:${userId}`, JSON.stringify(payload));
}

export async function getUserState(userId) {
  const raw = await getSetting(`ui_state:${userId}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
      await clearUserState(userId);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearUserState(userId) {
  await deleteSetting(`ui_state:${userId}`);
}

// ==========================================
// Currency (USD / AFG) & ProSMM Config + Orders
// ==========================================

export async function getUserCurrency(userId) {
  if (!userId) return 'USD';
  const saved = await getSetting(`user_currency:${userId}`);
  return normalizeCurrency(saved || 'USD');
}

export async function setUserCurrency(userId, currency) {
  const norm = normalizeCurrency(currency);
  if (userId) {
    await setSetting(`user_currency:${userId}`, norm);
  }
  return norm;
}

export async function getAfnPerUsd() {
  const raw = await getSetting('afn_per_usd');
  if (raw === null || raw === '') return DEFAULT_AFN_PER_USD;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : DEFAULT_AFN_PER_USD;
}

export async function setAfnPerUsd(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) throw new Error('AFG exchange rate must be positive.');
  await setSetting('afn_per_usd', String(num));
}

export async function getProSmmApiKey() {
  return await getSetting('prosmm_api_key');
}

export async function setProSmmApiKey(apiKey) {
  await setSetting('prosmm_api_key', String(apiKey || '').trim());
}

export async function getSmmMarkupPercent() {
  const raw = await getSetting('smm_markup_percent');
  if (raw === null || raw === '') return DEFAULT_SMM_MARKUP_PERCENT;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : DEFAULT_SMM_MARKUP_PERCENT;
}

export async function setSmmMarkupPercent(percent) {
  await setSetting('smm_markup_percent', String(percent));
}

export async function getProdSellerApiKey() {
  return (await getSetting('prodseller_api_key')) || '';
}

export async function setProdSellerApiKey(apiKey) {
  await setSetting('prodseller_api_key', String(apiKey || '').trim());
}

export async function getHesabPayApiKey() {
  return (await getSetting('hesabpay_api_key')) || '';
}

export async function setHesabPayApiKey(apiKey) {
  await setSetting('hesabpay_api_key', String(apiKey || '').trim());
}

export async function getDigitalMarkupPercent() {
  const raw = await getSetting('digital_markup_percent');
  if (raw === null || raw === undefined || raw === '') return 25;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : 25;
}

export async function setDigitalMarkupPercent(pct) {
  const num = Number(pct);
  if (!Number.isFinite(num) || num < 0 || num > 500) {
    throw new Error('Markup must be between 0 and 500.');
  }
  await setSetting('digital_markup_percent', String(num));
}
