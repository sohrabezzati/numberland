import { api } from 'sdk';
import { PAYMENT_METHODS, formatKabulTime, buildQrImageUrl } from './payment_methods.js';
import { centsToUsdString, setUserState, getUserState, clearUserState } from './store.js';
import { findServiceName, findCountryName } from './catalog.js';
import { escapeHtml, sendHtml, editHtml, buildMainMenuKeyboard } from './ui.js';
import { runBuyNumberAction } from './actions.js';
import { apiPost, getMe, apiErrorText } from './server_api.js';
import { t } from './i18n.js';

/**
 * Chat payments on top of the main Gelim server: deposit orders, TxID / Binance proofs and
 * HesabPay all go through /api/wallet/*. Verification, crediting, duplicate protection and admin
 * review happen on the server; approvals/rejections reach the user as server push messages.
 */

const ALL_METHODS = { stars: true, binance: true, usdt_bep20: true, usdc_bep20: true, hesabpay: false };

/**
 * `methods` (optional) is `getMe().config.methods`; unconfigured methods are hidden. Without it,
 * the classic set (Stars, Binance, USDT, USDC) is shown and the server rejects unconfigured ones.
 */
export function buildPaymentMethodsKeyboard({
  amountCents,
  walletBalanceCents = null,
  pointsBalance = null,
  requiredPoints = null,
  serviceCode = null,
  countryId = null,
  starsPerUsd = 50,
  methods = null,
  lang = 'en',
}) {
  const rows = [];
  const usd = (amountCents / 100).toFixed(2);
  const stars = Math.max(1, Math.round((amountCents / 100) * starsPerUsd));
  const isServiceCheckout = Boolean(serviceCode && countryId);
  const on = methods ? { ...methods } : ALL_METHODS;

  if (isServiceCheckout && walletBalanceCents !== null) {
    if (walletBalanceCents >= amountCents) {
      rows.push([{ text: t(lang, 'pay_btn_wallet', { usd }), callback_data: `buy:${serviceCode}:${countryId}` }]);
    } else {
      const shortUsd = ((amountCents - walletBalanceCents) / 100).toFixed(2);
      rows.push([{ text: t(lang, 'pay_btn_wallet_short', { usd: shortUsd }), callback_data: 'noop' }]);
    }
  }

  if (isServiceCheckout && requiredPoints !== null && requiredPoints > 0) {
    const ptsBal = Number(pointsBalance || 0);
    if (ptsBal >= requiredPoints) {
      rows.push([{ text: t(lang, 'pay_btn_points', { pts: requiredPoints.toLocaleString() }), callback_data: `buyp:${serviceCode}:${countryId}` }]);
    } else {
      rows.push([{ text: t(lang, 'pay_btn_points_earn', { have: ptsBal, need: requiredPoints }), callback_data: 'menu:referral' }]);
    }
  }

  const mkCb = (method) =>
    isServiceCheckout ? `paysvc:${method}:${serviceCode}:${countryId}:${amountCents}` : `paytop:${method}:${amountCents}`;

  if (on.stars) rows.push([{ text: t(lang, 'pay_btn_stars', { stars }), callback_data: mkCb('stars') }]);
  // HesabPay is a wallet top-up only (the checkout opens in the browser and returns via deep link).
  if (on.hesabpay && !isServiceCheckout) rows.push([{ text: '🟣 HesabPay', callback_data: mkCb('hesabpay') }]);
  if (on.binance) rows.push([{ text: '🟡 Binance Pay', callback_data: mkCb('binance') }]);
  const crypto = [];
  if (on.usdt_bep20) crypto.push({ text: '🟢 USDT (BEP20)', callback_data: mkCb('usdt_bep20') });
  if (on.usdc_bep20) crypto.push({ text: '🔵 USDC (BEP20)', callback_data: mkCb('usdc_bep20') });
  if (crypto.length) rows.push(crypto);

  rows.push([{ text: t(lang, 'pay_btn_back'), callback_data: isServiceCheckout ? `pickctry:${countryId}` : 'menu:wallet' }]);
  return { inline_keyboard: rows };
}

export function buildTopUpAmountKeyboard(lang = 'en') {
  const presets = [2, 5, 10, 25, 50, 100];
  const rows = [];
  for (let i = 0; i < presets.length; i += 3) {
    rows.push(presets.slice(i, i + 3).map((usd) => ({ text: `$${usd}`, callback_data: `topamt:${usd * 100}` })));
  }
  rows.push([
    { text: t(lang, 'pay_btn_wallet_back'), callback_data: 'menu:wallet' },
    { text: t(lang, 'pay_btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

/** `deposit`: { id, method, amountCents, targetService?, targetCountry?, expiresAt? (ms) }. */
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
    return [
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
    ].join('\n');
  }

  const expiresDate = deposit.expiresAt ? new Date(deposit.expiresAt) : new Date(Date.now() + 10 * 60 * 1000);
  return [
    `💳 <b>${meta.title}</b>`,
    '',
    t(lang, 'pay_order_id', { id: deposit.id }),
    t(lang, 'pay_amount', { amount: amountStr, cur: meta.currency }),
    ...(serviceLine ? [serviceLine] : []),
    t(lang, 'pay_deadline', { min: meta.sessionMinutes || 10, time: formatKabulTime(expiresDate) }),
    '',
    t(lang, 'pay_crypto_send_to', { cur: meta.currency, network: meta.network }),
    `<code>${escapeHtml(address)}</code>`,
    t(lang, 'pay_crypto_scan'),
    '',
    t(lang, 'pay_crypto_steps', { cur: meta.currency, network: meta.network }),
    '',
    t(lang, 'pay_crypto_late'),
  ].join('\n');
}

async function sendHesabCheckout({ chatId, userId, amountCents, lang }) {
  let session;
  try {
    session = await apiPost(userId, '/api/wallet/hesab-session', { amountCents });
  } catch (err) {
    await sendHtml(chatId, escapeHtml(apiErrorText(err, lang, t)));
    return null;
  }
  const lines = [
    '💳 <b>HesabPay</b>',
    '',
    t(lang, 'pay_order_id', { id: session.orderId }),
    t(lang, 'pay_amount', { amount: (amountCents / 100).toFixed(2), cur: 'USD' }),
    `≈ <code>${escapeHtml(String(session.amountAfn))}</code> AFN`,
  ];
  await sendHtml(chatId, lines.join('\n'), {
    inline_keyboard: [
      [{ text: '🟣 HesabPay', url: session.checkoutUrl }],
      [{ text: t(lang, 'pay_btn_main_menu'), callback_data: 'menu:main' }],
    ],
  });
  return { id: session.orderId, method: 'hesabpay', amountCents };
}

/** Creates the deposit order on the server and sends the payment instructions. */
export async function createPaymentOrderAndSend({
  chatId,
  userId,
  amountCents,
  method,
  targetService = null,
  targetCountry = null,
  lang = 'en',
}) {
  if (method === 'hesabpay') {
    if (targetService) {
      await sendHtml(chatId, t(lang, 'pay_unsupported'));
      return null;
    }
    return sendHesabCheckout({ chatId, userId, amountCents, lang });
  }
  const meta = PAYMENT_METHODS[method];
  if (!meta) {
    await sendHtml(chatId, t(lang, 'pay_unsupported'));
    return null;
  }

  let order;
  try {
    order = await apiPost(userId, '/api/wallet/deposit-order', {
      method,
      amountCents,
      serviceCode: targetService || undefined,
      countryId: targetCountry || undefined,
    });
  } catch (err) {
    const msg = err?.status === 400 && /not configured/i.test(String(err.message))
      ? t(lang, 'pay_method_not_set', { method: meta.title })
      : escapeHtml(apiErrorText(err, lang, t));
    await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
    return null;
  }

  const deposit = {
    id: order.orderId,
    method,
    amountCents: order.amountCents,
    targetService,
    targetCountry,
    expiresAt: order.expiresAtMs || null,
  };

  // The proof step and the "buy the number after payment" step read this back.
  await setUserState(userId, {
    mode: 'await_txid',
    depositId: deposit.id,
    method,
    amountCents: deposit.amountCents,
    targetService,
    targetCountry,
  });

  const caption = formatPaymentOrderMessage({ deposit, address: order.address, lang });
  const kb = { inline_keyboard: [[{ text: t(lang, 'pay_btn_cancel_order'), callback_data: `canceldep:${deposit.id}` }]] };

  if (meta.hasQr) {
    try {
      await api.sendPhoto({
        chat_id: chatId,
        photo: order.qrUrl || buildQrImageUrl(order.address),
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

// Server refusals that can't be fixed by sending another TxID.
const TERMINAL_RE = /(not found|already completed|no longer active|already been processed|already processed)/i;

/**
 * Submits a TxID / Binance order id for verification by the server.
 * Returns { status: 'approved', creditedCents, wallet: { balanceCents }, deposit }
 *       | { status: 'review', deposit, reason } | { status: 'retry' | 'error', reason }.
 * `deposit` = { id, targetService, targetCountry } (target from the chat's ui_state).
 */
export async function processPaymentProof({ depositId, userId, chatId, rawInput, username, lang = 'en' }) {
  const state = (await getUserState(userId)) || {};
  const deposit = {
    id: Number(depositId),
    targetService: Number(state.depositId) === Number(depositId) ? state.targetService || null : null,
    targetCountry: Number(state.depositId) === Number(depositId) ? state.targetCountry || null : null,
  };

  let res;
  try {
    res = await apiPost(userId, '/api/wallet/verify-order', { orderId: deposit.id, txId: String(rawInput || '').trim() });
  } catch (err) {
    if (err?.status && err.status !== 0 && (err.status === 404 || err.status === 409 || TERMINAL_RE.test(String(err.message)))) {
      await clearUserState(userId);
      return { status: 'error', reason: apiErrorText(err, lang, t) };
    }
    // Wrong format / not confirmed yet / network: keep waiting for another TxID.
    return { status: 'retry', reason: apiErrorText(err, lang, t) };
  }

  await clearUserState(userId);
  if (res.status === 'approved') {
    return {
      status: 'approved',
      creditedCents: Number(res.creditedCents || 0),
      wallet: { balanceCents: Number(res.balanceCents || 0) },
      deposit,
      reason: res.reason,
    };
  }
  return { status: 'review', deposit, reason: res.reason || '' };
}

/**
 * After a deposit tied to a service checkout is approved in chat, buy that number now
 * (a normal purchase through the server, paid from the just-credited wallet).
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
  starsPerUsd = null,
  editMessageId = null,
  lang = 'en',
}) {
  let me;
  try {
    me = await getMe(userId);
  } catch (err) {
    const text = escapeHtml(apiErrorText(err, lang, t));
    if (editMessageId) await editHtml(chatId, editMessageId, text);
    else await sendHtml(chatId, text);
    return;
  }
  const balanceCents = Number(me.wallet?.balanceCents || 0);
  const ptsBal = Number(me.wallet?.pointsBalance || 0);
  const pointsPerUsd = Number(me.config?.pointsPerUsd || 0);
  const requiredPoints = pointsPerUsd > 0 ? Math.max(1, Math.ceil((retailCents / 100) * pointsPerUsd)) : null;

  const lines = [
    t(lang, 'pay_checkout_title'),
    '',
    '<blockquote>' +
      [
        `${t(lang, 'pay_lbl_service')}: <b>${escapeHtml(findServiceName(serviceCode))}</b>`,
        `${t(lang, 'pay_lbl_country')}: <b>${escapeHtml(findCountryName(countryId, lang))}</b>`,
        ...(phones !== null && phones !== undefined ? [`${t(lang, 'pay_lbl_stock')}: <code>${phones}</code>`] : []),
        `${t(lang, 'pay_lbl_price')}: <code>${escapeHtml(centsToUsdString(retailCents))}</code>`,
        `${t(lang, 'pay_lbl_balance')}: <code>${escapeHtml(centsToUsdString(balanceCents))}</code>`,
      ].join('\n') +
      '</blockquote>',
    '',
    `<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(countryId, lang)) })}</blockquote>`,
    '',
    balanceCents >= retailCents || (requiredPoints !== null && ptsBal >= requiredPoints)
      ? t(lang, 'pay_choose_method')
      : t(lang, 'pay_choose_direct'),
  ];

  const kb = buildPaymentMethodsKeyboard({
    amountCents: retailCents,
    walletBalanceCents: balanceCents,
    pointsBalance: ptsBal,
    requiredPoints,
    serviceCode,
    countryId,
    starsPerUsd: Number(me.config?.starsPerUsd || starsPerUsd || 50),
    methods: me.config?.methods || null,
    lang,
  });

  if (editMessageId) await editHtml(chatId, editMessageId, lines.join('\n'), kb);
  else await sendHtml(chatId, lines.join('\n'), kb);
}
