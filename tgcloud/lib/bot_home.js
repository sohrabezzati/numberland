import { getMe, ServerApiError, apiErrorText } from './server_api.js';
import { buildMainMenuKeyboard, getWelcomeMessage, escapeHtml, refreshMiniAppUrl } from './ui.js';
import { normalizeCurrency, DEFAULT_AFN_PER_USD } from './store/money.js';
import { t } from './i18n.js';

/**
 * Home screen (welcome text + main menu) from the user's main Gelim account.
 * Returns { text, keyboard, me } — or an error screen when the server refuses/is unreachable.
 */
export async function renderHome(userId, firstName, lang) {
  await refreshMiniAppUrl(userId);
  let me;
  try {
    me = await getMe(userId);
  } catch (err) {
    return { text: errorScreenText(err, lang), keyboard: undefined, me: null, error: err };
  }
  const currency = normalizeCurrency(me.user?.currency || 'USD');
  const afnRate = Number(me.config?.afnPerUsd) || DEFAULT_AFN_PER_USD;
  const balanceCents = Number(me.wallet?.balanceCents || 0);
  return {
    me,
    text: getWelcomeMessage(
      firstName,
      Boolean(me.config?.vnConfigured),
      balanceCents,
      lang,
      Number(me.wallet?.pointsBalance || 0),
      currency,
      afnRate
    ),
    keyboard: buildMainMenuKeyboard(false, balanceCents, lang, currency, afnRate),
  };
}

/** Localized one-liner for a server error (restricted accounts get the restricted notice). */
export function errorScreenText(err, lang) {
  if (err instanceof ServerApiError && (err.code === 'RESTRICTED' || err.status === 403)) return t(lang, 'restricted_msg');
  return `⚠️ ${escapeHtml(apiErrorText(err, lang, t))}`;
}
