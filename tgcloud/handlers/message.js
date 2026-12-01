import {
  usdToCents,
  centsToUsdString,
  hasUserSelectedLang,
  getUserLang,
  setUserLang,
  getUserCurrency,
  setUserCurrency,
  setUserState,
  getUserState,
  clearUserState,
} from '../lib/store.js';
import { ActivationSetStatus } from '../lib/activation.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  searchServices,
  searchCountries,
  localCountryName,
  findServiceName,
  findCountryName,
} from '../lib/catalog.js';
import {
  escapeHtml,
  sendHtml,
  buildLanguageKeyboard,
  buildMainMenuKeyboard,
  buildCountrySelectionKeyboard,
  buildServiceSelectionKeyboard,
  buildActivationControlKeyboard,
  getFirstStartLanguageMessage,
  getHelpMessage,
  miniAppButtonRows,
  refreshMiniAppUrl,
} from '../lib/ui.js';
import { t } from '../lib/i18n.js';
import {
  runWalletAction,
  runReferralAction,
  runCountryServicesAction,
  runServiceCountriesAction,
  runPricesAction,
  runBuyNumberAction,
  runCheckStatusAction,
  runSetStatusAction,
  runOrdersListAction,
} from '../lib/actions.js';
import {
  buildTopUpAmountKeyboard,
  buildPaymentMethodsKeyboard,
  processPaymentProof,
  fulfillPendingServiceIfAny,
} from '../lib/payments.js';
import { apiPost, getMe, rememberTgUser, ServerApiError, apiErrorText } from '../lib/server_api.js';
import { isMaintenance } from '../lib/maintenance.js';
import { renderHome, errorScreenText } from '../lib/bot_home.js';
import { runDigitalMenuAction, runDigitalBuyAction, runDigitalOrdersListAction } from '../lib/digital_actions.js';
import {
  runSmmMenuAction,
  runSmmPlatformServicesAction,
  runSmmPromptQuantityAction,
  runSmmCheckoutAction,
  runSmmOrdersListAction,
} from '../lib/smm_actions.js';

/** Persian/Arabic users type ۱۰ / ١٠ (and ٫ ٬ separators); amounts and quantities are parsed as ASCII. */
function asciiDigits(str) {
  return String(str || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

export default async function (message) {
  if (!message) return;
  rememberTgUser(message.from);

  const chatId = message.chat.id;
  const userId = message.from?.id;
  const firstName = message.from?.first_name || '';
  const username = message.from?.username ? `@${message.from.username}` : firstName;

  // Completed Telegram Stars payment: the main server validates the signed payload and credits
  // exactly once per charge id (and buys the number for single-number invoices). Never credit here.
  if (message.successful_payment) {
    await handleStarsPayment(message, chatId, userId);
    return;
  }

  if (await isMaintenance()) {
    const mLang = await getUserLang(null, message.from?.language_code);
    await sendHtml(chatId, t(mLang, 'bot_maintenance'));
    return;
  }

  const rawText = (message.text || message.caption || '').trim();
  if (!rawText) return;

  const isCommand = rawText.startsWith('/');
  const [rawCommand, ...args] = rawText.split(/\s+/);
  const command = isCommand ? rawCommand.split('@')[0].toLowerCase() : '';

  // Always allow `/id` so users can check their Telegram User ID
  if (command === '/id') {
    const idLang = await getUserLang(userId, message.from?.language_code);
    await sendHtml(chatId, t(idLang, 'bot_id_info', { id: userId ?? '—', chat: chatId }));
    return;
  }

  const lang = await getUserLang(userId, message.from?.language_code);
  await refreshMiniAppUrl(userId);

  try {
    await handleText({ message, chatId, userId, firstName, username, rawText, isCommand, command, args, lang });
  } catch (err) {
    if (!(err instanceof ServerApiError)) throw err;
    await sendHtml(chatId, errorScreenText(err, lang));
  }
}

async function handleText({ message, chatId, userId, firstName, username, rawText, isCommand, command, args, lang }) {
  // Handle plain text messages (amount entry, TxID verification, or search)
  if (!isCommand) {
    const uiState = userId ? await getUserState(userId) : null;

    // Step 1 of Top-Up: user entered desired USD amount
    if (uiState && uiState.mode === 'await_topup_amount') {
      const cleaned = asciiDigits(rawText).replace(/[$,\s]/g, '');
      const amountUsd = Number(cleaned);
      const amountCents = usdToCents(amountUsd);
      if (!Number.isFinite(amountUsd) || amountCents < 100 || amountCents > 1000000) {
        await sendHtml(chatId, t(lang, 'bot_topup_invalid_amount'));
        return;
      }
      await clearUserState(userId);
      const me = await getMe(userId);
      await sendHtml(
        chatId,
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

    // Step 3 of Payment: user pasted their TxID or Binance Pay Order ID
    if (uiState && uiState.mode === 'await_txid' && uiState.depositId) {
      const checkMsg = await sendHtml(chatId, t(lang, 'bot_verifying'));

      const res = await processPaymentProof({
        depositId: uiState.depositId,
        userId,
        chatId,
        rawInput: rawText,
        username,
        lang,
      });

      if (res.status === 'approved') {
        const balStr = centsToUsdString(res.wallet.balanceCents);
        const creditStr = centsToUsdString(res.creditedCents);
        await sendHtml(
          chatId,
          [
            t(lang, 'bot_pay_auto_verified'),
            '',
            t(lang, 'bot_order_id_line', { id: res.deposit.id }),
            t(lang, 'bot_credited_line', { amt: escapeHtml(creditStr) }),
            t(lang, 'bot_balance_line', { bal: escapeHtml(balStr) }),
          ].join('\n'),
          res.deposit.targetService
            ? undefined
            : buildMainMenuKeyboard(false, res.wallet.balanceCents, lang)
        );
        if (res.deposit.targetService && res.deposit.targetCountry) {
          await fulfillPendingServiceIfAny({
            deposit: res.deposit,
            chatId,
            userId,
            lang,
          });
        }
        return;
      }

      if (res.status === 'retry') {
        await sendHtml(
          chatId,
          `${t(lang, 'bot_pay_not_verified')}\n\n${escapeHtml(res.reason)}`
        );
        return;
      }

      if (res.status === 'review') {
        await sendHtml(
          chatId,
          [
            t(lang, 'bot_pay_review_title'),
            '',
            t(lang, 'bot_order_id_line', { id: res.deposit.id }),
            `ℹ️ ${escapeHtml(res.reason)}`,
          ].join('\n'),
          buildMainMenuKeyboard(false, null, lang)
        );
        return;
      }

      await clearUserState(userId);
      await sendHtml(chatId, `⚠️ ${escapeHtml(res.reason || t(lang, 'bot_pay_process_failed'))}`);
      return;
    }

    if (uiState && uiState.mode === 'deposit_crypto') {
      const amountMatch = asciiDigits(rawText).match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
      if (!amountMatch) {
        await sendHtml(chatId, t(lang, 'bot_crypto_need_amount'));
        return;
      }

      const amountUsd = Number(amountMatch[1]);
      const amountCents = usdToCents(amountUsd);
      if (amountCents < 100 || amountCents > 1000000) {
        await sendHtml(chatId, t(lang, 'bot_crypto_amount_range'));
        return;
      }

      await clearUserState(userId);
      // Deposits are real orders on the server (address + amount + auto-verification), so the
      // amount goes through the same payment-method picker as a normal top-up.
      const me = await getMe(userId);
      await sendHtml(
        chatId,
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

    if (uiState && uiState.mode === 'digital_email' && uiState.productId) {
      const email = rawText.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        await sendHtml(chatId, t(lang, 'bot_invalid_email'));
        return;
      }
      await runDigitalBuyAction({
        chatId,
        userId,
        productId: uiState.productId,
        paymentMethod: uiState.paymentMethod || 'wallet',
        email,
      });
      return;
    }

    if (uiState && uiState.mode === 'smm_search') {
      await clearUserState(userId);
      await runSmmPlatformServicesAction({
        chatId,
        userId,
        platform: 'all',
        query: rawText,
        page: 0,
        lang,
      });
      return;
    }

    if (uiState && uiState.mode === 'smm_await_link' && uiState.serviceId) {
      const link = rawText.trim();
      if (link.length < 3) {
        await sendHtml(chatId, t(lang, 'bot_invalid_link'));
        return;
      }
      await runSmmPromptQuantityAction({
        chatId,
        userId,
        serviceId: uiState.serviceId,
        link,
        lang,
      });
      return;
    }

    if (uiState && uiState.mode === 'smm_await_qty' && uiState.serviceId && uiState.link) {
      const qty = Math.round(Number(asciiDigits(rawText).replace(/[,\s]/g, '')));
      await runSmmCheckoutAction({
        chatId,
        userId,
        serviceId: uiState.serviceId,
        link: uiState.link,
        quantity: qty,
        lang,
      });
      return;
    }

    if (uiState && uiState.mode === 'search_country_pick') {
      await clearUserState(userId);
      const matchedCountries = searchCountries(rawText, 16);
      if (matchedCountries.length === 0) {
        await sendHtml(
          chatId,
          t(lang, 'bot_no_countries_found', { q: escapeHtml(rawText) }),
          buildCountrySelectionKeyboard(POPULAR_COUNTRIES, 0, 'popular', lang)
        );
        return;
      }
      await sendHtml(
        chatId,
        t(lang, 'bot_countries_matching', { q: escapeHtml(rawText) }),
        buildCountrySelectionKeyboard(matchedCountries, 0, 'search', lang)
      );
      return;
    }

    if (uiState && uiState.mode === 'search_service_in_country' && uiState.countryId) {
      await clearUserState(userId);
      await runCountryServicesAction({
        chatId,
        countryId: uiState.countryId,
        page: 0,
        serviceQuery: rawText,
        lang,
      });
      return;
    }

    if (uiState && uiState.mode === 'search_country' && uiState.serviceCode) {
      await clearUserState(userId);
      await runServiceCountriesAction({
        chatId,
        serviceCode: uiState.serviceCode,
        page: 0,
        countryQuery: rawText,
      });
      return;
    }

    if (uiState && userId) {
      await clearUserState(userId);
    }

    const matches = searchServices(rawText, 16);
    if (matches.length === 0) {
      await sendHtml(
        chatId,
        t(lang, 'bot_no_services_found', { q: escapeHtml(rawText) }),
        buildServiceSelectionKeyboard(POPULAR_SERVICES, 0, 'popular', lang)
      );
      return;
    }

    await sendHtml(
      chatId,
      t(lang, 'bot_service_results', { q: escapeHtml(rawText), n: matches.length }),
      buildServiceSelectionKeyboard(matches, 0, 'search', lang)
    );
    return;
  }

  // Clear any pending UI state when running a command
  if (userId) {
    await clearUserState(userId);
  }



  // ==========================================
  // Core User Commands
  // ==========================================

  if (command === '/start') {
    const startPayload = String(args[0] || '').trim();

    // HesabPay return deep link: /start hesab_<orderId>_<transactionId>
    const hesabMatch = startPayload.match(/^hesab_(\d+)_([A-Za-z0-9_-]+)$/i);
    if (hesabMatch && userId) {
      const transactionId = hesabMatch[2];
      try {
        const res = await apiPost(userId, '/api/wallet/hesab-verify', { orderId: Number(hesabMatch[1]), transactionId });
        const usd = (Number(res.creditedCents || 0) / 100).toFixed(2);
        const bal = (Number(res.balanceCents || 0) / 100).toFixed(2);
        await sendHtml(chatId, t(lang, 'bot_hesab_verified', { usd, bal, tx: escapeHtml(transactionId) }), {
          inline_keyboard: [
            ...miniAppButtonRows(t(lang, 'bot_btn_open_panel'), '/wallet'),
            [{ text: t(lang, 'bot_btn_home'), callback_data: 'menu:main' }],
          ],
        });
      } catch (err) {
        await sendHtml(
          chatId,
          t(lang, 'bot_hesab_error', { err: escapeHtml(apiErrorText(err, lang, t) || t(lang, 'bot_hesab_error_default')) })
        );
      }
      return;
    }

    // Account on the main server (created on first contact) + referral from ref_<code> / ref_<tgId>.
    // The server credits referral points and notifies the referrer itself.
    const started = await apiPost(userId, '/api/bot/start', { startParam: startPayload || null });
    const startLang = started?.user?.lang || lang;

    if (!started?.langChosen) {
      let welcomePts = 0;
      if (started?.isNew && started?.referrer) {
        const me = await getMe(userId).catch(() => null);
        welcomePts = Number(me?.referral?.welcomePoints || 0);
      }
      const bonusLine = welcomePts > 0 ? `\n\n${t(startLang, 'ref_welcome_bonus', { pts: welcomePts.toLocaleString() })}` : '';
      await sendHtml(chatId, getFirstStartLanguageMessage(firstName) + bonusLine, buildLanguageKeyboard(startLang, false));
      return;
    }
    const home = await renderHome(userId, firstName, startLang);
    await sendHtml(chatId, home.text, home.keyboard);
    return;
  }

  if (command === '/smm') {
    await runSmmMenuAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/digital') {
    await runDigitalMenuAction({ chatId, userId });
    return;
  }

  if (command === '/digitalorders') {
    await runDigitalOrdersListAction({ chatId, userId });
    return;
  }

  if (command === '/smmorders') {
    await runSmmOrdersListAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/currency' || command === '/cur') {
    if (args[0]) {
      await setUserCurrency(userId, args[0]);
      const home = await renderHome(userId, firstName, lang);
      await sendHtml(chatId, home.text, home.keyboard);
      return;
    }
    const [current, me] = await Promise.all([getUserCurrency(userId), getMe(userId)]);
    await sendHtml(
      chatId,
      t(lang, 'bot_currency_title', {
        current: t(lang, current === 'AFN' ? 'bot_cur_afn' : 'bot_cur_usd'),
        rate: me.config?.afnPerUsd ?? '—',
      }),
      {
        inline_keyboard: [
          [
            { text: `🇺🇸 USD ($)${current === 'USD' ? ' ✓' : ''}`, callback_data: 'setcur:USD:main' },
            { text: `🇦🇫 AFG (افغانی)${current === 'AFN' ? ' ✓' : ''}`, callback_data: 'setcur:AFN:main' },
          ],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      }
    );
    return;
  }

  if (command === '/referral' || command === '/invite' || command === '/points') {
    await runReferralAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/lang' || command === '/language') {
    if (args[0]) {
      const saved = await setUserLang(userId, args[0]);
      const home = await renderHome(userId, firstName, saved);
      await sendHtml(chatId, home.text, home.keyboard);
      return;
    }
    await sendHtml(chatId, t(lang, 'lang_title'), buildLanguageKeyboard(lang));
    return;
  }

  if (command === '/wallet' || command === '/history') {
    await runWalletAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/topup') {
    if (userId) {
      await setUserState(userId, { mode: 'await_topup_amount' });
    }
    await sendHtml(
      chatId,
      t(lang, 'bot_topup_prompt'),
      buildTopUpAmountKeyboard(lang)
    );
    return;
  }

  // Mandatory /paysupport & /terms commands for Telegram Stars Bot Payments compliance
  if (command === '/paysupport') {
    const me = await getMe(userId).catch(() => null);
    const support = String(me?.config?.supportUsername || '').replace(/^@/, '');
    await sendHtml(
      chatId,
      [t(lang, 'bot_paysupport'), ...(support ? ['', t(lang, 'bot_paysupport_contact', { user: escapeHtml(support) })] : [])].join('\n'),
      buildMainMenuKeyboard(false, null, lang)
    );
    return;
  }

  if (command === '/terms') {
    await sendHtml(
      chatId,
      t(lang, 'bot_terms'),
      buildMainMenuKeyboard(false, null, lang)
    );
    return;
  }

  if (command === '/help') {
    const home = await renderHome(userId, firstName, lang);
    await sendHtml(chatId, getHelpMessage(false, lang), home.keyboard || buildMainMenuKeyboard(false, null, lang));
    return;
  }

  if (command === '/balance') {
    await runWalletAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/orders') {
    await runOrdersListAction(chatId, userId, null, lang);
    return;
  }

  if (command === '/search' || command === '/s') {
    const query = args.join(' ').trim();
    if (!query) {
      await sendHtml(chatId, t(lang, 'bot_search_usage'));
      return;
    }

    const matchedServices = searchServices(query, 12);
    const matchedCountries = searchCountries(query, 8);

    if (matchedServices.length === 0 && matchedCountries.length === 0) {
      await sendHtml(
        chatId,
        t(lang, 'bot_search_none', { q: escapeHtml(query) }),
        buildMainMenuKeyboard(false, null, lang)
      );
      return;
    }

    const lines = [t(lang, 'bot_search_results', { q: escapeHtml(query) })];
    if (matchedCountries.length > 0) {
      lines.push(
        '',
        t(lang, 'bot_search_countries_hdr'),
        ...matchedCountries.map(
          (c) => `• ${c.flag} <b>${escapeHtml(localCountryName(c, lang))}</b> — ID: <code>${escapeHtml(c.id)}</code>`
        )
      );
    }
    if (matchedServices.length > 0) {
      lines.push('', t(lang, 'bot_search_services_hdr'));
    }

    await sendHtml(
      chatId,
      lines.join('\n'),
      matchedServices.length > 0
        ? buildServiceSelectionKeyboard(matchedServices, 0, 'search', lang)
        : buildMainMenuKeyboard(false, null, lang)
    );
    return;
  }

  if (command === '/services') {
    const query = args.join(' ').trim();
    if (query) {
      const matches = searchServices(query, 16);
      await sendHtml(
        chatId,
        t(lang, 'bot_services_matching', { q: escapeHtml(query), n: matches.length }),
        buildServiceSelectionKeyboard(matches, 0, 'search', lang)
      );
      return;
    }
    await sendHtml(
      chatId,
      `${t(lang, 'bot_all_services_title', { n: ALL_SERVICES.length.toLocaleString() })}\n${t(lang, 'bot_all_services_hint')}`,
      buildServiceSelectionKeyboard(ALL_SERVICES, 0, 'all', lang)
    );
    return;
  }

  if (command === '/countries') {
    const query = args.join(' ').trim();
    const matches = query ? searchCountries(query, 25) : ALL_COUNTRIES.slice(0, 25);
    const lines = [
      query
        ? t(lang, 'bot_countries_matching_n', { q: escapeHtml(query), n: matches.length })
        : t(lang, 'bot_countries_supported', { total: ALL_COUNTRIES.length }),
      '',
      ...matches.map(
        (c) => `${c.flag} <b>${escapeHtml(localCountryName(c, lang))}</b> — ID: <code>${escapeHtml(c.id)}</code>`
      ),
      '',
      t(lang, 'bot_countries_hint'),
    ];
    await sendHtml(chatId, lines.join('\n'), buildMainMenuKeyboard(false, null, lang));
    return;
  }

  if (command === '/prices' || command === '/price') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_prices_usage'));
      return;
    }
    await runPricesAction(chatId, args[0], args[1] || null);
    return;
  }

  if (command === '/buy') {
    if (args.length === 0) {
      await sendHtml(
        chatId,
        t(lang, 'step1_country'),
        buildCountrySelectionKeyboard(POPULAR_COUNTRIES, 0, 'popular', lang)
      );
      return;
    }
    if (args.length === 1) {
      if (/^\d+$/.test(args[0])) {
        await runCountryServicesAction({ chatId, countryId: args[0], page: 0, lang });
      } else {
        await runServiceCountriesAction({ chatId, serviceCode: args[0], page: 0 });
      }
      return;
    }
    const [serviceCode, countryId, maxPrice] = args;
    await runBuyNumberAction({ chatId, userId, serviceCode, countryId, maxPrice, lang });
    return;
  }

  if (command === '/status') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/status &lt;activation_id&gt;' }));
      return;
    }
    await runCheckStatusAction(chatId, userId, args[0], null, lang, false);
    return;
  }

  if (command === '/cancel') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/cancel &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.CANCEL, null, lang, false);
    return;
  }

  if (command === '/finish') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/finish &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.COMPLETE, null, lang, false);
    return;
  }

  if (command === '/next') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/next &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.REQUEST_MORE_SMS, null, lang, false);
    return;
  }

  await sendHtml(
    chatId,
    t(lang, 'unrecognized_msg'),
    buildMainMenuKeyboard(false, null, lang)
  );
}

/**
 * successful_payment → main server (credits once per Telegram charge id; for single-number
 * invoices it also buys the number). The server is the only place money moves.
 */
async function handleStarsPayment(message, chatId, userId) {
  const sp = message.successful_payment;
  const lang = await getUserLang(userId, message.from?.language_code);
  let res;
  try {
    res = await apiPost(userId, '/api/bot/stars/paid', {
      chargeId: sp.telegram_payment_charge_id,
      providerChargeId: sp.provider_payment_charge_id,
      payload: sp.invoice_payload,
      currency: sp.currency,
      totalAmount: sp.total_amount,
      payerTelegramId: userId,
    });
  } catch (err) {
    console.error('Stars payment could not be credited by the server', {
      chargeId: sp.telegram_payment_charge_id,
      userId,
      error: err?.message,
    });
    // Server unreachable / 5xx: fail the update so Telegram redelivers it. Crediting is idempotent
    // per charge id on the server, so a retry can never credit twice — but a swallowed error here
    // would leave the customer charged and not credited.
    if (!err?.status || err.status >= 500) throw err;
    try {
      await sendHtml(chatId, t(lang, 'bot_stars_paid_pending', { id: escapeHtml(sp.telegram_payment_charge_id || '') }));
    } catch {
      /* ignore */
    }
    return;
  }
  if (!res || res.duplicate) return; // Telegram redelivered the update: already handled

  try {
    const purchase = res.purchase;
    await sendHtml(
      chatId,
      [
        t(lang, 'bot_stars_paid_title'),
        '',
        t(lang, 'bot_stars_paid_line', { stars: sp.total_amount }),
        t(lang, 'bot_credited_line', { amt: escapeHtml(centsToUsdString(Number(res.creditedCents || 0))) }),
        t(lang, 'bot_balance_line', { bal: escapeHtml(centsToUsdString(Number(res.balanceCents || 0))) }),
      ].join('\n'),
      purchase ? undefined : buildMainMenuKeyboard(false, Number(res.balanceCents || 0), lang)
    );
    if (purchase && purchase.ok) {
      await sendHtml(
        chatId,
        [
          t(lang, 'bot_stars_number_ready'),
          '',
          t(lang, 'phone_label', { phone: escapeHtml(String(purchase.phoneNumber || '').replace(/^\+/, '')) }),
          `${escapeHtml(findServiceName(purchase.serviceCode))} · ${escapeHtml(findCountryName(purchase.countryId, lang))}`,
          t(lang, 'act_id_label', { id: escapeHtml(purchase.activationId) }),
          '',
          t(lang, 'waiting_sms'),
        ].join('\n'),
        buildActivationControlKeyboard(purchase.activationId, purchase.serviceCode, purchase.countryId, lang)
      );
    } else if (purchase) {
      await sendHtml(
        chatId,
        t(lang, 'bot_stars_number_failed', { err: escapeHtml(apiErrorText(purchase, lang, t)) }),
        buildMainMenuKeyboard(false, Number(res.balanceCents || 0), lang)
      );
    }
  } catch (err) {
    console.error('Post-credit Stars reply failed (wallet already credited on the server)', err?.message);
  }
}
