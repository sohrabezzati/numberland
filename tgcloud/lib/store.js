/**
 * What remains of the bot's local store after the move to the main Gelim API: money formatting
 * helpers, bot-local settings (ui_state, locks, server connection) and per-user prefs (proxied to
 * the main server). Balances, orders, deposits and referrals live only on the main server.
 */
export {
  DEFAULT_STARS_PER_USD,
  DEFAULT_REFERRAL_REWARD_POINTS,
  DEFAULT_REFERRAL_WELCOME_POINTS,
  DEFAULT_POINTS_PER_USD,
  DEFAULT_AFN_PER_USD,
  DEFAULT_SMM_MARKUP_PERCENT,
  usdToCents,
  centsToUsdString,
  normalizeCurrency,
  formatMoneyUsd,
  formatMoneyCents,
} from './store/money.js';
export {
  getSetting,
  setSetting,
  deleteSetting,
  hasUserSelectedLang,
  getUserLang,
  setUserLang,
  forgetUserPrefs,
  setUserState,
  getUserState,
  clearUserState,
  getUserCurrency,
  setUserCurrency,
} from './store/settings.js';
export { acquireUserLock, releaseUserLock, withUserLock, getOwnerId } from './store/access.js';
