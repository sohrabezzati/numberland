/**
 * Key-value settings (bot-local), per-user prefs (language, currency — stored on the main server) and bot UI state.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, and } from 'sdk/db';
import { settings } from '../../schema.js';
import { normalizeLang } from '../i18n.js';
import { normalizeCurrency } from './money.js';
import { serverCall } from '../server_api.js';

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

// Language & currency live on the user's main Gelim account (shared with the Mini App and web).
// Cached per isolate for a minute; the chat keeps working (fallback language) if the server is down.
const PREFS_TTL_MS = 60 * 1000;
const prefsCache = new Map();

async function loadPrefs(userId) {
  const hit = prefsCache.get(userId);
  if (hit && Date.now() - hit.at < PREFS_TTL_MS) return hit;
  const me = await serverCall(userId, 'GET', '/api/bot/me');
  const entry = {
    at: Date.now(),
    lang: normalizeLang(me?.user?.lang || 'en'),
    currency: normalizeCurrency(me?.user?.currency || 'USD'),
    langChosen: Boolean(me?.langChosen),
  };
  prefsCache.set(userId, entry);
  return entry;
}

export function forgetUserPrefs(userId) {
  prefsCache.delete(userId);
}

export async function hasUserSelectedLang(userId) {
  if (!userId) return false;
  try {
    return (await loadPrefs(userId)).langChosen;
  } catch {
    return true; // don't nag with the language picker while the server is unreachable
  }
}

export async function getUserLang(userId, fallbackCode = 'en') {
  if (userId) {
    try {
      return (await loadPrefs(userId)).lang;
    } catch {
      /* fall back */
    }
  }
  return normalizeLang(fallbackCode);
}

export async function setUserLang(userId, lang) {
  if (!userId) return 'en';
  const norm = normalizeLang(lang);
  await serverCall(userId, 'POST', '/api/prefs', { lang: norm });
  await serverCall(userId, 'POST', '/api/bot/lang-chosen', {}).catch(() => {});
  const hit = prefsCache.get(userId);
  prefsCache.set(userId, { ...(hit || { currency: 'USD' }), at: Date.now(), lang: norm, langChosen: true });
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
  try {
    return (await loadPrefs(userId)).currency;
  } catch {
    return 'USD';
  }
}

export async function setUserCurrency(userId, currency) {
  const norm = normalizeCurrency(currency);
  if (userId) {
    await serverCall(userId, 'POST', '/api/prefs', { currency: norm });
    const hit = prefsCache.get(userId);
    if (hit) prefsCache.set(userId, { ...hit, currency: norm });
  }
  return norm;
}
