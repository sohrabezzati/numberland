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
              userLang === 'fa'
                ? '✅ <b>پرداخت با استارز با موفقیت انجام شد!</b>'
                : '✅ <b>Telegram Stars Payment Confirmed!</b>',
              '',
              `⭐ <b>Paid:</b> <code>${sp.total_amount} Stars</code>`,
              `💳 <b>Credited:</b> <code>+${escapeHtml(centsToUsdString(amountCents))}</code>`,
              `💰 <b>Wallet Balance:</b> <code>${escapeHtml(centsToUsdString(updatedWallet.balanceCents))}</code>`,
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
    await sendHtml(
      chatId,
      `🆔 <b>Your Telegram User ID:</b> <code>${userId ?? 'unknown'}</code>\n💬 <b>Chat ID:</b> <code>${chatId}</code>`
    );
    return;
  }

  const access = await checkAccess(userId);
  const lang = await getUserLang(userId, message.from?.language_code);

  // First-time setup flow: `/setkey <API_KEY>` claims ownership if no owner is set yet
  if (command === '/setkey') {
    if (access.hasOwner && !access.isOwner) {
      await sendHtml(chatId, '⛔ Only the platform owner can update the gateway API key.');
      return;
    }

    const newKey = args[0]?.trim();
    if (!newKey) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/setkey YOUR_API_KEY</code>');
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
      await sendHtml(
        chatId,
        `⚠️ <b>Could not reach gateway to verify key</b>\n<code>${escapeHtml(err.message)}</code>`
      );
      return;
    }

    if (!balanceCheck.ok) {
      await sendHtml(
        chatId,
        `❌ <b>API Key Rejected</b>\n<code>${escapeHtml(balanceCheck.error || balanceCheck.raw)}</code>\n\nPlease double-check your API key and try again.`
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
        '✅ <b>Gateway API Key Verified & Saved!</b>',
        `💰 <b>Main Gateway Balance:</b> <code>$${escapeHtml(balanceCheck.balance)}</code>`,
        ...(access.hasOwner
          ? []
          : [`👑 <b>Platform Owner Set:</b> <code>${userId}</code> (${escapeHtml(username)})`]),
        '',
        '<i>Your secret key message was deleted from chat history for security.</i>',
      ].join('\n'),
      buildMainMenuKeyboard(true, wallet.balanceCents)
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
      const cleaned = rawText.replace(/[$,\s]/g, '');
      const amountUsd = Number(cleaned);
      const amountCents = usdToCents(amountUsd);
      if (!Number.isFinite(amountUsd) || amountCents < 100 || amountCents > 1000000) {
        await sendHtml(
          chatId,
          lang === 'fa'
            ? '⚠️ لطفاً یک مبلغ معتبر بین <code>$1.00</code> تا <code>$10,000.00</code> وارد کنید (مثلاً <code>10</code> یا <code>15.50</code>).'
            : '⚠️ Please enter a valid amount between <code>$1.00</code> and <code>$10,000.00</code> (e.g. <code>10</code> or <code>15.50</code>).'
        );
        return;
      }
      await clearUserState(userId);
      const starsPerUsd = await getStarsPerUsd();
      await sendHtml(
        chatId,
        [
          lang === 'fa' ? '➕ <b>انتخاب روش پرداخت</b>' : '➕ <b>Choose Payment Method</b>',
          '',
          `💰 <b>${lang === 'fa' ? 'مبلغ شارژ' : 'Top-Up Amount'}:</b> <code>${escapeHtml(centsToUsdString(amountCents))}</code>`,
          '',
          lang === 'fa'
            ? 'روش پرداخت مورد نظر خود را برای دریافت جزئیات و آدرس انتخاب کنید:'
            : 'Select your preferred payment method to generate your payment order:',
        ].join('\n'),
        buildPaymentMethodsKeyboard({ amountCents, starsPerUsd, lang })
      );
      return;
    }

    // Step 3 of Payment: user pasted their TxID or Binance Pay Order ID
    if (uiState && uiState.mode === 'await_txid' && uiState.depositId) {
      const checkMsg = await sendHtml(
        chatId,
        lang === 'fa'
          ? '⏳ <b>در حال بررسی خودکار تراکنش شما…</b>'
          : '⏳ <b>Verifying your payment automatically…</b>'
      );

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
            lang === 'fa'
              ? '✅ <b>پرداخت به صورت خودکار تایید شد!</b>'
              : '✅ <b>Payment Verified Automatically!</b>',
            '',
            `📄 <b>Order ID:</b> <code>#${res.deposit.id}</code>`,
            `💳 <b>Credited:</b> <code>+${escapeHtml(creditStr)}</code>`,
            `💰 <b>Wallet Balance:</b> <code>${escapeHtml(balStr)}</code>`,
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
          `⚠️ <b>${lang === 'fa' ? 'تایید نشد — دوباره تلاش کنید' : 'Not Verified Yet'}</b>\n\n${escapeHtml(res.reason)}`
        );
        return;
      }

      if (res.status === 'review') {
        await sendHtml(
          chatId,
          [
            lang === 'fa'
              ? '🟡 <b>تراکنش ثبت شد و به پشتیبانی ارسال گردید</b>'
              : '🟡 <b>Payment Submitted for Support Review</b>',
            '',
            `📄 <b>Order ID:</b> <code>#${res.deposit.id}</code>`,
            `ℹ️ ${escapeHtml(res.reason)}`,
          ].join('\n'),
          buildMainMenuKeyboard(access.isOwner, null, lang)
        );
        return;
      }

      await clearUserState(userId);
      await sendHtml(chatId, `⚠️ ${escapeHtml(res.reason || 'Could not process payment.')}`);
      return;
    }

    if (uiState && uiState.mode === 'deposit_crypto') {
      const amountMatch = rawText.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
      if (!amountMatch) {
        await sendHtml(
          chatId,
          '⚠️ Please include the <b>USD amount</b> and your <b>TX Hash / Binance Order ID</b>.\nExample: <code>10 TXID: 0xabc123...</code>'
        );
        return;
      }

      const amountUsd = Number(amountMatch[1]);
      const amountCents = usdToCents(amountUsd);
      if (amountCents < 100 || amountCents > 1000000) {
        await sendHtml(chatId, '⚠️ Deposit amount must be between <code>$1.00</code> and <code>$10,000.00</code>.');
        return;
      }

      await clearUserState(userId);
      if ((await countOpenDeposits(userId)) >= MAX_OPEN_DEPOSITS_PER_USER) {
        await sendHtml(
          chatId,
          lang === 'fa'
            ? '⚠️ تعداد درخواست‌های واریز باز شما زیاد است. لطفاً منتظر بررسی بمانید.'
            : '⚠️ You have too many open deposit requests. Please wait for them to be reviewed.'
        );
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
          await sendHtml(
            ownerId,
            [
              '🟡 <b>New Binance / Crypto Deposit Request</b>',
              '',
              `🆔 <b>Request ID:</b> <code>#${dep.id}</code>`,
              `👤 <b>User:</b> ${escapeHtml(username)} (<code>${userId}</code>)`,
              `💵 <b>Amount:</b> <code>${escapeHtml(centsToUsdString(amountCents))}</code>`,
              `🧾 <b>Proof / TXID:</b> <code>${escapeHtml(rawText)}</code>`,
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
          '✅ <b>Deposit Request Submitted!</b>',
          '',
          `🆔 <b>Request ID:</b> <code>#${dep ? dep.id : 'pending'}</code>`,
          `💵 <b>Amount:</b> <code>${escapeHtml(centsToUsdString(amountCents))}</code>`,
          '',
          '<i>An administrator has been notified. Your wallet will be credited automatically once verified.</i>',
        ].join('\n'),
        buildMainMenuKeyboard(access.isOwner)
      );
      return;
    }

    if (uiState && uiState.mode === 'digital_email' && uiState.productId) {
      const email = rawText.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        await sendHtml(
          chatId,
          lang === 'fa'
            ? '⚠️ لطفاً یک آدرس ایمیل معتبر ارسال کنید (مثلاً name@gmail.com).'
            : '⚠️ Please enter a valid email address (e.g. name@gmail.com).'
        );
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
        await sendHtml(
          chatId,
          lang === 'fa'
            ? '⚠️ لطفاً لینک یا نام کاربری معتبر ارسال کنید.'
            : '⚠️ Please enter a valid target link or username.'
        );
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
      const qty = Math.round(Number(rawText.replace(/[,\s]/g, '')));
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
          `🔎 <b>No countries found for:</b> <code>${escapeHtml(rawText)}</code>`,
          buildCountrySelectionKeyboard(POPULAR_COUNTRIES, 0, 'popular')
        );
        return;
      }
      await sendHtml(
        chatId,
        `🌍 <b>Countries matching</b> <code>${escapeHtml(rawText)}</code>\nTap a country to see live services & prices:`,
        buildCountrySelectionKeyboard(matchedCountries, 0, 'search')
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
        `🔎 <b>No services found for:</b> <code>${escapeHtml(rawText)}</code>\n\nTry another keyword (e.g. <code>telegram</code>, <code>whatsapp</code>, <code>openai</code>) or browse all services below.`,
        buildServiceSelectionKeyboard(POPULAR_SERVICES, 0, 'popular')
      );
      return;
    }

    await sendHtml(
      chatId,
      `🔎 <b>Service Search Results for</b> <code>${escapeHtml(rawText)}</code>\nFound <b>${matches.length}</b> matching service(s). Tap one to view live country availability & prices:`,
      buildServiceSelectionKeyboard(matches, 0, 'search')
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
          lang === 'fa'
            ? `✅ <b>واریز حساب‌پی تایید شد!</b>\n\n💰 مبلغ اضافه‌شده: <b>$${usd}</b>\n👛 موجودی جدید کیف پول: <b>$${bal}</b>\n🧾 شناسه تراکنش: <code>${escapeHtml(transactionId)}</code>`
            : `✅ <b>HesabPay Deposit Verified!</b>\n\n💰 Credited: <b>$${usd}</b>\n👛 New Balance: <b>$${bal}</b>\n🧾 TxID: <code>${escapeHtml(transactionId)}</code>`,
          {
            inline_keyboard: [
              [{ text: lang === 'fa' ? '🚀 باز کردن پنل یک‌تپ' : '🚀 Open YekTap Panel', web_app: { url: MINI_APP_URL } }],
              [{ text: lang === 'fa' ? '🏠 منوی اصلی' : '🏠 Main Menu', callback_data: 'menu:main' }],
            ],
          }
        );
      } catch (err) {
        await sendHtml(
          chatId,
          lang === 'fa'
            ? `⚠️ <b>خطا در تایید واریز حساب‌پی:</b>\n${escapeHtml(err.message || 'تایید انجام نشد')}`
            : `⚠️ <b>HesabPay Verification Error:</b>\n${escapeHtml(err.message || 'Verification failed')}`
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
      lang === 'fa'
        ? `<b>💱 انتخاب ارز نمایش قیمت‌ها</b>\nارز فعلی: <b>${current === 'AFN' ? 'افغانی (AFG)' : 'دلار (USD)'}</b>\nنرخ تبدیل: <code>$1.00 = ${afnRate} افغانی</code>`
        : `<b>💱 Select Display Currency</b>\nCurrent: <b>${current === 'AFN' ? 'AFG (Afghani)' : 'USD ($)'}</b>\nRate: <code>$1.00 = ${afnRate} AFG</code>`,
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
      lang === 'fa'
        ? '➕ <b>شارژ کیف پول</b>\n\nمبلغ دلاری (USD) که می‌خواهید به حساب خود اضافه کنید را انتخاب کنید یا به صورت عددی تایپ نمایید (مثلاً <code>10</code> یا <code>25.50</code>):'
        : '➕ <b>Top Up Your Wallet</b>\n\nChoose an amount below or type any custom USD amount you want to add (e.g. <code>10</code> or <code>25.50</code>):',
      buildTopUpAmountKeyboard(lang)
    );
    return;
  }

  // Mandatory /paysupport & /terms commands for Telegram Stars Bot Payments compliance
  if (command === '/paysupport') {
    const ownerId = await getOwnerId();
    await sendHtml(
      chatId,
      lang === 'fa'
        ? [
            '🛟 <b>پشتیبانی پرداخت‌های یک‌تپ (YekTap)</b>',
            '',
            '• پرداخت‌های <b>استارز تلگرام (Telegram Stars)</b> به صورت آنی به کیف پول شما اضافه می‌شوند.',
            '• اگر پس از فعال‌سازی شماره مجازی، کد پیامک دریافت نشد، می‌توانید سفارش را لغو کنید تا مبلغ به صورت خودکار به کیف پول شما بازگردد.',
            '• برای پیگیری مشکلات پرداخت یا درخواست بازگشت وجه استارز، شناسه کاربری (<code>/id</code>) و شماره تراکنش خود را برای مدیر ارسال کنید.',
            ...(ownerId ? [`👤 <b>شناسه پشتیبانی:</b> <code>${ownerId}</code>`] : []),
          ].join('\n')
        : [
            '🛟 <b>YekTap Payment Support</b>',
            '',
            '• <b>Telegram Stars (XTR)</b> payments are credited to your YekTap wallet instantly.',
            '• If a virtual number does not receive an SMS code, cancelling the activation automatically refunds your wallet balance.',
            '• For any payment issue or Star refund request, please contact the platform administrator with your User ID (<code>/id</code>) and payment charge ID.',
            ...(ownerId ? [`👤 <b>Support Admin ID:</b> <code>${ownerId}</code>`] : []),
          ].join('\n'),
      buildMainMenuKeyboard(access.isOwner, null, lang)
    );
    return;
  }

  if (command === '/terms') {
    await sendHtml(
      chatId,
      lang === 'fa'
        ? [
            '📜 <b>قوانین و شرایط استفاده از یک‌تپ (YekTap)</b>',
            '',
            '۱. شماره‌های مجازی صرفاً برای دریافت کد تایید یک‌بارمصرف (SMS/OTP) و استفاده‌های قانونی ارائه می‌شوند.',
            '۲. پرداخت‌های درون‌برنامه‌ای از طریق <b>Telegram Stars (XTR)</b> مطابق قوانین پرداخت ربات‌های تلگرام پردازش می‌شوند.',
            '۳. در صورت عدم دریافت پیامک روی شماره فعال‌شده، با زدن دکمه لغو، وجه به کیف پول شما بازگردانده می‌شود.',
            '۴. برای راهنمایی یا پیگیری پرداخت‌ها از دستور /paysupport استفاده کنید.',
          ].join('\n')
        : [
            '📜 <b>YekTap Terms of Service</b>',
            '',
            '1. Virtual numbers are provided solely for lawful one-time SMS/OTP verification.',
            '2. Digital purchases inside Telegram are processed via <b>Telegram Stars (XTR)</b> in compliance with Telegram Bot Payments Terms.',
            '3. Unused activations that receive no SMS are automatically refunded to your YekTap wallet upon cancellation.',
            '4. For payment assistance or refund inquiries, use /paysupport.',
          ].join('\n'),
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
      await sendHtml(
        chatId,
        '🔎 <b>Search Services & Countries</b>\nSend <code>/search &lt;name&gt;</code> (e.g. <code>/search telegram</code>, <code>/search uber</code>, <code>/search usa</code>), or simply type any service name directly!'
      );
      return;
    }

    const matchedServices = searchServices(query, 12);
    const matchedCountries = searchCountries(query, 8);

    if (matchedServices.length === 0 && matchedCountries.length === 0) {
      await sendHtml(
        chatId,
        `No services or countries matched <code>${escapeHtml(query)}</code>.`,
        buildMainMenuKeyboard(access.isOwner, null, lang)
      );
      return;
    }

    const lines = [`🔎 <b>Search Results for</b> <code>${escapeHtml(query)}</code>`];
    if (matchedCountries.length > 0) {
      lines.push(
        '',
        '<b>Matching Countries:</b>',
        ...matchedCountries.map(
          (c) => `• ${c.flag} <b>${escapeHtml(c.name)}</b> — ID: <code>${escapeHtml(c.id)}</code>`
        )
      );
    }
    if (matchedServices.length > 0) {
      lines.push('', '<b>Matching Services</b> (tap one to see live prices & stock):');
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
        `🔎 <b>Services matching</b> <code>${escapeHtml(query)}</code> (${matches.length} shown):`,
        buildServiceSelectionKeyboard(matches, 0, 'search')
      );
      return;
    }
    await sendHtml(
      chatId,
      `📚 <b>All Services (${ALL_SERVICES.length.toLocaleString()})</b>\nBrowse below or send <code>/search &lt;name&gt;</code> to filter:`,
      buildServiceSelectionKeyboard(ALL_SERVICES, 0, 'all')
    );
    return;
  }

  if (command === '/countries') {
    const query = args.join(' ').trim();
    const matches = query ? searchCountries(query, 25) : ALL_COUNTRIES.slice(0, 25);
    const lines = [
      query
        ? `🌍 <b>Countries matching</b> <code>${escapeHtml(query)}</code> (${matches.length})`
        : `🌍 <b>Supported Countries (${ALL_COUNTRIES.length} total, showing first 25)</b>`,
      '',
      ...matches.map(
        (c) => `${c.flag} <b>${escapeHtml(c.name)}</b> — ID: <code>${escapeHtml(c.id)}</code>`
      ),
      '',
      '<i>Use <code>/countries &lt;name&gt;</code> to filter, or select a service via /buy to see live prices per country.</i>',
    ];
    await sendHtml(chatId, lines.join('\n'), buildMainMenuKeyboard(access.isOwner));
    return;
  }

  if (command === '/prices' || command === '/price') {
    if (!args[0]) {
      await sendHtml(
        chatId,
        '💵 <b>Live Prices & Stock</b>\nUsage: <code>/prices &lt;service_code&gt; [country_id]</code>\nExamples: <code>/prices tg</code> or <code>/prices wa 187</code>'
      );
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
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/status &lt;activation_id&gt;</code>');
      return;
    }
    await runCheckStatusAction(chatId, userId, args[0], null, lang, access.isOwner);
    return;
  }

  if (command === '/cancel') {
    if (!args[0]) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/cancel &lt;activation_id&gt;</code>');
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.CANCEL, null, lang, access.isOwner);
    return;
  }

  if (command === '/finish') {
    if (!args[0]) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/finish &lt;activation_id&gt;</code>');
      return;
    }
    await runSetStatusAction(chatId, userId, args[0], ActivationSetStatus.COMPLETE, null, lang, access.isOwner);
    return;
  }

  if (command === '/next') {
    if (!args[0]) {
      await sendHtml(chatId, '⚠️ <b>Usage:</b> <code>/next &lt;activation_id&gt;</code>');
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
