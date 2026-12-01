import { api } from 'sdk';
import { apiPost, rememberTgUser } from '../lib/server_api.js';
import { isMaintenance } from '../lib/maintenance.js';
import { t, normalizeLang } from '../lib/i18n.js';

/**
 * Telegram Stars pre-checkout: the main server validates the signed invoice payload, the amount
 * and that the payer owns the account. Anything unexpected → decline (no money moves).
 */
export default async function (preCheckoutQuery) {
  if (!preCheckoutQuery) return;
  rememberTgUser(preCheckoutQuery.from);
  const lang = normalizeLang(preCheckoutQuery.from?.language_code || 'en');

  const answer = (ok, errorMessage) =>
    api.answerPreCheckoutQuery({
      pre_checkout_query_id: preCheckoutQuery.id,
      ok,
      ...(ok ? {} : { error_message: String(errorMessage || 'Payment could not be accepted.').slice(0, 200) }),
    });

  if (await isMaintenance()) {
    await answer(false, t(lang, 'bot_maintenance'));
    return;
  }

  try {
    const res = await apiPost(preCheckoutQuery.from?.id, '/api/bot/stars/precheckout', {
      payload: preCheckoutQuery.invoice_payload || '',
      currency: preCheckoutQuery.currency,
      totalAmount: preCheckoutQuery.total_amount,
      payerTelegramId: preCheckoutQuery.from?.id,
    });
    await answer(Boolean(res?.ok), res?.error);
  } catch (err) {
    console.error('Stars precheckout validation failed', err?.message);
    await answer(false, t(lang, 'api_err_network'));
  }
}
