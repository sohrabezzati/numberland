import {
  usdToCents,
  centsToUsdString,
  getUserLang,
  setUserLang,
  setUserCurrency,
  setUserState,
  getUserState,
  clearUserState,
} from '../lib/store.js';
import { apiGet, apiPost, getMe, qs, rememberTgUser, ServerApiError, apiErrorText } from '../lib/server_api.js';
import { isMaintenance } from '../lib/maintenance.js';
import { renderHome, errorScreenText } from '../lib/bot_home.js';
import {
  runSmmMenuAction,
  runSmmPlatformServicesAction,
  runSmmServiceDetailAction,
  runSmmCheckoutAction,
  runPlaceSmmOrderAction,
  runSmmOrdersListAction,
  runCheckSmmOrderAction,
  runSmmManageAction,
} from '../lib/smm_actions.js';
import {
  runDigitalMenuAction,
  runDigitalCategoryAction,
  runDigitalProductDetailAction,
  runDigitalBuyAction,
  runDigitalOrdersListAction,
  runCheckDigitalOrderAction,
} from '../lib/digital_actions.js';
import {
  buildTopUpAmountKeyboard,
  buildPaymentMethodsKeyboard,
  createPaymentOrderAndSend,
  runServiceCheckoutAction,
} from '../lib/payments.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  findServiceName,
  findCountryName,
} from '../lib/catalog.js';
import {
  escapeHtml,
  sendHtml,
  editHtml,
  safeAnswerCallback,
  buildLanguageKeyboard,
  buildMainMenuKeyboard,
  buildCountrySelectionKeyboard,
  buildServiceSelectionKeyboard,
  getHelpMessage,
  refreshMiniAppUrl,
} from '../lib/ui.js';
import { t, getLanguageInfo } from '../lib/i18n.js';
import {
  runWalletAction,
  runReferralAction,
  runStarsMenuAction,
  runSendStarsInvoiceAction,
  runCryptoDepositPromptAction,
  runCountryServicesAction,
  runServiceCountriesAction,
  runBuyNumberAction,
  runCheckStatusAction,
  runSetStatusAction,
  runOrdersListAction,
} from '../lib/actions.js';

export default async function (cb) {
  if (!cb) return;
  rememberTgUser(cb.from);

  if (await isMaintenance()) {
    const mLang = await getUserLang(null, cb.from?.language_code);
    await safeAnswerCallback(cb.id, t(mLang, 'bot_maintenance'), true);
    return;
  }

  const lang = await getUserLang(cb.from?.id, cb.from?.language_code);
  try {
    await handleCallback(cb, lang);
  } catch (err) {
    if (!(err instanceof ServerApiError)) throw err;
    // Restricted account, unreachable server, or a refused request: tell the user, don't retry.
    await safeAnswerCallback(cb.id, apiErrorText(err, lang, t).slice(0, 190), true).catch(() => {});
    if (err.code === 'RESTRICTED' && cb.message?.chat?.id) {
      await sendHtml(cb.message.chat.id, errorScreenText(err, lang)).catch(() => {});
    }
  }
}

async function handleCallback(cb, lang) {

  const userId = cb.from?.id;
  const firstName = cb.from?.first_name || '';
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  const data = cb.data || '';

  // There is no admin in the bot; the server enforces restricted accounts (403 RESTRICTED).
  await refreshMiniAppUrl(userId);

  if (!chatId || !messageId || data === 'noop') {
    await safeAnswerCallback(cb.id);
    return;
  }

  if (data === 'menu:lang') {
    await safeAnswerCallback(cb.id);
    await editHtml(chatId, messageId, t(lang, 'lang_title'), buildLanguageKeyboard(lang));
    return;
  }

  if (data.startsWith('setlang:')) {
    const newCode = data.slice('setlang:'.length);
    const saved = await setUserLang(userId, newCode);
    const info = getLanguageInfo(saved);
    await safeAnswerCallback(cb.id, `${info.flag} ${info.native}`);
    const home = await renderHome(userId, firstName, saved);
    await editHtml(chatId, messageId, home.text, home.keyboard);
    return;
  }

  if (data.startsWith('setcur:')) {
    const [, curCode, target] = data.split(':');
    const saved = await setUserCurrency(userId, curCode);
    if (target === 'smm') {
      await safeAnswerCallback(cb.id, saved === 'AFN' ? '🇦🇫 AFG' : '🇺🇸 USD ($)');
      await runSmmMenuAction(chatId, userId, messageId, lang);
      return;
    }
    const home = await renderHome(userId, firstName, lang);
    const afnRate = home.me?.config?.afnPerUsd;
    await safeAnswerCallback(cb.id, saved === 'AFN' ? `🇦🇫 AFG${afnRate ? ` ($1 = ${afnRate})` : ''}` : '🇺🇸 USD ($)');
    await editHtml(chatId, messageId, home.text, home.keyboard);
    return;
  }

  if (data === 'menu:main') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    const home = await renderHome(userId, firstName, lang);
    await editHtml(chatId, messageId, home.text, home.keyboard);
    return;
  }

  if (data === 'menu:vn') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'bot_vn_title'),
      {
        inline_keyboard: [
          [
            { text: t(lang, 'bot_btn_buy_by_service'), callback_data: 'menu:smart' },
            { text: t(lang, 'btn_by_country'), callback_data: 'menu:countries' },
          ],
          [{ text: t(lang, 'btn_orders'), callback_data: 'menu:orders' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      }
    );
    return;
  }

  if (data === 'menu:all_orders') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'bot_all_orders_title'),
      {
        inline_keyboard: [
          [
            { text: t(lang, 'btn_orders'), callback_data: 'menu:orders' },
            { text: t(lang, 'btn_smm_orders'), callback_data: 'smm:orders' },
          ],
          [
            { text: t(lang, 'bot_btn_digital_orders'), callback_data: 'dig:orders' },
          ],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      }
    );
    return;
  }

  if (data === 'menu:smm') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await runSmmMenuAction(chatId, userId, messageId, lang);
    return;
  }

  if (data === 'dig:menu') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await runDigitalMenuAction({ chatId, userId, messageId });
    return;
  }

  if (data.startsWith('dig:cat:')) {
    const [, , category, pageStr] = data.split(':');
    await safeAnswerCallback(cb.id);
    await runDigitalCategoryAction({ chatId, userId, category, page: Number(pageStr) || 0, messageId });
    return;
  }

  if (data.startsWith('dig:item:')) {
    const [, , productId, category, pageStr] = data.split(':');
    await safeAnswerCallback(cb.id);
    await runDigitalProductDetailAction({ chatId, userId, productId, category: category || 'all', page: Number(pageStr) || 0, messageId });
    return;
  }

  if (data.startsWith('dig:buy:')) {
    const [, , productId, paymentMethod] = data.split(':');
    await safeAnswerCallback(cb.id);
    await runDigitalBuyAction({ chatId, userId, productId, paymentMethod: paymentMethod || 'wallet', messageId });
    return;
  }

  if (data === 'dig:orders') {
    await safeAnswerCallback(cb.id);
    await runDigitalOrdersListAction({ chatId, userId, messageId });
    return;
  }

  if (data.startsWith('dig:chk:')) {
    const providerOrderId = data.slice('dig:chk:'.length);
    await safeAnswerCallback(cb.id);
    await runCheckDigitalOrderAction({ chatId, userId, providerOrderId, messageId });
    return;
  }

  if (data.startsWith('smm:plat:')) {
    const [, , platform, pageStr] = data.split(':');
    await safeAnswerCallback(cb.id);
    await runSmmPlatformServicesAction({
      chatId,
      userId,
      platform,
      page: Number(pageStr) || 0,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data === 'smm:search') {
    if (userId) await setUserState(userId, { mode: 'smm_search' });
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'bot_smm_search_prompt'),
      { inline_keyboard: [[{ text: t(lang, 'bot_btn_back'), callback_data: 'menu:smm' }]] }
    );
    return;
  }

  if (data.startsWith('smm:svc:')) {
    const rawSvc = data.slice('smm:svc:'.length);
    const serviceId = /^\d+$/.test(rawSvc) ? Number(rawSvc) : rawSvc;
    await safeAnswerCallback(cb.id);
    await runSmmServiceDetailAction({ chatId, userId, serviceId, editMessageId: messageId, lang });
    return;
  }

  if (data.startsWith('smm:qty:')) {
    const [, , svcStr, qtyStr] = data.split(':');
    const st = userId ? await getUserState(userId) : null;
    if (!st || !st.link) {
      await safeAnswerCallback(cb.id, t(lang, 'bot_toast_session_expired_svc'), true);
      return;
    }
    await safeAnswerCallback(cb.id);
    await runSmmCheckoutAction({
      chatId,
      userId,
      serviceId: /^\d+$/.test(svcStr) ? Number(svcStr) : svcStr,
      link: st.link,
      quantity: Number(qtyStr),
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data === 'smm:pay:wallet' || data === 'smm:pay:points') {
    const method = data === 'smm:pay:points' ? 'points' : 'wallet';
    const st = userId ? await getUserState(userId) : null;
    if (!st || st.mode !== 'smm_confirm' || !st.serviceId || !st.link || !st.quantity) {
      await safeAnswerCallback(cb.id, t(lang, 'bot_toast_session_expired'), true);
      return;
    }
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_placing_order'));
    await runPlaceSmmOrderAction({
      chatId,
      userId,
      serviceId: st.serviceId,
      link: st.link,
      quantity: st.quantity,
      paymentMethod: method,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data === 'smm:orders') {
    await safeAnswerCallback(cb.id);
    await runSmmOrdersListAction(chatId, userId, messageId, lang);
    return;
  }

  if (data.startsWith('smm:chk:')) {
    const orderId = data.slice('smm:chk:'.length);
    const res = await runCheckSmmOrderAction(chatId, userId, orderId, messageId, lang, false);
    await safeAnswerCallback(cb.id, res ? t(lang, 'bot_toast_status', { status: res.status }) : t(lang, 'bot_toast_error'));
    return;
  }

  if (data.startsWith('smm:refill:') || data.startsWith('smm:cancel:')) {
    const isRefill = data.startsWith('smm:refill:');
    const providerOrderId = data.slice(isRefill ? 'smm:refill:'.length : 'smm:cancel:'.length);
    const res = await runSmmManageAction({
      chatId,
      userId,
      providerOrderId,
      action: isRefill ? 'refill' : 'cancel',
      editMessageId: messageId,
      lang,
    });
    await safeAnswerCallback(cb.id, res.text, !res.ok);
    return;
  }

  if (data === 'menu:referral') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await runReferralAction(chatId, userId, messageId, lang);
    return;
  }

  if (data === 'menu:wallet') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await runWalletAction(chatId, userId, messageId, lang);
    return;
  }

  if (data === 'menu:topup') {
    if (userId) {
      await setUserState(userId, { mode: 'await_topup_amount' });
    }
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'bot_topup_prompt'),
      buildTopUpAmountKeyboard(lang)
    );
    return;
  }

  if (data.startsWith('topamt:')) {
    const amountCents = Number(data.slice('topamt:'.length)) || 0;
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    if (amountCents < 100) return;
    const me = await getMe(userId);
    await editHtml(
      chatId,
      messageId,
      [
        t(lang, 'bot_paymethod_title'),
        '',
        t(lang, 'bot_topup_amount_line', { amt: escapeHtml(centsToUsdString(amountCents)) }),
        '',
        t(lang, 'bot_paymethod_hint'),
      ].join('\n'),
      buildPaymentMethodsKeyboard({
        amountCents,
        starsPerUsd: Number(me.config?.starsPerUsd) || 50,
        methods: me.config?.methods || null,
        lang,
      })
    );
    return;
  }

  if (data.startsWith('paytop:')) {
    const [, method, centsStr] = data.split(':');
    const amountCents = Number(centsStr) || 0;
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_creating_order'));
    if (amountCents < 100) return;

    if (method === 'stars') {
      await runSendStarsInvoiceAction(chatId, userId, amountCents / 100, null, null, lang);
      return;
    }

    await createPaymentOrderAndSend({
      chatId,
      userId,
      amountCents,
      method,
      lang,
    });
    return;
  }

  // Service Checkout: check live price & wallet balance -> pay from wallet OR pay exact service price
  if (data.startsWith('chkout:')) {
    const [, serviceCode, countryId] = data.split(':');
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_checking_price'));
    const [prices, me] = await Promise.all([
      apiGet(userId, `/api/numbers/prices${qs({ serviceCode, countryId })}`),
      getMe(userId),
    ]);
    const live = (prices?.countries || []).find((c) => String(c.id) === String(countryId));

    if (!live || live.retailPrice === null || live.retailPrice === undefined || !(live.phones > 0)) {
      await editHtml(
        chatId,
        messageId,
        t(lang, 'bot_out_of_stock'),
        { inline_keyboard: [[{ text: t(lang, 'bot_btn_back_country'), callback_data: `pickctry:${countryId}` }]] }
      );
      return;
    }

    const retailCents = Math.max(1, usdToCents(Number(live.retailPrice)));
    const starsPerUsd = Number(me.config?.starsPerUsd) || 50;

    await runServiceCheckoutAction({
      chatId,
      userId,
      serviceCode,
      countryId,
      retailCents,
      phones: live.phones,
      starsPerUsd,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  // Direct single-service payment (Stars, Binance Pay, USDT BEP20, USDC BEP20, USDT TON)
  if (data.startsWith('paysvc:')) {
    const [, method, serviceCode, countryId, centsStr] = data.split(':');
    const amountCents = Number(centsStr) || 0;
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_creating_order'));
    if (amountCents <= 0) return;

    if (method === 'stars') {
      await runSendStarsInvoiceAction(chatId, userId, amountCents / 100, serviceCode, countryId, lang);
      return;
    }

    await createPaymentOrderAndSend({
      chatId,
      userId,
      amountCents,
      method,
      targetService: serviceCode,
      targetCountry: countryId,
      lang,
    });
    return;
  }

  if (data.startsWith('canceldep:')) {
    // Unpaid deposit orders expire on the server by themselves; just leave the payment flow.
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_order_cancelled'));
    await sendHtml(
      chatId,
      t(lang, 'bot_pay_order_cancelled'),
      buildMainMenuKeyboard(false, null, lang)
    );
    return;
  }

  if (data === 'topup:stars_menu') {
    await safeAnswerCallback(cb.id);
    await runStarsMenuAction(chatId, messageId, lang);
    return;
  }

  if (data.startsWith('topup:stars:')) {
    const usd = Number(data.slice('topup:stars:'.length));
    await safeAnswerCallback(cb.id, t(lang, 'bot_toast_sending_invoice'));
    await runSendStarsInvoiceAction(chatId, userId, usd, null, null, lang);
    return;
  }

  if (data === 'topup:crypto') {
    if (userId) {
      await setUserState(userId, { mode: 'deposit_crypto' });
    }
    await safeAnswerCallback(cb.id);
    await runCryptoDepositPromptAction(chatId, messageId, lang);
    return;
  }

  if (data === 'menu:help') {
    await safeAnswerCallback(cb.id);
    const home = await renderHome(userId, firstName, lang);
    await editHtml(chatId, messageId, getHelpMessage(false, lang), home.keyboard || buildMainMenuKeyboard(false, null, lang));
    return;
  }

  if (data === 'menu:smart') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'smart_step1'),
      buildServiceSelectionKeyboard(POPULAR_SERVICES, 0, 'popular', lang)
    );
    return;
  }

  if (data === 'menu:countries') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'step1_country'),
      buildCountrySelectionKeyboard(POPULAR_COUNTRIES, 0, 'popular', lang)
    );
    return;
  }

  if (data.startsWith('ctrys:all:')) {
    const page = Number(data.slice('ctrys:all:'.length)) || 0;
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'all_countries_title', { n: ALL_COUNTRIES.length }),
      buildCountrySelectionKeyboard(ALL_COUNTRIES, page, 'all', lang)
    );
    return;
  }

  if (data === 'search:ctry_pick') {
    if (userId) {
      await setUserState(userId, { mode: 'search_country_pick' });
    }
    await safeAnswerCallback(cb.id);
    await editHtml(chatId, messageId, t(lang, 'search_country_prompt'), {
      inline_keyboard: [[{ text: t(lang, 'btn_back_countries'), callback_data: 'menu:countries' }]],
    });
    return;
  }

  if (data.startsWith('pickctry:')) {
    const countryId = data.slice('pickctry:'.length);
    await safeAnswerCallback(cb.id, '...');
    await runCountryServicesAction({
      chatId,
      countryId,
      page: 0,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data.startsWith('svcs_in:')) {
    const [, countryId, pageStr] = data.split(':');
    const page = Number(pageStr) || 0;
    await safeAnswerCallback(cb.id);
    await runCountryServicesAction({
      chatId,
      countryId,
      page,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data.startsWith('search:svc_in:')) {
    const countryId = data.slice('search:svc_in:'.length);
    if (userId) {
      await setUserState(userId, { mode: 'search_service_in_country', countryId });
    }
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'search_service_prompt', { country: escapeHtml(findCountryName(countryId, lang)) }),
      {
        inline_keyboard: [[{ text: t(lang, 'btn_back_countries'), callback_data: `pickctry:${countryId}` }]],
      }
    );
    return;
  }

  if (data === 'menu:services') {
    if (userId) await clearUserState(userId);
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'step1_country'),
      buildCountrySelectionKeyboard(POPULAR_COUNTRIES, 0, 'popular', lang)
    );
    return;
  }

  if (data.startsWith('svcs:all:')) {
    const page = Number(data.slice('svcs:all:'.length)) || 0;
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      t(lang, 'bot_all_services_title', { n: ALL_SERVICES.length.toLocaleString() }),
      buildServiceSelectionKeyboard(ALL_SERVICES, page, 'all', lang)
    );
    return;
  }

  if (data === 'search:svc') {
    if (userId) {
      await setUserState(userId, { mode: 'search_service' });
    }
    await safeAnswerCallback(cb.id);
    await editHtml(chatId, messageId, t(lang, 'search_country_prompt'), {
      inline_keyboard: [[{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }]],
    });
    return;
  }

  if (data.startsWith('search:ctry:')) {
    const serviceCode = data.slice('search:ctry:'.length);
    if (userId) {
      await setUserState(userId, { mode: 'search_country', serviceCode });
    }
    await safeAnswerCallback(cb.id);
    await editHtml(
      chatId,
      messageId,
      `🔎 ${escapeHtml(findServiceName(serviceCode))}`,
      {
        inline_keyboard: [[{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }]],
      }
    );
    return;
  }

  if (data === 'menu:orders') {
    await safeAnswerCallback(cb.id);
    await runOrdersListAction(chatId, userId, messageId, lang);
    return;
  }

  if (data.startsWith('svc:')) {
    const serviceCode = data.slice(4);
    await safeAnswerCallback(cb.id);
    await runServiceCountriesAction({
      chatId,
      serviceCode,
      page: 0,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data.startsWith('ctry:')) {
    const [, serviceCode, pageStr] = data.split(':');
    const page = Number(pageStr) || 0;
    await safeAnswerCallback(cb.id);
    await runServiceCountriesAction({
      chatId,
      serviceCode,
      page,
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data.startsWith('buy:') || data.startsWith('buyp:')) {
    const isPoints = data.startsWith('buyp:');
    const [, serviceCode, countryId] = data.split(':');
    await safeAnswerCallback(cb.id);
    await runBuyNumberAction({
      chatId,
      userId,
      serviceCode,
      countryId,
      paymentMethod: isPoints ? 'points' : 'wallet',
      editMessageId: messageId,
      lang,
    });
    return;
  }

  if (data.startsWith('chk:')) {
    const activationId = data.slice(4);
    const res = await runCheckStatusAction(chatId, userId, activationId, messageId, lang, false);
    const toast = !res
      ? t(lang, 'bot_toast_error')
      : res.state === 'OK'
        ? `✅ ${res.code}`
        : res.state === 'WAIT_CODE'
          ? '⏳ ...'
          : res.raw;
    await safeAnswerCallback(cb.id, toast);
    return;
  }

  if (data.startsWith('set:')) {
    const [, activationId, statusStr] = data.split(':');
    const statusNum = Number(statusStr);
    const res = await runSetStatusAction(chatId, userId, activationId, statusNum, messageId, lang, false);
    if (res && res.ok) {
      await safeAnswerCallback(cb.id, '✅');
    } else {
      await safeAnswerCallback(cb.id, res?.error || res?.raw || t(lang, 'bot_toast_error'), true);
    }
    return;
  }

  await safeAnswerCallback(cb.id);
}
