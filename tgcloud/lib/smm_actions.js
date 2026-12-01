import { setUserState, clearUserState } from './store/settings.js';
import { formatMoneyCents, formatMoneyUsd, normalizeCurrency } from './store/money.js';
import { withUserLock } from './store/access.js';
import { apiGet, apiPost, qs, getMe, apiErrorText } from './server_api.js';
import { escapeHtml, sendHtml, editHtml } from './ui.js';
import { t } from './i18n.js';

/**
 * Social-media services in chat. Catalog, prices, purchases, status, refills/cancels and refunds
 * all live on the main Gelim server; this module renders screens and forwards choices.
 * `serviceId` in callbacks and UI state is the server's catalog item id (`itemId`).
 */
const SMM_PAGE_SIZE = 8;

function truncate(str, maxLen = 46) {
  const s = String(str || '').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

/** Platform label in the user's language (static label → server label → id). */
function platformLabel(p, lang) {
  const key = `smm_plat_${p.id}`;
  const s = t(lang, key);
  return s === key ? p.label || p.labelEn || p.id : s;
}

const PLATFORM_EMOJI = { telegram: '✈️', instagram: '📸', tiktok: '🎵', youtube: '▶️', twitter: '𝕏', facebook: '📘', other: '🌐' };
function platformEmoji(id) {
  return PLATFORM_EMOJI[id] || '🌐';
}

/** Provider status ("Pending", "In progress", …) localized for display; unknown values pass through. */
function statusLabel(status, lang) {
  const key = `smm_status_${String(status || '').trim().toLowerCase().replace(/[\s-]+/g, '_')}`;
  const s = t(lang, key);
  return s === key ? String(status ?? '') : s;
}

/** "{n} pts" in the user's language. */
function ptsText(lang, n) {
  return t(lang, 'smm_pts', { n: Number(n || 0).toLocaleString() });
}

async function reply(chatId, editMessageId, text, kb) {
  if (editMessageId) {
    const edited = await editHtml(chatId, editMessageId, text, kb);
    if (edited !== null) return;
  }
  await sendHtml(chatId, text, kb);
}

async function replyError(chatId, editMessageId, err, lang) {
  await reply(chatId, editMessageId, `❌ ${escapeHtml(apiErrorText(err, lang, t))}`, {
    inline_keyboard: [[{ text: t(lang, 'smm_btn_smm_menu'), callback_data: 'menu:smm' }]],
  });
}

async function moneyCtx(userId) {
  const me = await getMe(userId);
  return {
    me,
    currency: normalizeCurrency(me?.user?.currency || 'USD'),
    afnRate: Number(me?.config?.afnPerUsd) || undefined,
    pointsPerUsd: Number(me?.config?.pointsPerUsd) || 100,
    wallet: me?.wallet || { balanceCents: 0, pointsBalance: 0 },
  };
}

// Same formulas as the server (server/routes/smm.ts) — display only; the server charges.
const orderCents = (ratePer1k, qty) => Math.max(1, Math.ceil((Number(ratePer1k) * qty) / 10));
const requiredPointsFor = (cents, pointsPerUsd) => Math.max(1, Math.ceil((Math.max(0, cents) / 100) * pointsPerUsd));

/** A service (catalog item) by id, normalized to the fields the chat screens use. */
async function getService(userId, itemId, lang) {
  const id = Number(itemId);
  if (!Number.isFinite(id) || id <= 0) return null;
  try {
    const { item } = await apiGet(userId, `/api/catalog/items/${id}${qs({ lang })}`);
    if (!item || item.type !== 'smm' || !item.inStock) return null;
    return {
      itemId: Number(item.id),
      name: item.title,
      category: item.group || '',
      platform: String(item.category || 'smm-other').replace(/^smm-/, ''),
      rateUsd: Number(item.retailUsd),
      minQty: Number(item.minQty || 10),
      maxQty: Number(item.maxQty || 100000),
      refill: Boolean(item.refill),
      cancel: Boolean(item.cancel),
    };
  } catch (err) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export async function runSmmMenuAction(chatId, userId, editMessageId = null, lang = 'en') {
  let ctx;
  let platforms;
  try {
    const [c, cat] = await Promise.all([moneyCtx(userId), apiGet(userId, `/api/smm/catalog${qs({ pageSize: 1, lang })}`)]);
    ctx = c;
    platforms = (cat.platforms || []).filter((p) => p.id !== 'all' && Number(p.count ?? 1) > 0);
    if (!cat.configured && !platforms.length) {
      await reply(chatId, editMessageId, t(lang, 'smm_not_configured'), {
        inline_keyboard: [[{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }]],
      });
      return;
    }
  } catch (err) {
    await replyError(chatId, editMessageId, err, lang);
    return;
  }

  const { currency, afnRate } = ctx;
  const curLabel = currency === 'AFN' ? t(lang, 'smm_cur_afn') : 'USD ($)';
  const text = [
    t(lang, 'smm_menu_title'),
    t(lang, 'smm_menu_intro'),
    '',
    `<blockquote>${t(lang, 'smm_menu_currency', { cur: escapeHtml(curLabel), rate: afnRate })}</blockquote>`,
    '',
    t(lang, 'smm_menu_choose'),
  ].join('\n');

  const rows = [];
  for (let i = 0; i < platforms.length; i += 2) {
    rows.push(
      platforms.slice(i, i + 2).map((p) => ({
        text: `${platformEmoji(p.id)} ${platformLabel(p, lang)}`,
        callback_data: `smm:plat:${p.id}:0`.slice(0, 64),
      }))
    );
  }
  rows.push([
    { text: t(lang, 'smm_btn_search'), callback_data: 'smm:search' },
    { text: t(lang, 'btn_smm_orders'), callback_data: 'smm:orders' },
  ]);
  rows.push([
    {
      text: currency === 'AFN' ? t(lang, 'smm_btn_switch_usd') : t(lang, 'smm_btn_switch_afn'),
      callback_data: `setcur:${currency === 'AFN' ? 'USD' : 'AFN'}:smm`,
    },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  await reply(chatId, editMessageId, text, { inline_keyboard: rows });
}

export async function runSmmPlatformServicesAction({
  chatId,
  userId,
  platform = 'telegram',
  query = '',
  page = 0,
  editMessageId = null,
  lang = 'en',
}) {
  let res;
  let ctx;
  try {
    [res, ctx] = await Promise.all([
      apiGet(
        userId,
        `/api/smm/catalog${qs({ platform: query ? 'all' : platform, query, page, pageSize: SMM_PAGE_SIZE, lang })}`
      ),
      moneyCtx(userId),
    ]);
  } catch (err) {
    await replyError(chatId, editMessageId, err, lang);
    return;
  }

  const platMeta = (res.platforms || []).find((p) => p.id === platform);
  const title = query
    ? `<b>${t(lang, 'smm_search_title', { query: escapeHtml(query) })}</b>`
    : platMeta
      ? `${platformEmoji(platMeta.id)} <b>${escapeHtml(platformLabel(platMeta, lang))}</b>`
      : t(lang, 'smm_services_title');

  const items = res.items || [];
  const total = Number(res.total || 0);
  const curPage = Number(res.page || 0);
  const totalPages = Number(res.totalPages || 1);

  const lines = [
    title,
    t(lang, 'smm_found', { total: total.toLocaleString(), page: curPage + 1, pages: totalPages }),
    '',
    items.length ? t(lang, 'smm_pick_service') : t(lang, 'smm_no_results'),
  ];

  const rows = items.map((item) => [
    {
      text: `${truncate(item.title, 38)} — ${formatMoneyUsd(item.retailRatePer1000, ctx.currency, ctx.afnRate, lang)}/1K`,
      callback_data: `smm:svc:${item.itemId}`,
    },
  ]);

  if (totalPages > 1 && !query) {
    const nav = [];
    if (curPage > 0) nav.push({ text: t(lang, 'btn_prev'), callback_data: `smm:plat:${platform}:${curPage - 1}` });
    nav.push({ text: `${curPage + 1}/${totalPages}`, callback_data: 'noop' });
    if (curPage < totalPages - 1) nav.push({ text: t(lang, 'btn_next'), callback_data: `smm:plat:${platform}:${curPage + 1}` });
    rows.push(nav);
  }
  rows.push([
    { text: t(lang, 'smm_btn_search'), callback_data: 'smm:search' },
    { text: t(lang, 'smm_btn_platforms'), callback_data: 'menu:smm' },
  ]);

  await reply(chatId, editMessageId, lines.join('\n'), { inline_keyboard: rows });
}

export async function runSmmServiceDetailAction({ chatId, userId, serviceId, editMessageId = null, lang = 'en' }) {
  let svc;
  let ctx;
  try {
    [svc, ctx] = await Promise.all([getService(userId, serviceId, lang), moneyCtx(userId)]);
  } catch (err) {
    await replyError(chatId, editMessageId, err, lang);
    return;
  }
  if (!svc) {
    await sendHtml(chatId, t(lang, 'smm_service_not_found'), {
      inline_keyboard: [[{ text: t(lang, 'smm_btn_back'), callback_data: 'menu:smm' }]],
    });
    return;
  }

  const rateDisplay = formatMoneyUsd(svc.rateUsd, ctx.currency, ctx.afnRate, lang);
  const minCents = orderCents(svc.rateUsd, svc.minQty);
  const minPts = requiredPointsFor(minCents, ctx.pointsPerUsd);
  const minPriceDisplay = formatMoneyCents(minCents, ctx.currency, ctx.afnRate, lang);

  await setUserState(userId, { mode: 'smm_await_link', serviceId: svc.itemId });

  const badges = [];
  if (svc.refill) badges.push(t(lang, 'smm_badge_refill'));
  if (svc.cancel) badges.push(t(lang, 'smm_badge_cancel'));

  const text = [
    t(lang, 'smm_svc_title', { id: escapeHtml(svc.itemId) }),
    `<b>${escapeHtml(svc.name)}</b>`,
    `<i>${escapeHtml(svc.category)}</i>`,
    '',
    '<blockquote>' +
      [
        `💵 ${t(lang, 'smm_price_per_1k')}: <code>${escapeHtml(rateDisplay)}</code>`,
        `🔢 ${t(lang, 'smm_min_max')}: <code>${svc.minQty.toLocaleString()}</code> – <code>${svc.maxQty.toLocaleString()}</code>`,
        `🏷 ${t(lang, 'smm_starts_at', { qty: svc.minQty.toLocaleString() })}: <code>${escapeHtml(minPriceDisplay)}</code> · <code>${escapeHtml(ptsText(lang, minPts))}</code>`,
        ...(badges.length ? [badges.join(' · ')] : []),
      ].join('\n') +
      '</blockquote>',
    '',
    t(lang, 'smm_step1_link'),
  ].join('\n');

  await reply(chatId, editMessageId, text, {
    inline_keyboard: [
      [{ text: t(lang, 'smm_btn_back_services'), callback_data: `smm:plat:${svc.platform}:0`.slice(0, 64) }],
      [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
    ],
  });
}

export async function runSmmPromptQuantityAction({ chatId, userId, serviceId, link, lang = 'en' }) {
  let svc;
  try {
    svc = await getService(userId, serviceId, lang);
  } catch (err) {
    await replyError(chatId, null, err, lang);
    return;
  }
  if (!svc) {
    await clearUserState(userId);
    await sendHtml(chatId, t(lang, 'smm_service_not_found'));
    return;
  }

  await setUserState(userId, { mode: 'smm_await_qty', serviceId: svc.itemId, link });

  const presets = [...new Set([svc.minQty, 500, 1000, 2500, 5000])]
    .filter((q) => q >= svc.minQty && q <= svc.maxQty)
    .slice(0, 4);
  const rows = [];
  if (presets.length > 0) {
    rows.push(presets.map((q) => ({ text: `${q.toLocaleString()}`, callback_data: `smm:qty:${svc.itemId}:${q}` })));
  }
  rows.push([{ text: t(lang, 'smm_btn_cancel'), callback_data: 'menu:smm' }]);

  await sendHtml(
    chatId,
    [
      `<b>${escapeHtml(svc.name)}</b>`,
      `<blockquote>🔗 <code>${escapeHtml(link)}</code></blockquote>`,
      '',
      t(lang, 'smm_step2_qty', { min: svc.minQty.toLocaleString(), max: svc.maxQty.toLocaleString() }),
    ].join('\n'),
    { inline_keyboard: rows }
  );
}

export async function runSmmCheckoutAction({ chatId, userId, serviceId, link, quantity, editMessageId = null, lang = 'en' }) {
  let svc;
  let ctx;
  try {
    [svc, ctx] = await Promise.all([getService(userId, serviceId, lang), moneyCtx(userId)]);
  } catch (err) {
    await replyError(chatId, editMessageId, err, lang);
    return;
  }
  if (!svc) {
    await sendHtml(chatId, t(lang, 'smm_service_not_found'));
    return;
  }

  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty < svc.minQty || qty > svc.maxQty) {
    await sendHtml(chatId, t(lang, 'smm_qty_range', { min: svc.minQty.toLocaleString(), max: svc.maxQty.toLocaleString() }));
    return;
  }

  const cents = orderCents(svc.rateUsd, qty);
  const requiredPoints = requiredPointsFor(cents, ctx.pointsPerUsd);

  // Pending order kept in UI state so callback buttons stay short (<64 bytes).
  await setUserState(userId, { mode: 'smm_confirm', serviceId: svc.itemId, link, quantity: qty });

  const priceDisplay = formatMoneyCents(cents, ctx.currency, ctx.afnRate, lang);
  const balDisplay = formatMoneyCents(ctx.wallet.balanceCents, ctx.currency, ctx.afnRate, lang);
  const ptsBal = Number(ctx.wallet.pointsBalance || 0);
  const canWallet = ctx.wallet.balanceCents >= cents;
  const canPoints = ptsBal >= requiredPoints;

  const text = [
    t(lang, 'smm_confirm_title'),
    '',
    '<blockquote>' +
      [
        `📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(svc.name)}</b>`,
        `🔗 ${t(lang, 'smm_label_link')}: <code>${escapeHtml(link)}</code>`,
        `🔢 ${t(lang, 'smm_label_qty')}: <code>${qty.toLocaleString()}</code>`,
      ].join('\n') +
      '</blockquote>',
    '<blockquote>' +
      [
        `💵 ${t(lang, 'smm_label_total')}: <b><code>${escapeHtml(priceDisplay)}</code></b>`,
        `⭐ ${t(lang, 'smm_label_points_price')}: <code>${escapeHtml(ptsText(lang, requiredPoints))}</code>`,
        `💰 ${t(lang, 'smm_label_wallet')}: <code>${escapeHtml(balDisplay)}</code> · <code>${escapeHtml(ptsText(lang, ptsBal))}</code>`,
      ].join('\n') +
      '</blockquote>',
    '',
    t(lang, 'smm_choose_pay'),
  ].join('\n');

  const rows = [];
  rows.push(
    canWallet
      ? [{ text: t(lang, 'smm_btn_pay_wallet', { price: priceDisplay }), callback_data: 'smm:pay:wallet' }]
      : [{ text: t(lang, 'smm_btn_topup'), callback_data: 'menu:topup' }]
  );
  rows.push(
    canPoints
      ? [{ text: t(lang, 'smm_btn_pay_points', { pts: ptsText(lang, requiredPoints) }), callback_data: 'smm:pay:points' }]
      : [
          {
            text: t(lang, 'smm_btn_points_short', { have: ptsBal.toLocaleString(), need: requiredPoints.toLocaleString() }),
            callback_data: 'menu:referral',
          },
        ]
  );
  rows.push([{ text: t(lang, 'smm_btn_cancel'), callback_data: 'menu:smm' }]);

  await reply(chatId, editMessageId, text, { inline_keyboard: rows });
}

async function runPlaceSmmOrderActionUnlocked({
  chatId,
  userId,
  serviceId,
  link,
  quantity,
  paymentMethod = 'wallet',
  editMessageId = null,
  lang = 'en',
}) {
  const isPoints = paymentMethod === 'points';
  const qty = Math.round(Number(quantity));

  let order;
  try {
    order = await apiPost(userId, '/api/smm/buy', {
      itemId: Number(serviceId),
      link,
      quantity: qty,
      paymentMethod: isPoints ? 'points' : 'wallet',
    });
  } catch (err) {
    if (err?.code === 'INSUFFICIENT_POINTS') {
      let need = '';
      try {
        const [svc, ctx] = await Promise.all([getService(userId, serviceId, lang), moneyCtx(userId)]);
        if (svc) need = requiredPointsFor(orderCents(svc.rateUsd, qty), ctx.pointsPerUsd).toLocaleString();
      } catch {
        /* amount is cosmetic */
      }
      await reply(chatId, editMessageId, t(lang, 'smm_insufficient_points', { pts: need }), {
        inline_keyboard: [
          [{ text: t(lang, 'btn_referral'), callback_data: 'menu:referral' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      });
      return;
    }
    if (err?.code === 'INSUFFICIENT_BALANCE') {
      let amount = '';
      try {
        const [svc, ctx] = await Promise.all([getService(userId, serviceId, lang), moneyCtx(userId)]);
        if (svc) amount = formatMoneyCents(orderCents(svc.rateUsd, qty), ctx.currency, ctx.afnRate, lang);
      } catch {
        /* amount is cosmetic */
      }
      await reply(chatId, editMessageId, t(lang, 'smm_insufficient_wallet', { amount: escapeHtml(amount) }), {
        inline_keyboard: [
          [{ text: t(lang, 'btn_topup'), callback_data: 'menu:topup' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      });
      return;
    }
    // Provider rejections / network errors are refunded by the server before it answers.
    const errMsg = [
      t(lang, 'smm_order_failed_title'),
      `<blockquote><code>${escapeHtml(apiErrorText(err, lang, t))}</code></blockquote>`,
    ].join('\n');
    await reply(chatId, editMessageId, errMsg, {
      inline_keyboard: [[{ text: t(lang, 'smm_btn_smm_menu'), callback_data: 'menu:smm' }]],
    });
    return;
  }

  await clearUserState(userId);

  let paidAmount;
  if (isPoints) {
    paidAmount = ptsText(lang, order.pointsSpent);
  } else {
    let currency = 'USD';
    let afnRate;
    try {
      const ctx = await moneyCtx(userId);
      currency = ctx.currency;
      afnRate = ctx.afnRate;
    } catch {
      /* show USD */
    }
    paidAmount = formatMoneyCents(order.retailCents, currency, afnRate, lang);
  }
  const name = (order.title && order.title[lang]) || (lang === 'fa' ? order.serviceNameFa : order.serviceNameEn) || order.serviceNameEn;

  const text = [
    t(lang, 'smm_order_placed_title'),
    '',
    '<blockquote>' +
      [
        `🆔 ${t(lang, 'smm_label_order_id')}: <code>#${escapeHtml(order.providerOrderId)}</code>`,
        `📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(name)}</b>`,
        `🔗 <code>${escapeHtml(link)}</code>`,
        `🔢 ${t(lang, 'smm_label_qty')}: <code>${qty.toLocaleString()}</code>`,
        `💳 ${t(lang, 'smm_paid')}: <code>${escapeHtml(paidAmount)}</code>`,
        `📊 ${t(lang, 'smm_label_status')}: <b>${escapeHtml(statusLabel(order.status || 'Pending', lang))}</b>`,
      ].join('\n') +
      '</blockquote>',
  ].join('\n');

  await reply(chatId, editMessageId, text, buildSmmOrderControlKeyboard(order.providerOrderId, order.refillAllowed, order.cancelAllowed, lang));
}

export function buildSmmOrderControlKeyboard(providerOrderId, refillAllowed, cancelAllowed, lang = 'en') {
  const rows = [[{ text: t(lang, 'smm_btn_check_status'), callback_data: `smm:chk:${providerOrderId}` }]];
  const actions = [];
  if (refillAllowed) actions.push({ text: t(lang, 'smm_btn_refill'), callback_data: `smm:refill:${providerOrderId}` });
  if (cancelAllowed) actions.push({ text: t(lang, 'smm_btn_cancel_order'), callback_data: `smm:cancel:${providerOrderId}` });
  if (actions.length) rows.push(actions);
  rows.push([
    { text: t(lang, 'btn_smm_orders'), callback_data: 'smm:orders' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

const orderTitle = (o, lang) =>
  (o.title && o.title[lang]) || (lang === 'fa' && o.serviceNameFa ? o.serviceNameFa : o.serviceNameEn) || '';

export async function runSmmOrdersListAction(chatId, userId, editMessageId = null, lang = 'en') {
  let rows;
  try {
    rows = ((await apiGet(userId, '/api/bootstrap')).smmOrders || []).slice(0, 10);
  } catch (err) {
    await replyError(chatId, editMessageId, err, lang);
    return;
  }
  if (!rows.length) {
    await reply(chatId, editMessageId, `${t(lang, 'smm_orders_title')}\n\n${t(lang, 'smm_orders_empty')}`, {
      inline_keyboard: [
        [{ text: t(lang, 'smm_btn_browse'), callback_data: 'menu:smm' }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    });
    return;
  }

  const kbRows = rows.map((o) => [
    {
      text: `#${o.providerOrderId} · ${statusLabel(o.status, lang)} · ${truncate(orderTitle(o, lang), 28)}`,
      callback_data: `smm:chk:${o.providerOrderId}`,
    },
  ]);
  kbRows.push([
    { text: t(lang, 'smm_btn_new_order'), callback_data: 'menu:smm' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  await reply(chatId, editMessageId, `${t(lang, 'smm_orders_title')}\n\n${t(lang, 'smm_orders_hint')}`, { inline_keyboard: kbRows });
}

/**
 * Live status from the server (which also refunds cancelled orders). `isOwner` is accepted for
 * call compatibility and ignored: a user can only see their own orders.
 */
export async function runCheckSmmOrderAction(chatId, userId, providerOrderId, editMessageId = null, lang = 'en', isOwner = false) {
  void isOwner;
  const id = String(providerOrderId);
  let orderRow;
  let live = null;
  try {
    const [boot, st] = await Promise.all([
      apiGet(userId, '/api/bootstrap'),
      apiPost(userId, '/api/smm/status', { providerOrderId: id }).catch((err) => {
        if (err?.status === 404) throw err;
        return null; // provider hiccup: show the stored status
      }),
    ]);
    orderRow = (boot.smmOrders || []).find((o) => String(o.providerOrderId) === id) || null;
    live = st;
  } catch (err) {
    if (err?.status !== 404) {
      await replyError(chatId, editMessageId, err, lang);
      return null;
    }
    orderRow = null;
  }
  if (!orderRow && !live) {
    await reply(chatId, editMessageId, t(lang, 'smm_order_not_found'));
    return null;
  }

  const statusText = live?.status ?? orderRow?.status ?? '';
  const startCount = live ? live.startCount : orderRow?.startCount;
  const remains = live ? live.remains : orderRow?.remains;

  let refundNote = null;
  if (live?.refundedPoints > 0) {
    refundNote = t(lang, 'smm_auto_refunded', { amount: escapeHtml(ptsText(lang, live.refundedPoints)) });
  } else if (live?.refundedCents > 0) {
    let currency = 'USD';
    let afnRate;
    try {
      const ctx = await moneyCtx(userId);
      currency = ctx.currency;
      afnRate = ctx.afnRate;
    } catch {
      /* USD */
    }
    refundNote = t(lang, 'smm_auto_refunded', { amount: escapeHtml(formatMoneyCents(live.refundedCents, currency, afnRate, lang)) });
  }

  const nowUtc = new Date().toISOString().slice(11, 19);
  const text = [
    t(lang, 'smm_order_status_title', { id: escapeHtml(id) }),
    '',
    '<blockquote>' +
      [
        ...(orderRow ? [`📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(orderTitle(orderRow, lang))}</b>`] : []),
        ...(orderRow ? [`🔗 <code>${escapeHtml(orderRow.link)}</code>`] : []),
        ...(orderRow ? [`🔢 ${t(lang, 'smm_label_qty')}: <code>${Number(orderRow.quantity).toLocaleString()}</code>`] : []),
        `📊 ${t(lang, 'smm_label_status')}: <b>${escapeHtml(statusLabel(statusText, lang))}</b>`,
        ...(startCount !== null && startCount !== undefined ? [`▶️ ${t(lang, 'smm_label_start_count')}: <code>${escapeHtml(startCount)}</code>`] : []),
        ...(remains !== null && remains !== undefined ? [`⏳ ${t(lang, 'smm_label_remains')}: <code>${escapeHtml(remains)}</code>`] : []),
        ...(refundNote ? [refundNote] : []),
      ].join('\n') +
      '</blockquote>',
    t(lang, 'smm_updated_at', { time: nowUtc }),
  ].join('\n');

  await reply(chatId, editMessageId, text, buildSmmOrderControlKeyboard(id, orderRow?.refillAllowed, orderRow?.cancelAllowed, lang));
  return { status: statusText };
}

/**
 * Refill / cancel through the server (`POST /api/smm/manage`). Returns `{ ok, text }` for the
 * callback toast; on a successful cancel the status card is refreshed.
 */
export async function runSmmManageAction({ chatId, userId, providerOrderId, action, editMessageId = null, lang = 'en' }) {
  const act = action === 'cancel' ? 'cancel' : 'refill';
  try {
    const res = await apiPost(userId, '/api/smm/manage', { providerOrderId: String(providerOrderId), action: act });
    if (act === 'cancel') {
      await runCheckSmmOrderAction(chatId, userId, providerOrderId, editMessageId, lang);
      return { ok: true, text: t(lang, 'bot_toast_cancel_requested') };
    }
    return { ok: true, text: t(lang, 'bot_toast_refill', { id: res?.refillId ?? '' }) };
  } catch (err) {
    const fallback = t(lang, act === 'cancel' ? 'bot_toast_cancel_failed' : 'bot_toast_refill_failed');
    return { ok: false, text: String(apiErrorText(err, lang, t) || fallback).slice(0, 190) };
  }
}

// One purchase at a time per user: a double-tapped button cannot place two orders.
export async function runPlaceSmmOrderAction(args) {
  return await withUserLock(
    args.userId,
    'purchase',
    () => runPlaceSmmOrderActionUnlocked(args),
    async () => {
      try {
        await sendHtml(args.chatId, t(args.lang, 'smm_busy'));
      } catch {
        // ignore
      }
    }
  );
}
