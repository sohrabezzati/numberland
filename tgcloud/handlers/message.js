import { api, BotApiError } from 'sdk';
import {
  usdToCents,
  centsToUsdString,
  checkAccess,
  getApiConfig,
  getOwnerId,
  setSetting,
  setOwner,
  getStarsPerUsd,
  hasUserSelectedLang,
  getUserLang,
  setUserLang,
  getUserCurrency,
  setUserCurrency,
  getAfnPerUsd,
  getWallet,
  creditWallet,
  processReferralJoin,
  createDepositRequest,
  setUserState,
  getUserState,
  clearUserState,
  claimPaymentReceipt,
  markPaymentReceiptCredited,
  paymentReceiptKey,
  countOpenDeposits,
  MAX_OPEN_DEPOSITS_PER_USER,
} from '../lib/store.js';
import { ActivationSetStatus, createProviderClient } from '../lib/provider.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  searchServices,
  searchCountries,
  localCountryName,
} from '../lib/catalog.js';
import {
  escapeHtml,
  sendHtml,
  buildLanguageKeyboard,
  buildMainMenuKeyboard,
  buildCountrySelectionKeyboard,
  buildServiceSelectionKeyboard,
  buildDepositApprovalKeyboard,
  getFirstStartLanguageMessage,
  getSetupNeededMessage,
  getWelcomeMessage,
  getHelpMessage,
} from '../lib/ui.js';
import { t } from '../lib/i18n.js';
import {
  runWalletAction,
  runReferralAction,
  runBalanceAction,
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
import { handleAdminCommand, NOT_HANDLED as ADMIN_NOT_HANDLED } from '../lib/bot/admin_commands.js';
import { verifyHesabDeposit } from '../lib/hesabpay_verify.js';
import { MINI_APP_URL } from '../lib/ui.js';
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

  const chatId = message.chat.id;
  const userId = message.from?.id;
  const firstName = message.from?.first_name || '';
  const username = message.from?.username ? `@${message.from.username}` : firstName;

  // 1. Handle completed Telegram Stars (XTR) payment (wallet top-up OR direct service purchase)
  if (message.successful_payment) {
    const sp = message.successful_payment;
    const payload = sp.invoice_payload || '';
    const userLang = await getUserLang(userId, message.from?.language_code);

    if (payload.startsWith('topup:') || payload.startsWith('svc:')) {
      const parts = payload.split(':');
      const targetUserId = Number(parts[1]) || userId;
      const amountCents = Number(parts[2]) || 0;
      const targetService = payload.startsWith('svc:') ? parts[3] : null;
      const targetCountry = payload.startsWith('svc:') ? parts[4] : null;
      const chargeId = String(sp.telegram_payment_charge_id || '').trim();

      if (sp.currency !== 'XTR' || !chargeId) {
        console.error('Ignoring successful_payment with unexpected currency/charge id', {
          currency: sp.currency,
          chargeId,
          userId,
        });
        return;
      }

      if (targetUserId && amountCents > 0) {
        // Idempotency: Telegram may redeliver this update; credit each charge id at most once.
        const claimed = await claimPaymentReceipt({
          provider: 'stars',
          externalId: chargeId,
          userId: targetUserId,
          amountCents,
        });
        if (!claimed) {
          console.warn('Duplicate Stars successful_payment ignored', { chargeId, userId: targetUserId });
          return;
        }

        const updatedWallet = await creditWallet({
          userId: targetUserId,
          amountCents,
          type: 'deposit',
          referenceId: paymentReceiptKey('stars', chargeId),
          note: `Telegram Stars (${sp.total_amount} ⭐)`,
        });
        await markPaymentReceiptCredited('stars', chargeId);

        // From here on the money is credited; nothing below may throw (a throw would make
        // Telegram redeliver the update).
        try {
          await sendHtml(
            chatId,
            [
              t(userLang, 'bot_stars_paid_title'),
              '',
              t(userLang, 'bot_stars_paid_line', { stars: sp.total_amount }),
              t(userLang, 'bot_credited_line', { amt: escapeHtml(centsToUsdString(amountCents)) }),
              t(userLang, 'bot_balance_line', { bal: escapeHtml(centsToUsdString(updatedWallet.balanceCents)) }),
            ].join('\n'),
            targetService ? undefined : buildMainMenuKeyboard(false, updatedWallet.balanceCents, userLang)
          );

          if (targetService && targetCountry) {
            await runBuyNumberAction({
              chatId,
              userId: targetUserId,
              serviceCode: targetService,
              countryId: targetCountry,
              lang: userLang,
            });
          }
        } catch (err) {
          console.error('Post-credit Stars handling failed (wallet already credited)', {
            chargeId,
            userId: targetUserId,
            error: err && err.message,
          });
        }
      }
    }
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

  const access = await checkAccess(userId);
  const lang = await getUserLang(userId, message.from?.language_code);

  // First-time setup flow: `/setkey <API_KEY>` claims ownership if no owner is set yet
  if (command === '/setkey') {
    if (access.hasOwner && !access.isOwner) {
      await sendHtml(chatId, t(lang, 'admin_denied'));
      return;
    }

    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, t(lang, 'admin_usage', { usage: '<code>/setkey YOUR_API_KEY</code>' }));
      return;
    }

    try {
      await api.deleteMessage({ chat_id: chatId, message_id: message.message_id });
    } catch (e) {
      if (!(e instanceof BotApiError && e.code === 400)) {
        console.warn('Could not delete /setkey message:', e.message);
      }
    }

    const { baseUrl } = await getApiConfig();
    const client = createProviderClient(newKey, baseUrl);
    let balanceCheck;
    try {
      balanceCheck = await client.getBalance();
    } catch (err) {
      await sendHtml(chatId, t(lang, 'admin_setkey_unreachable', { err: escapeHtml(err.message) }));
      return;
    }

    if (!balanceCheck.ok) {
      await sendHtml(
        chatId,
        t(lang, 'admin_setkey_rejected', { err: escapeHtml(balanceCheck.error || balanceCheck.raw) })
      );
      return;
    }

    if (!access.hasOwner && userId) {
      await setOwner(userId, username);
    }
    await setSetting('provider_api_key', newKey);
    const wallet = await getWallet(userId);

    await sendHtml(
      chatId,
      [
        t(lang, 'admin_setkey_saved', { bal: escapeHtml(balanceCheck.balance) }),
        ...(access.hasOwner ? [] : [t(lang, 'admin_owner_set', { id: userId, name: escapeHtml(username) })]),
        '',
        t(lang, 'admin_key_deleted_note'),
      ].join('\n'),
      buildMainMenuKeyboard(true, wallet.balanceCents, lang)
    );
    return;
  }

  // If no owner exists yet, guide user to run /setkey
  if (!access.hasOwner) {
    await sendHtml(chatId, getSetupNeededMessage(firstName));
    return;
  }

  // Enforce blocklist
  if (!access.authorized) {
    await sendHtml(chatId, t(lang, 'restricted_msg'));
    return;
  }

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
      const starsPerUsd = await getStarsPerUsd();
      await sendHtml(
        chatId,
        [
          t(lang, 'bot_paymethod_title'),
          '',
          t(lang, 'bot_topup_amount_line', { amt: escapeHtml(centsToUsdString(amountCents)) }),
          '',
          t(lang, 'bot_paymethod_hint'),
        ].join('\n'),
        buildPaymentMethodsKeyboard({ amountCents, starsPerUsd, lang })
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
            : buildMainMenuKeyboard(access.isOwner, res.wallet.balanceCents, lang)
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
          buildMainMenuKeyboard(access.isOwner, null, lang)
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
      if ((await countOpenDeposits(userId)) >= MAX_OPEN_DEPOSITS_PER_USER) {
        await sendHtml(chatId, t(lang, 'bot_too_many_deposits'));
        return;
      }
      const dep = await createDepositRequest({
        userId,
        chatId,
        amountCents,
        method: 'crypto',
        proofText: rawText,
      });

      const ownerId = await getOwnerId();
      if (ownerId && dep) {
        try {
          const ownerLang = await getUserLang(ownerId);
          await sendHtml(
            ownerId,
            [
              t(ownerLang, 'admin_new_crypto_deposit'),
              '',
              t(ownerLang, 'bot_request_id_line', { id: dep.id }),
              t(ownerLang, 'admin_dep_user_line', { name: escapeHtml(username), id: userId }),
              t(ownerLang, 'bot_amount_line', { amt: escapeHtml(centsToUsdString(amountCents)) }),
              t(ownerLang, 'admin_dep_proof_line', { proof: escapeHtml(rawText) }),
            ].join('\n'),
            buildDepositApprovalKeyboard(dep.id)
          );
        } catch (err) {
          console.warn('Could not notify owner of deposit:', err.message);
        }
      }

      await sendHtml(
        chatId,
        [
          t(lang, 'bot_deposit_submitted_title'),
          '',
          t(lang, 'bot_request_id_line', { id: dep ? dep.id : t(lang, 'bot_pending') }),
          t(lang, 'bot_amount_line', { amt: escapeHtml(centsToUsdString(amountCents)) }),
          '',
          t(lang, 'bot_deposit_submitted_note'),
        ].join('\n'),
        buildMainMenuKeyboard(access.isOwner, null, lang)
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

  // Owner-only administration commands live in lib/bot/admin_commands.js.
  if (
    (await handleAdminCommand({ message, chatId, userId, rawText, args, command, access, lang })) !== ADMIN_NOT_HANDLED
  ) {
    return;
  }


  // ==========================================
  // Core User Commands
  // ==========================================

  if (command === '/start') {
    const startPayload = String(args[0] || '').trim();

    // Auto-verify HesabPay return deep link: /start hesab_<orderId>_<transactionId>
    const hesabMatch = startPayload.match(/^hesab_(\d+)_([A-Za-z0-9_-]+)$/i);
    if (hesabMatch && userId) {
      const orderId = Number(hesabMatch[1]);
      const transactionId = hesabMatch[2];
      try {
        const res = await verifyHesabDeposit({ userId, orderId, transactionId, username });
        const usd = (Number(res.creditedCents || 0) / 100).toFixed(2);
        const bal = (Number(res.balanceCents || 0) / 100).toFixed(2);
        await sendHtml(
          chatId,
          t(lang, 'bot_hesab_verified', { usd, bal, tx: escapeHtml(transactionId) }),
          {
            inline_keyboard: [
              [{ text: t(lang, 'bot_btn_open_panel'), web_app: { url: MINI_APP_URL } }],
              [{ text: t(lang, 'bot_btn_home'), callback_data: 'menu:main' }],
            ],
          }
        );
      } catch (err) {
        await sendHtml(
          chatId,
          t(lang, 'bot_hesab_error', { err: escapeHtml(err.message || t(lang, 'bot_hesab_error_default')) })
        );
      }
      return;
    }

    // Check for referral deep link payload: /start ref_<referrerUserId>
    let refResult = null;
    const refMatch = startPayload.match(/^ref_(\d+)$/i);
    if (refMatch && userId) {
      const referrerId = Number(refMatch[1]);
      refResult = await processReferralJoin({
        referredUserId: userId,
        referrerUserId: referrerId,
      });
      if (refResult.awarded && refResult.pointsAwarded > 0) {
        try {
          const refLang = await getUserLang(referrerId);
          await sendHtml(
            referrerId,
            t(refLang, 'ref_notify_referrer', {
              pts: refResult.pointsAwarded.toLocaleString(),
              bal: Number(refResult.referrerBalance || 0).toLocaleString(),
            })
          );
        } catch {
          // Ignore if referrer blocked the bot
        }
      }
    }

    const hasLang = await hasUserSelectedLang(userId);
    if (!hasLang) {
      const bonusLine =
        refResult?.awarded && refResult.welcomeBonusPoints > 0
          ? `\n\n${t(lang, 'ref_welcome_bonus', { pts: refResult.welcomeBonusPoints.toLocaleString() })}`
          : '';
      await sendHtml(
        chatId,
        getFirstStartLanguageMessage(firstName) + bonusLine,
        buildLanguageKeyboard(lang, false)
      );
      return;
    }
    const { apiKey } = await getApiConfig();
    const [wallet, currency, afnRate] = await Promise.all([
      getWallet(userId),
      getUserCurrency(userId),
      getAfnPerUsd(),
    ]);
    await sendHtml(
      chatId,
      getWelcomeMessage(firstName, Boolean(apiKey), wallet.balanceCents, lang, wallet.pointsBalance, currency, afnRate),
      buildMainMenuKeyboard(access.isOwner, wallet.balanceCents, lang, currency, afnRate)
    );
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
    const afnRate = await getAfnPerUsd();
    if (args[0]) {
      const saved = await setUserCurrency(userId, args[0]);
      const wallet = await getWallet(userId);
      const { apiKey } = await getApiConfig();
      await sendHtml(
        chatId,
        getWelcomeMessage(firstName, Boolean(apiKey), wallet.balanceCents, lang, wallet.pointsBalance, saved, afnRate),
        buildMainMenuKeyboard(access.isOwner, wallet.balanceCents, lang, saved, afnRate)
      );
      return;
    }
    const current = await getUserCurrency(userId);
    await sendHtml(
      chatId,
      t(lang, 'bot_currency_title', {
        current: t(lang, current === 'AFN' ? 'bot_cur_afn' : 'bot_cur_usd'),
        rate: afnRate,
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
      const wallet = await getWallet(userId);
      const { apiKey } = await getApiConfig();
      await sendHtml(
        chatId,
        getWelcomeMessage(firstName, Boolean(apiKey), wallet.balanceCents, saved, wallet.pointsBalance),
        buildMainMenuKeyboard(access.isOwner, wallet.balanceCents, saved)
      );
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
    const ownerId = await getOwnerId();
    await sendHtml(
      chatId,
      [
        t(lang, 'bot_paysupport'),
        ...(ownerId ? ['', t(lang, 'bot_paysupport_admin', { id: ownerId })] : []),
      ].join('\n'),
      buildMainMenuKeyboard(access.isOwner, null, lang)
    );
    return;
  }

  if (command === '/terms') {
    await sendHtml(
      chatId,
      t(lang, 'bot_terms'),
      buildMainMenuKeyboard(access.isOwner, null, lang)
    );
    return;
  }

  if (command === '/help') {
    const wallet = await getWallet(userId);
    await sendHtml(
      chatId,
      getHelpMessage(access.isOwner, lang),
      buildMainMenuKeyboard(access.isOwner, wallet.balanceCents, lang)
    );
    return;
  }

  if (command === '/balance') {
    if (!access.isOwner) {
      await runWalletAction(chatId, userId, null, lang);
      return;
    }
    const wallet = await getWallet(userId);
    await runBalanceAction(chatId, null, lang, wallet.balanceCents);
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
        buildMainMenuKeyboard(access.isOwner, null, lang)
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
        : buildMainMenuKeyboard(access.isOwner, null, lang)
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
    await sendHtml(chatId, lines.join('\n'), buildMainMenuKeyboard(access.isOwner, null, lang));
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
    await runCheckStatusAction(chatId, userId, args[0], null, lang, access.isOwner);
    return;
  }

  if (command === '/cancel') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/cancel &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.CANCEL, null, lang, access.isOwner);
    return;
  }

  if (command === '/finish') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/finish &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.COMPLETE, null, lang, access.isOwner);
    return;
  }

  if (command === '/next') {
    if (!args[0]) {
      await sendHtml(chatId, t(lang, 'bot_usage', { usage: '/next &lt;activation_id&gt;' }));
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.REQUEST_MORE_SMS, null, lang, access.isOwner);
    return;
  }

  await sendHtml(
    chatId,
    t(lang, 'unrecognized_msg'),
    buildMainMenuKeyboard(access.isOwner, null, lang)
  );
}
