import { api } from 'sdk';
import {
  PAYMENT_METHODS,
  formatKabulTime,
  buildQrImageUrl,
  extractTxId,
  verifyBep20Transfer,
  verifyTonUsdtTransfer,
  verifyBinancePayOrder,
} from './verifier.js';
import {
  centsToUsdString,
  getPaymentAddresses,
  getOwnerId,
  getWallet,
  creditWallet,
  calculateRequiredPoints,
  createDepositRequest,
  getDepositRequest,
  findDepositByTxId,
  attachDepositTxId,
  claimPaymentReceipt,
  markPaymentReceiptCredited,
  paymentReceiptKey,
  countOpenDeposits,
  MAX_OPEN_DEPOSITS_PER_USER,
  setUserState,
  clearUserState,
} from './store.js';
import { findServiceName, findCountryName } from './catalog.js';
import {
  escapeHtml,
  sendHtml,
  editHtml,
  buildMainMenuKeyboard,
  buildDepositApprovalKeyboard,
} from './ui.js';
import { runBuyNumberAction } from './actions.js';
import { t } from './i18n.js';

export function buildPaymentMethodsKeyboard({
  amountCents,
  walletBalanceCents = null,
  pointsBalance = null,
  requiredPoints = null,
  serviceCode = null,
  countryId = null,
  starsPerUsd = 50,
  lang = 'en',
}) {
  const rows = [];
  const usd = (amountCents / 100).toFixed(2);
  const stars = Math.max(1, Math.round((amountCents / 100) * starsPerUsd));
  const isServiceCheckout = Boolean(serviceCode && countryId);

  if (isServiceCheckout && walletBalanceCents !== null) {
    if (walletBalanceCents >= amountCents) {
      rows.push([
        {
          text: t(lang, 'pay_btn_wallet', { usd }),
          callback_data: `buy:${serviceCode}:${countryId}`,
        },
      ]);
    } else {
      const shortUsd = ((amountCents - walletBalanceCents) / 100).toFixed(2);
      rows.push([
        {
          text: t(lang, 'pay_btn_wallet_short', { usd: shortUsd }),
          callback_data: 'noop',
        },
      ]);
    }
  }

  if (isServiceCheckout && requiredPoints !== null && requiredPoints > 0) {
    const ptsBal = Number(pointsBalance || 0);
    if (ptsBal >= requiredPoints) {
      rows.push([
        {
          text: t(lang, 'pay_btn_points', { pts: requiredPoints.toLocaleString() }),
          callback_data: `buyp:${serviceCode}:${countryId}`,
        },
      ]);
    } else {
      rows.push([
        {
          text: t(lang, 'pay_btn_points_earn', { have: ptsBal, need: requiredPoints }),
          callback_data: 'menu:referral',
        },
      ]);
    }
  }

  // Exact prefix for either service checkout or wallet top-up
  const mkCb = (method) =>
    isServiceCheckout
      ? `paysvc:${method}:${serviceCode}:${countryId}:${amountCents}`
      : `paytop:${method}:${amountCents}`;

  rows.push([{ text: t(lang, 'pay_btn_stars', { stars }), callback_data: mkCb('stars') }]);
  rows.push([{ text: '🟡 Binance Pay', callback_data: mkCb('binance') }]);
  rows.push([
    { text: '🟢 USDT (BEP20)', callback_data: mkCb('usdt_bep20') },
    { text: '🔵 USDC (BEP20)', callback_data: mkCb('usdc_bep20') },
  ]);

  rows.push([
    {
      text: t(lang, 'pay_btn_back'),
      callback_data: isServiceCheckout ? `pickctry:${countryId}` : 'menu:wallet',
    },
  ]);

  return { inline_keyboard: rows };
}

export function buildTopUpAmountKeyboard(lang = 'en') {
  const presets = [2, 5, 10, 25, 50, 100];
  const rows = [];
  for (let i = 0; i < presets.length; i += 3) {
    rows.push(
      presets.slice(i, i + 3).map((usd) => ({
        text: `$${usd}`,
        callback_data: `topamt:${usd * 100}`,
      }))
    );
  }
  rows.push([
    {
      text: t(lang, 'pay_btn_wallet_back'),
      callback_data: 'menu:wallet',
    },
    {
      text: t(lang, 'pay_btn_main_menu'),
      callback_data: 'menu:main',
    },
  ]);
  return { inline_keyboard: rows };
}

export function formatPaymentOrderMessage({ deposit, address, lang = 'en' }) {
  const meta = PAYMENT_METHODS[deposit.method] || PAYMENT_METHODS.usdt_bep20;
  const amountStr = (deposit.amountCents / 100).toFixed(2);
  const serviceLine =
    deposit.targetService && deposit.targetCountry
      ? t(lang, 'pay_service_line', {
          service: escapeHtml(findServiceName(deposit.targetService)),
          country: escapeHtml(findCountryName(deposit.targetCountry, lang)),
        })
      : null;

  if (deposit.method === 'binance') {
    const lines = [
      `💳 <b>${meta.title}</b>`,
      '',
      t(lang, 'pay_order_id', { id: deposit.id }),
      t(lang, 'pay_amount', { amount: amountStr, cur: 'USD' }),
      ...(serviceLine ? [serviceLine] : []),
      '',
      t(lang, 'pay_binance_send_to'),
      `<code>${escapeHtml(address)}</code>`,
      '',
      t(lang, 'pay_binance_steps', { amount: amountStr }),
    ];
    return lines.join('\n');
  }

  const expiresDate = deposit.expiresAt ? new Date(deposit.expiresAt) : new Date(Date.now() + 10 * 60 * 1000);
  const kabulDeadline = formatKabulTime(expiresDate);

  const lines = [
    `💳 <b>${meta.title}</b>`,
    '',
    t(lang, 'pay_order_id', { id: deposit.id }),
    t(lang, 'pay_amount', { amount: amountStr, cur: meta.currency }),
    ...(serviceLine ? [serviceLine] : []),
    t(lang, 'pay_deadline', { min: meta.sessionMinutes || 10, time: kabulDeadline }),
    '',
    t(lang, 'pay_crypto_send_to', { cur: meta.currency, network: meta.network }),
    `<code>${escapeHtml(address)}</code>`,
    t(lang, 'pay_crypto_scan'),
    '',
    t(lang, 'pay_crypto_steps', { cur: meta.currency, network: meta.network }),
    '',
    t(lang, 'pay_crypto_late'),
  ];
  return lines.join('\n');
}

export async function createPaymentOrderAndSend({
  chatId,
  userId,
  amountCents,
  method,
  targetService = null,
  targetCountry = null,
  lang = 'en',
}) {
  const meta = PAYMENT_METHODS[method];
  if (!meta) {
    await sendHtml(chatId, t(lang, 'pay_unsupported'));
    return null;
  }

  if ((await countOpenDeposits(userId)) >= MAX_OPEN_DEPOSITS_PER_USER) {
    await sendHtml(chatId, t(lang, 'pay_too_many_open'));
    return null;
  }

  const addresses = await getPaymentAddresses();
  const address = addresses[method];
  if (!address) {
    const msg = t(lang, 'pay_method_not_set', { method: meta.title });
    await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
    return null;
  }

  const deposit = await createDepositRequest({
    userId,
    chatId,
    amountCents,
    method,
    targetService,
    targetCountry,
    sessionMinutes: meta.sessionMinutes,
  });

  if (!deposit) {
    await sendHtml(chatId, t(lang, 'pay_create_failed'));
    return null;
  }

  await setUserState(userId, {
    mode: 'await_txid',
    depositId: deposit.id,
  });

  const caption = formatPaymentOrderMessage({ deposit, address, lang });
  const kb = {
    inline_keyboard: [
      [
        {
          text: t(lang, 'pay_btn_cancel_order'),
          callback_data: `canceldep:${deposit.id}`,
        },
      ],
    ],
  };

  if (meta.hasQr) {
    try {
      await api.sendPhoto({
        chat_id: chatId,
        photo: buildQrImageUrl(address),
        caption,
        parse_mode: 'HTML',
        reply_markup: kb,
      });
      return deposit;
    } catch (err) {
      console.warn('sendPhoto QR fallback to text:', err.message);
    }
  }

  await sendHtml(chatId, caption, kb);
  return deposit;
}

export async function processPaymentProof({
  depositId,
  userId,
  chatId,
  rawInput,
  username,
  lang = 'en',
}) {
  const deposit = await getDepositRequest(depositId);
  if (!deposit || Number(deposit.userId) !== Number(userId)) {
    return { status: 'error', reason: t(lang, 'pay_err_not_found') };
  }
  if (deposit.status === 'approved') {
    return { status: 'error', reason: t(lang, 'pay_err_completed') };
  }
  if (deposit.status === 'rejected' || deposit.status === 'expired') {
    return { status: 'error', reason: t(lang, 'pay_err_inactive') };
  }

  const txId = extractTxId(rawInput, deposit.method);
  if (!txId) {
    return {
      status: 'retry',
      reason:
        deposit.method === 'binance'
          ? t(lang, 'pay_err_invalid_binance')
          : t(lang, 'pay_err_invalid_txid'),
    };
  }

  // Anti-replay: block reusing any TxID / Binance Order ID
  const duplicate = await findDepositByTxId(txId);
  if (duplicate && duplicate.id !== deposit.id) {
    return {
      status: 'retry',
      reason: t(lang, 'pay_err_txid_reused'),
    };
  }

  const isExpired =
    deposit.expiresAt && Date.now() > new Date(deposit.expiresAt).getTime();
  const createdAtMs = deposit.createdAt ? new Date(deposit.createdAt).getTime() : 0;
  const notBeforeMs = Number.isFinite(createdAtMs) ? createdAtMs : 0;

  const addresses = await getPaymentAddresses();
  let result;

  if (deposit.method === 'usdt_bep20' || deposit.method === 'usdc_bep20') {
    result = await verifyBep20Transfer({
      txHash: txId,
      expectedAddress: addresses[deposit.method],
      expectedCents: deposit.amountCents,
      method: deposit.method,
      notBeforeMs,
    });
  } else if (deposit.method === 'usdt_ton') {
    result = await verifyTonUsdtTransfer();
  } else if (deposit.method === 'binance') {
    result = await verifyBinancePayOrder({
      orderId: txId,
      expectedCents: deposit.amountCents,
      apiKey: addresses.binanceApiKey,
      apiSecret: addresses.binanceApiSecret,
      notBeforeMs,
    });
  } else {
    result = { verified: false, needsReview: true, reason: 'Routed to admin review.' };
  }

  // Retryable user error (tx not confirmed yet or wrong token)
  if (!result.verified && !result.needsReview) {
    return { status: 'retry', reason: result.reason };
  }

  // Verified automatically AND within payment window!
  if (result.verified && !isExpired) {
    // Credit exactly the order amount (over/under-payments are routed to review by the verifier).
    const creditedCents = deposit.amountCents;

    // 1. Atomically claim this external payment id — exactly one request can win it.
    const claimed = await claimPaymentReceipt({
      provider: deposit.method,
      externalId: txId,
      userId,
      depositId: deposit.id,
      amountCents: creditedCents,
    });
    if (!claimed) {
      return {
        status: 'retry',
        reason: t(lang, 'pay_err_txid_used'),
      };
    }

    // 2. Atomically move the deposit out of pending/review — exactly one request can win it.
    const won = await attachDepositTxId(deposit.id, txId, rawInput, 'approved', true);
    if (!won) {
      return { status: 'error', reason: t(lang, 'pay_err_processed') };
    }
    await clearUserState(userId);

    const meta = PAYMENT_METHODS[deposit.method];
    const wallet = await creditWallet({
      userId,
      amountCents: creditedCents,
      type: 'deposit',
      referenceId: paymentReceiptKey(deposit.method, txId),
      note: `${meta ? meta.title : deposit.method} #${deposit.id} (Auto-Verified)`,
    });
    await markPaymentReceiptCredited(deposit.method, txId);

    return {
      status: 'approved',
      creditedCents,
      wallet,
      deposit,
      reason: result.reason,
    };
  }

  // Late transfer OR needs admin review
  const reviewReason = isExpired
    ? `Late transfer (after 10-min expiry). ${result.reason || ''}`.trim()
    : result.reason || 'Pending verification';

  const movedToReview = await attachDepositTxId(deposit.id, txId, rawInput, 'review', Boolean(result.verified));
  if (!movedToReview) {
    return { status: 'error', reason: t(lang, 'pay_err_processed') };
  }
  await clearUserState(userId);

  const ownerId = await getOwnerId();
  const meta = PAYMENT_METHODS[deposit.method];
  if (ownerId) {
    try {
      await sendHtml(
        ownerId,
        [
          `🟡 <b>Payment Review Needed (#${deposit.id})</b>`,
          '',
          `👤 <b>User:</b> ${escapeHtml(username || String(userId))} (<code>${userId}</code>)`,
          `💳 <b>Method:</b> ${escapeHtml(meta ? meta.title : deposit.method)}`,
          `💰 <b>Expected:</b> <code>${escapeHtml(centsToUsdString(deposit.amountCents))}</code>`,
          ...(result.paidCents
            ? [`✅ <b>Detected On-Chain:</b> <code>${escapeHtml(centsToUsdString(result.paidCents))}</code>`]
            : []),
          ...(deposit.targetService && deposit.targetCountry
            ? [
                `📦 <b>For Service:</b> ${escapeHtml(findServiceName(deposit.targetService))} (${escapeHtml(
                  findCountryName(deposit.targetCountry)
                )})`,
              ]
            : []),
          `🧾 <b>TxID / Order ID:</b> <code>${escapeHtml(txId)}</code>`,
          `ℹ️ <b>Note:</b> ${escapeHtml(reviewReason)}`,
        ].join('\n'),
        buildDepositApprovalKeyboard(deposit.id)
      );
    } catch (err) {
      console.warn('Could not notify owner:', err.message);
    }
  }

  return {
    status: 'review',
    deposit,
    reason: reviewReason,
  };
}

/**
 * If a paid deposit was tied to a specific service+country checkout,
 * automatically purchases and delivers the virtual number right away!
 */
export async function fulfillPendingServiceIfAny({ deposit, chatId, userId, lang = 'en' }) {
  if (!deposit || !deposit.targetService || !deposit.targetCountry) return false;
  await runBuyNumberAction({
    chatId,
    userId,
    serviceCode: deposit.targetService,
    countryId: deposit.targetCountry,
    lang,
  });
  return true;
}

export async function runServiceCheckoutAction({
  chatId,
  userId,
  serviceCode,
  countryId,
  retailCents,
  phones,
  starsPerUsd,
  editMessageId = null,
  lang = 'en',
}) {
  const [wallet, requiredPoints] = await Promise.all([
    getWallet(userId),
    calculateRequiredPoints(serviceCode, retailCents),
  ]);
  const priceStr = centsToUsdString(retailCents);
  const balStr = centsToUsdString(wallet.balanceCents);
  const ptsBal = Number(wallet.pointsBalance || 0);

  const lines = [
    t(lang, 'pay_checkout_title'),
    '',
    '<blockquote>' +
      [
        `${t(lang, 'pay_lbl_service')}: <b>${escapeHtml(findServiceName(serviceCode))}</b>`,
        `${t(lang, 'pay_lbl_country')}: <b>${escapeHtml(findCountryName(countryId, lang))}</b>`,
        ...(phones !== null && phones !== undefined
          ? [`${t(lang, 'pay_lbl_stock')}: <code>${phones}</code>`]
          : []),
        `${t(lang, 'pay_lbl_price')}: <code>${escapeHtml(priceStr)}</code>`,
        `${t(lang, 'pay_lbl_balance')}: <code>${escapeHtml(balStr)}</code>`,
      ].join('\n') +
      '</blockquote>',
    '',
    `<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(countryId, lang)) })}</blockquote>`,
    '',
    wallet.balanceCents >= retailCents || ptsBal >= requiredPoints
      ? t(lang, 'pay_choose_method')
      : t(lang, 'pay_choose_direct'),
  ];

  const kb = buildPaymentMethodsKeyboard({
    amountCents: retailCents,
    walletBalanceCents: wallet.balanceCents,
    pointsBalance: ptsBal,
    requiredPoints,
    serviceCode,
    countryId,
    starsPerUsd,
    lang,
  });

  if (editMessageId) {
    await editHtml(chatId, editMessageId, lines.join('\n'), kb);
  } else {
    await sendHtml(chatId, lines.join('\n'), kb);
  }
}
