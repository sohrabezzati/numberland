import { withUserLock } from './store/access.js';
import { api } from 'sdk';
import { ActivationSetStatus, formatPrice } from './activation.js';
import { centsToUsdString, formatMoneyCents, DEFAULT_AFN_PER_USD, DEFAULT_STARS_PER_USD } from './store/money.js';
import { getUserCurrency } from './store/settings.js';
import { apiGet, apiPost, qs, getMe, apiErrorText } from './server_api.js';
import {
  ALL_SERVICES,
  POPULAR_SERVICE_CODES,

  findServiceName,
  findCountryName,
  searchServices,
} from './catalog.js';
import {
  COUNTRIES_PAGE_SIZE,
  escapeHtml,
  sendHtml,
  editHtml,
  buildMainMenuKeyboard,
  buildWalletKeyboard,
  buildTopUpMenuKeyboard,
  buildStarsAmountKeyboard,
  buildCountryPriceKeyboard,
  buildCountryServicesPriceKeyboard,
  buildActivationControlKeyboard,
  buildOrdersListKeyboard,
  formatOrderStatusText,
} from './ui.js';
import { t } from './i18n.js';

/**
 * Virtual numbers, wallet, referral and top-up screens. All money and order state lives on the
 * main Gelim server: this module only renders chat screens and calls the API as the user.
 */

const POPULAR_SERVICE_RANK = new Map(POPULAR_SERVICE_CODES.map((code, idx) => [code, idx]));

async function show(chatId, editMessageId, text, kb) {
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

async function showError(chatId, editMessageId, err, lang) {
  try {
    await show(chatId, editMessageId, `❌ ${escapeHtml(apiErrorText(err, lang, t))}`, buildMainMenuKeyboard(false, null, lang));
  } catch (sendErr) {
    console.warn('Could not deliver error message:', sendErr && sendErr.message);
  }
}

let botUsernameCache = '';
async function botUsername() {
  if (botUsernameCache) return botUsernameCache;
  try {
    const me = await api.getMe();
    botUsernameCache = me && me.username ? String(me.username) : '';
  } catch (err) {
    console.warn('getMe failed:', err && err.message);
  }
  return botUsernameCache;
}

/** Payment/pricing config for screens that have no user id (private chat id == user id). */
async function configFor(uid) {
  try {
    return (await getMe(uid)).config || {};
  } catch {
    return {};
  }
}

/** The user's recent number orders (newest first) from the server. */
async function fetchOrders(userId) {
  const boot = await apiGet(userId, '/api/bootstrap');
  return Array.isArray(boot?.orders) ? boot.orders : [];
}

// ---------------- Wallet, referral, top-up ----------------

export async function runWalletAction(chatId, userId, editMessageId = null, lang = 'en') {
  let boot;
  try {
    boot = await apiGet(userId, '/api/bootstrap');
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return;
  }
  const wallet = boot.wallet || {};
  const txs = (boot.transactions || []).slice(0, 6);
  const currency = await getUserCurrency(userId);
  const afnRate = Number(boot.config?.afnPerUsd) || DEFAULT_AFN_PER_USD;

  const lines = [
    t(lang, 'wallet_title'),
    '',
    '<blockquote>' +
      [
        t(lang, 'wallet_avail', { bal: escapeHtml(formatMoneyCents(wallet.balanceCents || 0, currency, afnRate, lang)) }),
        t(lang, 'points_line', { pts: Number(wallet.pointsBalance || 0).toLocaleString() }),
        t(lang, 'wallet_dep', { dep: escapeHtml(formatMoneyCents(wallet.totalDepositedCents || 0, currency, afnRate, lang)) }),
        t(lang, 'wallet_spent', { spent: escapeHtml(formatMoneyCents(wallet.totalSpentCents || 0, currency, afnRate, lang)) }),
      ].join('\n') +
      '</blockquote>',
  ];

  if (txs.length > 0) {
    lines.push('', t(lang, 'wallet_recent'));
    for (const tx of txs) {
      const sign = tx.amountCents >= 0 ? '+' : '-';
      const absAmt = formatMoneyCents(Math.abs(tx.amountCents), currency, afnRate, lang);
      lines.push(`• <code>${sign}${escapeHtml(absAmt)}</code> — ${escapeHtml(tx.note || tx.type)}`);
    }
  } else {
    lines.push('', t(lang, 'wallet_empty'));
  }

  await show(chatId, editMessageId, lines.join('\n'), buildWalletKeyboard(lang));
}

export async function runReferralAction(chatId, userId, editMessageId = null, lang = 'en') {
  let me;
  try {
    me = await getMe(userId);
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return;
  }
  const ref = me.referral || {};
  const username = await botUsername();
  const inviteLink = username && ref.code ? `https://t.me/${username}?start=ref_${ref.code}` : '';
  const shareUrl = inviteLink
    ? `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(t(lang, 'act_share_text'))}`
    : null;

  const lines = [
    t(lang, 'ref_title'),
    t(lang, 'ref_subtitle'),
    '',
    '<blockquote>' +
      [
        t(lang, 'ref_points_bal', { pts: Number(me.wallet?.pointsBalance || 0).toLocaleString() }),
        t(lang, 'ref_invites', { n: Number(ref.count || 0).toLocaleString() }),
        t(lang, 'ref_reward_each', { pts: Number(ref.rewardPoints || 0).toLocaleString() }),
        t(lang, 'ref_rate_line', { rate: Number(me.config?.pointsPerUsd || 0).toLocaleString() }),
      ].join('\n') +
      '</blockquote>',
    '',
    t(lang, 'ref_link_label'),
    inviteLink ? `<code>${escapeHtml(inviteLink)}</code>` : t(lang, 'act_link_unavailable'),
  ];

  const rows = [];
  if (shareUrl) rows.push([{ text: t(lang, 'btn_share_invite'), url: shareUrl }]);
  rows.push([
    { text: t(lang, 'btn_buy'), callback_data: 'menu:smart' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  await show(chatId, editMessageId, lines.join('\n'), { inline_keyboard: rows });
}

export async function runTopUpMenuAction(chatId, editMessageId = null, lang = 'en') {
  const cfg = await configFor(chatId);
  const starsPerUsd = Number(cfg.starsPerUsd) || DEFAULT_STARS_PER_USD;
  const text = [
    t(lang, 'topup_title'),
    '',
    t(lang, 'topup_choose'),
    t(lang, 'topup_stars_desc', { rate: starsPerUsd }),
    t(lang, 'topup_crypto_desc'),
  ].join('\n');
  await show(chatId, editMessageId, text, buildTopUpMenuKeyboard(lang));
}

export async function runStarsMenuAction(chatId, editMessageId = null, lang = 'en') {
  const cfg = await configFor(chatId);
  const starsPerUsd = Number(cfg.starsPerUsd) || DEFAULT_STARS_PER_USD;
  const text = [t(lang, 'stars_title'), '', t(lang, 'stars_rate', { rate: starsPerUsd })].join('\n');
  await show(chatId, editMessageId, text, buildStarsAmountKeyboard(starsPerUsd, lang));
}

/**
 * Sends a Telegram Stars invoice created by the server (signed payload bound to this account).
 * The wallet is credited server-side when Telegram reports successful_payment.
 */
export async function runSendStarsInvoiceAction(chatId, userId, amountUsd, targetService = null, targetCountry = null, lang = 'en') {
  const usd = Number(amountUsd);
  if (!Number.isFinite(usd) || usd <= 0) return;
  const amountCents = Math.round(usd * 100);
  const forNumber = Boolean(targetService && targetCountry);
  let inv;
  try {
    inv = await apiPost(userId, '/api/wallet/stars-invoice', {
      amountCents,
      ...(forNumber ? { serviceCode: targetService, countryId: targetCountry } : {}),
    });
  } catch (err) {
    await showError(chatId, null, err, lang);
    return;
  }
  const amt = `$${(amountCents / 100).toFixed(2)}`;
  const title = forNumber
    ? t(lang, 'pay_invoice_title_number', { svc: String(targetService).toUpperCase(), amt })
    : t(lang, 'pay_invoice_title_topup', { amt });
  const desc = forNumber
    ? t(lang, 'pay_invoice_desc_number', { amt: `${amt} USD` })
    : t(lang, 'pay_invoice_desc_topup', { amt: `${amt} USD` });
  await sendHtml(chatId, `<b>${escapeHtml(title)}</b>\n${escapeHtml(desc)}`, {
    inline_keyboard: [
      [{ text: t(lang, 'pay_btn_stars', { stars: Number(inv.starAmount).toLocaleString() }), url: inv.invoiceUrl }],
      [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
    ],
  });
}

export async function runCryptoDepositPromptAction(chatId, editMessageId = null, lang = 'en') {
  const cfg = await configFor(chatId);
  const m = cfg.methods || {};
  const nets = [m.usdt_bep20 && 'USDT (BEP20)', m.usdc_bep20 && 'USDC (BEP20)', m.binance && 'Binance Pay'].filter(Boolean);
  const detailsBlock = nets.length ? escapeHtml(nets.join(' · ')) : t(lang, 'crypto_not_set');
  const text = [t(lang, 'crypto_title'), '', t(lang, 'crypto_details_hdr'), detailsBlock, '', t(lang, 'crypto_steps')].join('\n');
  await show(chatId, editMessageId, text, {
    inline_keyboard: [[{ text: t(lang, 'btn_back_topup'), callback_data: 'menu:topup' }]],
  });
}

// ---------------- Browsing & prices ----------------

/**
 * Services available in a country. The server prices numbers per service, so this screen lists
 * the catalog's services (popular first) and the price appears on the checkout step.
 */
export async function runCountryServicesAction({ chatId, countryId, page = 0, editMessageId = null, serviceQuery = null, lang = 'en' }) {
  const q = String(serviceQuery || '').trim();
  const base = q ? searchServices(q, 100) : ALL_SERVICES;
  const items = base
    .map((s) => ({
      code: s.code,
      name: s.name,
      emoji: s.emoji,
      retailPrice: null,
      phones: null,
      popRank: POPULAR_SERVICE_RANK.has(s.code) ? POPULAR_SERVICE_RANK.get(s.code) : 999,
    }))
    .sort((a, b) => (a.popRank !== b.popRank ? a.popRank - b.popRank : a.name.localeCompare(b.name)));

  const totalPages = Math.max(1, Math.ceil(items.length / COUNTRIES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const pageItems = items.slice(safePage * COUNTRIES_PAGE_SIZE, (safePage + 1) * COUNTRIES_PAGE_SIZE);

  const lines = [t(lang, 'step2_service'), t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) })];
  if (q) lines.push(t(lang, 'act_filter_line', { q: escapeHtml(q), n: items.length }));
  lines.push('', pageItems.length > 0 ? t(lang, 'tap_service_hint') : t(lang, 'no_services_found'));

  await show(chatId, editMessageId, lines.join('\n'), buildCountryServicesPriceKeyboard(countryId, pageItems, safePage, totalPages, lang));
}

async function fetchCountryPrices(userId, serviceCode, extra = {}) {
  const res = await apiGet(userId, `/api/numbers/prices${qs({ serviceCode, ...extra })}`);
  return Array.isArray(res?.countries) ? res.countries : [];
}

export async function runServiceCountriesAction({ chatId, serviceCode, page = 0, editMessageId = null, countryQuery = null, lang = 'en' }) {
  let list;
  try {
    list = await fetchCountryPrices(chatId, serviceCode, { countryQuery: countryQuery || undefined });
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return;
  }
  const display = list.map((c) => ({ ...c, inStock: Number(c.phones) > 0 }));
  const totalPages = Math.max(1, Math.ceil(display.length / COUNTRIES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const pageItems = display.slice(safePage * COUNTRIES_PAGE_SIZE, (safePage + 1) * COUNTRIES_PAGE_SIZE);
  const totalStock = display.reduce((sum, c) => sum + (Number(c.phones) || 0), 0);

  const lines = [t(lang, 'act_pick_country_title'), t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) })];
  if (countryQuery) {
    lines.push(t(lang, 'act_filter_line', { q: escapeHtml(countryQuery), n: display.length }));
  } else if (display.length) {
    lines.push(t(lang, 'act_countries_available', { n: display.length, stock: totalStock.toLocaleString() }));
  }
  lines.push('', pageItems.length > 0 ? t(lang, 'act_pick_country_hint') : t(lang, 'act_no_countries'));

  await show(chatId, editMessageId, lines.join('\n'), buildCountryPriceKeyboard(serviceCode, pageItems, safePage, totalPages, lang));
}

/** Live retail quote for one service+country, or null when unavailable. */
async function quote(userId, serviceCode, countryId) {
  const list = await fetchCountryPrices(userId, serviceCode, { countryId });
  const hit = list.find((c) => String(c.id) === String(countryId));
  return hit && hit.retailPrice !== null && Number(hit.phones) > 0 ? hit : null;
}

export async function runPricesAction(chatId, serviceCode, countryId, editMessageId = null, lang = 'en') {
  if (!countryId) {
    await runServiceCountriesAction({ chatId, serviceCode, page: 0, editMessageId, lang });
    return;
  }
  let live;
  try {
    live = await quote(chatId, serviceCode, countryId);
  } catch (err) {
    await sendHtml(chatId, t(lang, 'act_prices_net_err', { err: escapeHtml(apiErrorText(err, lang, t)) }), buildMainMenuKeyboard(false, null, lang));
    return;
  }
  const svcLine = t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) });
  const ctryLine = t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) });
  if (!live) {
    const msg = [t(lang, 'act_price_unavailable_title'), '', svcLine, ctryLine, t(lang, 'act_reason_line', { reason: escapeHtml(t(lang, 'act_no_stock')) })].join('\n');
    await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
    return;
  }
  const text = [
    t(lang, 'act_price_title'),
    '',
    '<blockquote>' +
      [svcLine, ctryLine, t(lang, 'price_label', { price: escapeHtml(formatPrice(live.retailPrice)) }), t(lang, 'act_stock_line', { n: escapeHtml(live.phones) })].join('\n') +
      '</blockquote>',
  ].join('\n');
  const kb = {
    inline_keyboard: [
      [{ text: t(lang, 'act_btn_buy_now', { price: formatPrice(live.retailPrice) }), callback_data: `buy:${serviceCode}:${countryId}` }],
      [
        { text: t(lang, 'act_btn_all_countries'), callback_data: `svc:${serviceCode}` },
        { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
      ],
    ],
  };
  await show(chatId, editMessageId, text, kb);
}

// ---------------- Buying ----------------

async function runBuyNumberActionUnlocked({ chatId, userId, serviceCode, countryId, maxPrice, paymentMethod = 'wallet', editMessageId, lang = 'en' }) {
  const isPoints = paymentMethod === 'points';
  const svcLine = t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) });
  const ctryLine = t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) });

  // Optional price ceiling from /buy <svc> <country> <maxPrice> (the server charges the live price).
  if (!isPoints && maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const maxCents = Math.round(Number(maxPrice) * 100);
    if (maxCents > 0) {
      try {
        const live = await quote(userId, serviceCode, countryId);
        const liveCents = live ? Math.max(1, Math.round(Number(live.retailPrice) * 100)) : 0;
        if (live && liveCents > maxCents) {
          const msg = [
            t(lang, 'act_max_price_title'),
            '',
            t(lang, 'act_max_price_current', { price: escapeHtml(centsToUsdString(liveCents)) }),
            t(lang, 'act_max_price_yours', { price: escapeHtml(centsToUsdString(maxCents)) }),
          ].join('\n');
          await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
          return;
        }
      } catch {
        /* the server re-checks availability on buy */
      }
    }
  }

  let res;
  try {
    res = await apiPost(userId, '/api/numbers/buy', { serviceCode, countryId, paymentMethod: isPoints ? 'points' : 'wallet' });
  } catch (err) {
    await renderBuyFailure({ err, chatId, userId, serviceCode, countryId, isPoints, editMessageId, lang, svcLine, ctryLine });
    return;
  }

  const phone = String(res.phoneNumber || '').replace(/^\+/, '');
  const paidLine = isPoints
    ? t(lang, 'paid_points_label', { paid: Number(res.pointsSpent || 0).toLocaleString(), left: Number(res.pointsBalance || 0).toLocaleString() })
    : t(lang, 'paid_label', { paid: escapeHtml(centsToUsdString(res.retailCents || 0)), left: escapeHtml(centsToUsdString(res.balanceCents || 0)) });
  const text = [
    t(lang, 'activated_title'),
    '',
    t(lang, 'phone_label', { phone: escapeHtml(phone) }),
    paidLine,
    t(lang, 'act_id_label', { id: escapeHtml(res.activationId) }),
    svcLine,
    ctryLine,
    '',
    `<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(countryId, lang)) })}</blockquote>`,
    '',
    t(lang, 'waiting_sms_hint'),
  ].join('\n');
  try {
    await show(chatId, editMessageId, text, buildActivationControlKeyboard(res.activationId, serviceCode, countryId, lang));
  } catch (err) {
    console.warn('Number activated but confirmation could not be delivered', { userId, activationId: res.activationId, error: err && err.message });
  }
}

async function renderBuyFailure({ err, chatId, userId, serviceCode, countryId, isPoints, editMessageId, lang, svcLine, ctryLine }) {
  const code = err && err.code;
  let text;
  let kb;

  if (code === 'INSUFFICIENT_BALANCE' || code === 'INSUFFICIENT_POINTS') {
    let live = null;
    let wallet = {};
    try {
      [live, wallet] = await Promise.all([quote(userId, serviceCode, countryId), getMe(userId).then((m) => m.wallet || {})]);
    } catch {
      /* show what we have */
    }
    if (isPoints) {
      const required = Number(live?.requiredPoints || 0);
      const current = Number(wallet.pointsBalance || 0);
      text = [
        t(lang, 'act_points_low_title'),
        '',
        svcLine,
        ctryLine,
        '',
        '<blockquote>' +
          [
            t(lang, 'act_points_required', { pts: required.toLocaleString() }),
            t(lang, 'act_points_yours', { pts: current.toLocaleString() }),
            t(lang, 'act_points_needed', { pts: Math.max(0, required - current).toLocaleString() }),
          ].join('\n') +
          '</blockquote>',
        '',
        t(lang, 'act_points_hint'),
      ].join('\n');
      kb = {
        inline_keyboard: [
          [{ text: t(lang, 'btn_referral'), callback_data: 'menu:referral' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      };
    } else {
      const priceCents = live ? Math.max(1, Math.round(Number(live.retailPrice) * 100)) : 0;
      const current = Number(wallet.balanceCents || 0);
      text = [
        t(lang, 'insufficient_title'),
        '',
        svcLine,
        ctryLine,
        '',
        '<blockquote>' +
          [
            t(lang, 'price_label', { price: escapeHtml(centsToUsdString(priceCents)) }),
            t(lang, 'your_bal_label', { bal: escapeHtml(centsToUsdString(current)) }),
            t(lang, 'needed_label', { need: escapeHtml(centsToUsdString(Math.max(0, priceCents - current))) }),
          ].join('\n') +
          '</blockquote>',
        '',
        t(lang, 'topup_prompt'),
      ].join('\n');
      // Pay for exactly this number with Stars (min $1), or top up the wallet.
      const rows = [];
      if (priceCents > 0) rows.push([{ text: t(lang, 'btn_stars_topup'), callback_data: `paysvc:stars:${serviceCode}:${countryId}:${priceCents}` }]);
      rows.push([{ text: t(lang, 'btn_topup'), callback_data: 'menu:topup' }]);
      rows.push([{ text: t(lang, 'btn_back_countries'), callback_data: `svc:${serviceCode}` }]);
      kb = { inline_keyboard: rows };
    }
  } else if (code === 'UNAVAILABLE') {
    text = [t(lang, 'act_unavailable_title'), '', svcLine, ctryLine, '', t(lang, 'act_unavailable_hint')].join('\n');
    kb = {
      inline_keyboard: [
        [{ text: t(lang, 'btn_back_countries'), callback_data: `svc:${serviceCode}` }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
  } else if (code === 'NOT_CONFIGURED') {
    text = t(lang, 'act_gateway_missing');
    kb = buildMainMenuKeyboard(false, null, lang);
  } else if (code === 'PROVIDER_REJECTED' || (err && err.status === 502)) {
    // The server already refunded the charge (its message says so).
    text = [t(lang, 'act_buy_failed_title'), '', svcLine, ctryLine, t(lang, 'act_reason_line', { reason: escapeHtml(err.message || t(lang, 'act_provider_error')) })].join('\n');
    kb = {
      inline_keyboard: [
        [{ text: t(lang, 'btn_back_countries'), callback_data: `svc:${serviceCode}` }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
  } else {
    // Includes "server unreachable": the outcome is unknown, so point the user at their orders.
    text = `❌ ${escapeHtml(apiErrorText(err, lang, t))}`;
    kb = {
      inline_keyboard: [
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
  }

  try {
    await show(chatId, editMessageId, text, kb);
  } catch (sendErr) {
    console.warn('Could not deliver purchase failure notice:', sendErr && sendErr.message);
  }
}

// ---------------- Activation status ----------------

async function findOrder(userId, activationId) {
  const orders = await fetchOrders(userId);
  return orders.find((o) => String(o.activationId) === String(activationId)) || null;
}

export async function runCheckStatusAction(chatId, userId, activationId, editMessageId, lang = 'en', _isOwner = false) {
  let orderRow;
  try {
    orderRow = await findOrder(userId, activationId);
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return null;
  }
  if (!orderRow) {
    await show(chatId, editMessageId, t(lang, 'act_order_not_found'), buildMainMenuKeyboard(false, null, lang));
    return null;
  }

  try {
    // The server checks the provider, stores the code and refunds a provider-side cancellation.
    const res = await apiPost(userId, '/api/numbers/status', { activationId });
    const isNewCode = Boolean(res.ok && res.state === 'OK' && res.code && res.code !== orderRow.smsCode);
    let text = formatOrderStatusText(activationId, res, orderRow, lang);
    if (Number(res.refundedCents) > 0) {
      text += `\n\n${t(lang, 'act_auto_refund_cents', { amt: escapeHtml(centsToUsdString(res.refundedCents)) })}`;
    } else if (Number(res.refundedPoints) > 0) {
      text += `\n\n${t(lang, 'act_auto_refund_points', { pts: Number(res.refundedPoints).toLocaleString() })}`;
    }
    const kb = buildActivationControlKeyboard(activationId, orderRow.serviceCode || '', orderRow.countryId || '', lang);
    if (isNewCode) {
      await sendHtml(chatId, text, kb); // fresh message → unmistakable notification
    } else {
      await show(chatId, editMessageId, text, kb);
    }
    return res;
  } catch (err) {
    const text = t(lang, 'act_check_error', { err: escapeHtml(apiErrorText(err, lang, t)) });
    await show(chatId, editMessageId, text, buildMainMenuKeyboard(false, null, lang));
    return null;
  }
}

export async function runSetStatusAction(chatId, userId, activationId, statusNum, editMessageId, lang = 'en', _isOwner = false) {
  let orderRow;
  try {
    orderRow = await findOrder(userId, activationId);
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return { ok: false, error: err.message };
  }
  if (!orderRow) {
    await show(chatId, editMessageId, t(lang, 'act_order_not_found'), buildMainMenuKeyboard(false, null, lang));
    return { ok: false, error: 'Order not found.' };
  }

  // An activation that already delivered an SMS code is consumed: it cannot be cancelled for a refund.
  const codeReceived = Boolean(orderRow.smsCode) || orderRow.status === 'OK' || orderRow.status === 'COMPLETE';
  if (statusNum === ActivationSetStatus.CANCEL && codeReceived) {
    await show(chatId, editMessageId, t(lang, 'act_code_already_received'), buildMainMenuKeyboard(false, null, lang));
    return { ok: false, error: 'Code already received.' };
  }

  let res;
  try {
    res = await apiPost(userId, '/api/numbers/action', { activationId, status: statusNum });
  } catch (err) {
    const msg =
      err && err.status && err.status < 500 && err.code !== 'NETWORK'
        ? t(lang, 'act_set_failed', { id: escapeHtml(activationId), reason: escapeHtml(err.message || t(lang, 'act_provider_error')) })
        : t(lang, 'act_set_net_err', { err: escapeHtml(apiErrorText(err, lang, t)) });
    if (!editMessageId) await sendHtml(chatId, msg);
    else await editHtml(chatId, editMessageId, msg, buildMainMenuKeyboard(false, null, lang));
    return { ok: false, error: err.message, raw: err.message };
  }

  let refundLine = null;
  if (Number(res.refundedPoints) > 0) {
    refundLine = t(lang, 'refunded_points_line', { amt: Number(res.refundedPoints).toLocaleString(), bal: Number(res.pointsBalance || 0).toLocaleString() });
  } else if (Number(res.refundedCents) > 0) {
    refundLine = t(lang, 'refunded_line', { amt: escapeHtml(centsToUsdString(res.refundedCents)), bal: escapeHtml(centsToUsdString(res.balanceCents || 0)) });
  }
  const heading =
    statusNum === ActivationSetStatus.CANCEL
      ? t(lang, 'act_cancelled')
      : statusNum === ActivationSetStatus.COMPLETE
        ? t(lang, 'act_completed')
        : t(lang, 'act_next_requested');
  const text = [
    heading,
    '',
    t(lang, 'phone_label', { phone: escapeHtml(String(orderRow.phoneNumber).replace(/^\+/, '')) }),
    t(lang, 'act_id_label', { id: escapeHtml(activationId) }),
    ...(refundLine ? ['', refundLine] : []),
  ].join('\n');
  const kb =
    statusNum === ActivationSetStatus.REQUEST_MORE_SMS
      ? buildActivationControlKeyboard(activationId, orderRow.serviceCode || '', orderRow.countryId || '', lang)
      : buildMainMenuKeyboard(false, null, lang);
  await show(chatId, editMessageId, text, kb);
  return { ok: true, ...res };
}

export async function runOrdersListAction(chatId, userId, editMessageId, lang = 'en') {
  let recent;
  try {
    recent = (await fetchOrders(userId)).slice(0, 10);
  } catch (err) {
    await showError(chatId, editMessageId, err, lang);
    return;
  }
  if (recent.length === 0) {
    await show(chatId, editMessageId, t(lang, 'orders_empty'), buildMainMenuKeyboard(false, null, lang));
    return;
  }
  await show(chatId, editMessageId, [t(lang, 'orders_title'), '', t(lang, 'orders_hint')].join('\n'), buildOrdersListKeyboard(recent, lang));
}

// One purchase at a time per user in this isolate: a double-tapped button is answered with
// "already in progress" instead of a second order. (The server also serializes per user.)
/**
 * Double-tap guard: a DB-backed per-user lock (works across isolates), so two quick "Buy" taps
 * can't buy two numbers. The server additionally serializes purchases per user.
 */
export async function runBuyNumberAction(args) {
  return await withUserLock(
    Number(args.userId),
    'buy_number',
    () => runBuyNumberActionUnlocked(args),
    async () => {
      try {
        await sendHtml(args.chatId, t(args.lang, 'act_purchase_in_progress'));
      } catch {
        /* ignore */
      }
    },
  );
}

