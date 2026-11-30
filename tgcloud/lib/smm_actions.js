import {
  SMM_PLATFORMS,
  applySmmMarkup,
  calculateSmmOrderPricing,
  localizeSmmService,
  createProSmmClient,
  syncSmmCatalog,
  getSmmServiceById,
  querySmmServices,
} from './prosmm.js';
import {
  getProSmmApiKey,
  getSmmMarkupPercent,
  getUserCurrency,
  getAfnPerUsd,
  formatMoneyCents,
  formatMoneyUsd,
  getWallet,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  calculateSmmRequiredPoints,
  saveSmmOrder,
  updateSmmOrderStatus,
  getSmmOrderByProviderId,
  getRecentSmmOrders,
  setUserState,
  clearUserState,
  withUserLock,
} from './store.js';
import { escapeHtml, sendHtml, editHtml } from './ui.js';
import { refundSmmIfEligible } from './order_refunds.js';
import { t } from './i18n.js';

const SMM_PAGE_SIZE = 8;

function truncate(str, maxLen = 46) {
  const s = String(str || '').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

/** Platform label in the user's language (falls back to the English label). */
function platformLabel(p, lang) {
  const key = `smm_plat_${p.id}`;
  const s = t(lang, key);
  return s === key ? p.labelEn : s;
}

/** Provider status ("Pending", "In progress", …) localized for display; unknown values pass through. */
function statusLabel(status, lang) {
  const key = `smm_status_${String(status || '').trim().toLowerCase().replace(/[\s-]+/g, '_')}`;
  const s = t(lang, key);
  return s === key ? String(status ?? '') : s;
}

/** Catalog/order data only has Fa + En fields: Persian for fa, English for everyone else. */
function pickFaEn(lang, fa, en) {
  return lang === 'fa' && fa ? fa : en;
}

/** "{n} pts" in the user's language. */
function ptsText(lang, n) {
  return t(lang, 'smm_pts', { n: Number(n || 0).toLocaleString() });
}

export async function runSmmMenuAction(chatId, userId, editMessageId = null, lang = 'en') {
  const [currency, afnRate, markup] = await Promise.all([
    getUserCurrency(userId),
    getAfnPerUsd(),
    getSmmMarkupPercent(),
  ]);

  // Lazy-sync catalog if empty
  await syncSmmCatalog({ force: false }).catch(() => null);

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
  for (let i = 0; i < SMM_PLATFORMS.length; i += 2) {
    const pair = SMM_PLATFORMS.slice(i, i + 2).map((p) => ({
      text: `${p.emoji} ${platformLabel(p, lang)}`,
      callback_data: `smm:plat:${p.id}:0`,
    }));
    rows.push(pair);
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

  const kb = { inline_keyboard: rows };
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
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
  await syncSmmCatalog({ force: false }).catch(() => null);

  const [res, markup, currency, afnRate] = await Promise.all([
    querySmmServices({ platform: query ? 'all' : platform, query, page, pageSize: SMM_PAGE_SIZE }),
    getSmmMarkupPercent(),
    getUserCurrency(userId),
    getAfnPerUsd(),
  ]);

  const platMeta = SMM_PLATFORMS.find((p) => p.id === platform);
  const title = query
    ? `<b>${t(lang, 'smm_search_title', { query: escapeHtml(query) })}</b>`
    : platMeta
      ? `${platMeta.emoji} <b>${escapeHtml(platformLabel(platMeta, lang))}</b>`
      : t(lang, 'smm_services_title');

  const lines = [
    title,
    t(lang, 'smm_found', {
      total: res.total.toLocaleString(),
      page: res.page + 1,
      pages: res.totalPages,
    }),
    '',
    res.items.length ? t(lang, 'smm_pick_service') : t(lang, 'smm_no_results'),
  ];

  const rows = [];
  for (const item of res.items) {
    const loc = localizeSmmService(item, lang);
    const retailPer1k = applySmmMarkup(item.rateUsd, markup);
    const priceStr = formatMoneyUsd(retailPer1k, currency, afnRate, lang);
    rows.push([
      {
        text: `${truncate(loc.name, 38)} — ${priceStr}/1K`,
        callback_data: `smm:svc:${item.serviceId}`,
      },
    ]);
  }

  if (res.totalPages > 1 && !query) {
    const nav = [];
    if (res.page > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `smm:plat:${platform}:${res.page - 1}` });
    }
    nav.push({ text: `${res.page + 1}/${res.totalPages}`, callback_data: 'noop' });
    if (res.page < res.totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `smm:plat:${platform}:${res.page + 1}` });
    }
    rows.push(nav);
  }

  rows.push([
    { text: t(lang, 'smm_btn_search'), callback_data: 'smm:search' },
    { text: t(lang, 'smm_btn_platforms'), callback_data: 'menu:smm' },
  ]);

  const kb = { inline_keyboard: rows };
  const text = lines.join('\n');
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runSmmServiceDetailAction({
  chatId,
  userId,
  serviceId,
  editMessageId = null,
  lang = 'en',
}) {
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await sendHtml(
      chatId,
      t(lang, 'smm_service_not_found'),
      { inline_keyboard: [[{ text: t(lang, 'smm_btn_back'), callback_data: 'menu:smm' }]] }
    );
    return;
  }

  const [markup, currency, afnRate, wallet] = await Promise.all([
    getSmmMarkupPercent(),
    getUserCurrency(userId),
    getAfnPerUsd(),
    getWallet(userId),
  ]);

  const loc = localizeSmmService(svc, lang);
  const retailPer1k = applySmmMarkup(svc.rateUsd, markup);
  const rateDisplay = formatMoneyUsd(retailPer1k, currency, afnRate, lang);
  const minPricing = calculateSmmOrderPricing(svc.rateUsd, svc.minQty, markup);
  const minPts = await calculateSmmRequiredPoints(minPricing.retailCents);
  const minPriceDisplay = formatMoneyCents(minPricing.retailCents, currency, afnRate, lang);

  await setUserState(userId, {
    mode: 'smm_await_link',
    serviceId: svc.serviceId,
  });

  const badges = [];
  if (svc.refill) badges.push(t(lang, 'smm_badge_refill'));
  if (svc.cancel) badges.push(t(lang, 'smm_badge_cancel'));

  const text = [
    t(lang, 'smm_svc_title', { id: escapeHtml(svc.serviceId) }),
    `<b>${escapeHtml(loc.name)}</b>`,
    `<i>${escapeHtml(loc.category)}</i>`,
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

  const kb = {
    inline_keyboard: [
      [{ text: t(lang, 'smm_btn_back_services'), callback_data: `smm:plat:${svc.platform}:0` }],
      [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
    ],
  };

  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runSmmPromptQuantityAction({ chatId, userId, serviceId, link, lang = 'en' }) {
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await clearUserState(userId);
    await sendHtml(chatId, t(lang, 'smm_service_not_found'));
    return;
  }

  await setUserState(userId, {
    mode: 'smm_await_qty',
    serviceId: svc.serviceId,
    link,
  });

  const loc = localizeSmmService(svc, lang);
  const presets = [...new Set([svc.minQty, 500, 1000, 2500, 5000])]
    .filter((q) => q >= svc.minQty && q <= svc.maxQty)
    .slice(0, 4);

  const rows = [];
  if (presets.length > 0) {
    rows.push(
      presets.map((q) => ({
        text: `${q.toLocaleString()}`,
        callback_data: `smm:qty:${svc.serviceId}:${q}`,
      }))
    );
  }
  rows.push([{ text: t(lang, 'smm_btn_cancel'), callback_data: 'menu:smm' }]);

  await sendHtml(
    chatId,
    [
      `<b>${escapeHtml(loc.name)}</b>`,
      `<blockquote>🔗 <code>${escapeHtml(link)}</code></blockquote>`,
      '',
      t(lang, 'smm_step2_qty', {
        min: svc.minQty.toLocaleString(),
        max: svc.maxQty.toLocaleString(),
      }),
    ].join('\n'),
    { inline_keyboard: rows }
  );
}

export async function runSmmCheckoutAction({
  chatId,
  userId,
  serviceId,
  link,
  quantity,
  editMessageId = null,
  lang = 'en',
}) {
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await sendHtml(chatId, t(lang, 'smm_service_not_found'));
    return;
  }

  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty < svc.minQty || qty > svc.maxQty) {
    await sendHtml(
      chatId,
      t(lang, 'smm_qty_range', {
        min: svc.minQty.toLocaleString(),
        max: svc.maxQty.toLocaleString(),
      })
    );
    return;
  }

  const [markup, currency, afnRate, wallet] = await Promise.all([
    getSmmMarkupPercent(),
    getUserCurrency(userId),
    getAfnPerUsd(),
    getWallet(userId),
  ]);

  const pricing = calculateSmmOrderPricing(svc.rateUsd, qty, markup);
  const requiredPoints = await calculateSmmRequiredPoints(pricing.retailCents);
  const loc = localizeSmmService(svc, lang);

  // Save pending order in user state so callback buttons stay short (<64 bytes)
  await setUserState(userId, {
    mode: 'smm_confirm',
    serviceId: svc.serviceId,
    link,
    quantity: qty,
  });

  const priceDisplay = formatMoneyCents(pricing.retailCents, currency, afnRate, lang);
  const balDisplay = formatMoneyCents(wallet.balanceCents, currency, afnRate, lang);
  const ptsBal = Number(wallet.pointsBalance || 0);
  const canWallet = wallet.balanceCents >= pricing.retailCents;
  const canPoints = ptsBal >= requiredPoints;

  const text = [
    t(lang, 'smm_confirm_title'),
    '',
    '<blockquote>' +
      [
        `📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(loc.name)}</b>`,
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
  if (canWallet) {
    rows.push([
      {
        text: t(lang, 'smm_btn_pay_wallet', { price: priceDisplay }),
        callback_data: 'smm:pay:wallet',
      },
    ]);
  } else {
    rows.push([
      {
        text: t(lang, 'smm_btn_topup'),
        callback_data: 'menu:topup',
      },
    ]);
  }

  if (canPoints) {
    rows.push([
      {
        text: t(lang, 'smm_btn_pay_points', { pts: ptsText(lang, requiredPoints) }),
        callback_data: 'smm:pay:points',
      },
    ]);
  } else {
    rows.push([
      {
        text: t(lang, 'smm_btn_points_short', {
          have: ptsBal.toLocaleString(),
          need: requiredPoints.toLocaleString(),
        }),
        callback_data: 'menu:referral',
      },
    ]);
  }

  rows.push([{ text: t(lang, 'smm_btn_cancel'), callback_data: 'menu:smm' }]);

  const kb = { inline_keyboard: rows };
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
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

  const apiKey = await getProSmmApiKey();
  if (!apiKey) {
    const msg = t(lang, 'smm_not_configured');
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return;
  }

  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    const msg = t(lang, 'smm_service_not_found');
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return;
  }

  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty < svc.minQty || qty > svc.maxQty) {
    const msg = t(lang, 'smm_qty_invalid', {
      min: svc.minQty.toLocaleString(),
      max: svc.maxQty.toLocaleString(),
    });
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return;
  }

  const [markup, currency, afnRate] = await Promise.all([
    getSmmMarkupPercent(),
    getUserCurrency(userId),
    getAfnPerUsd(),
  ]);

  const pricing = calculateSmmOrderPricing(svc.rateUsd, qty, markup);
  const loc = localizeSmmService(svc, lang);

  let requiredPoints = 0;
  let debit = null;

  if (isPoints) {
    requiredPoints = await calculateSmmRequiredPoints(pricing.retailCents);
    debit = await debitPointsAtomic({
      userId,
      amountPoints: requiredPoints,
      type: 'purchase',
      note: `SMM #${svc.serviceId} x${qty}`,
    });
    if (!debit.ok) {
      const msg = t(lang, 'smm_insufficient_points', { pts: requiredPoints.toLocaleString() });
      const kb = {
        inline_keyboard: [
          [{ text: t(lang, 'btn_referral'), callback_data: 'menu:referral' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      };
      if (editMessageId) await editHtml(chatId, editMessageId, msg, kb);
      else await sendHtml(chatId, msg, kb);
      return;
    }
  } else {
    debit = await debitWalletAtomic({
      userId,
      amountCents: pricing.retailCents,
      type: 'purchase',
      note: `SMM #${svc.serviceId} x${qty}`,
    });
    if (!debit.ok) {
      const msg = t(lang, 'smm_insufficient_wallet', {
        amount: escapeHtml(formatMoneyCents(pricing.retailCents, currency, afnRate, lang)),
      });
      const kb = {
        inline_keyboard: [
          [{ text: t(lang, 'btn_topup'), callback_data: 'menu:topup' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      };
      if (editMessageId) await editHtml(chatId, editMessageId, msg, kb);
      else await sendHtml(chatId, msg, kb);
      return;
    }
  }

  const refundOnFailure = async (reason) => {
    if (isPoints) {
      await creditPoints({
        userId,
        amountPoints: requiredPoints,
        type: 'refund',
        note: `SMM Auto-refund (${reason})`,
      });
    } else {
      await creditWallet({
        userId,
        amountCents: pricing.retailCents,
        type: 'refund',
        note: `SMM Auto-refund (${reason})`,
      });
    }
  };

  // Once the provider has accepted the order, a later failure (DB write, Telegram send)
  // must never refund the user — they will receive the service.
  let fulfilled = false;
  let refunded = false;
  let providerOrderId = null;
  try {
    const client = createProSmmClient(apiKey);
    const res = await client.addOrder({
      service: svc.serviceId,
      link,
      quantity: qty,
    });

    if (!res.ok || !res.orderId) {
      await refundOnFailure('provider_error');
      refunded = true;
      const errMsg = [
        t(lang, 'smm_order_failed_title'),
        `<blockquote><code>${escapeHtml(res.error || 'Provider error')}</code></blockquote>`,
        `♻️ ${t(lang, 'smm_refunded_auto')}`,
      ].join('\n');
      if (editMessageId) await editHtml(chatId, editMessageId, errMsg, { inline_keyboard: [[{ text: t(lang, 'smm_btn_smm_menu'), callback_data: 'menu:smm' }]] });
      else await sendHtml(chatId, errMsg);
      return;
    }

    fulfilled = true;
    providerOrderId = res.orderId;
    await clearUserState(userId);
    await saveSmmOrder({
      providerOrderId: res.orderId,
      serviceId: svc.serviceId,
      serviceNameEn: svc.nameEn,
      serviceNameFa: svc.nameFa,
      categoryEn: svc.categoryEn,
      categoryFa: svc.categoryFa,
      link,
      quantity: qty,
      userId,
      chatId,
      wholesaleCents: pricing.wholesaleCents,
      retailCents: isPoints ? 0 : pricing.retailCents,
      commissionCents: isPoints ? 0 : pricing.commissionCents,
      paymentMethod: isPoints ? 'points' : 'wallet',
      pointsSpent: isPoints ? requiredPoints : 0,
      refillAllowed: Boolean(svc.refill),
      cancelAllowed: Boolean(svc.cancel),
    });

    const paidAmount = isPoints
      ? ptsText(lang, requiredPoints)
      : formatMoneyCents(pricing.retailCents, currency, afnRate, lang);
    const paidLine = `💳 ${t(lang, 'smm_paid')}: <code>${escapeHtml(paidAmount)}</code>`;

    const text = [
      t(lang, 'smm_order_placed_title'),
      '',
      '<blockquote>' +
        [
          `🆔 ${t(lang, 'smm_label_order_id')}: <code>#${escapeHtml(res.orderId)}</code>`,
          `📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(loc.name)}</b>`,
          `🔗 <code>${escapeHtml(link)}</code>`,
          `🔢 ${t(lang, 'smm_label_qty')}: <code>${qty.toLocaleString()}</code>`,
          paidLine,
          `📊 ${t(lang, 'smm_label_status')}: <b>${escapeHtml(statusLabel('Pending', lang))}</b>`,
        ].join('\n') +
        '</blockquote>',
    ].join('\n');

    const kb = buildSmmOrderControlKeyboard(res.orderId, svc.refill, svc.cancel, lang);
    if (editMessageId) await editHtml(chatId, editMessageId, text, kb);
    else await sendHtml(chatId, text, kb);
  } catch (err) {
    if (refunded) {
      console.warn('SMM refund notice could not be delivered:', err && err.message);
      return;
    }
    if (fulfilled) {
      console.error('SMM order placed but post-processing failed (no refund issued)', {
        userId,
        providerOrderId,
        error: err && err.message,
      });
      return;
    }
    console.warn('SMM addOrder network error', { userId, serviceId: svc.serviceId, error: err && err.message });
    await refundOnFailure('network_error');
    const msg = [
      t(lang, 'smm_network_error_title'),
      `♻️ ${t(lang, 'smm_refunded_auto')}`,
    ].join('\n');
    try {
      if (editMessageId) await editHtml(chatId, editMessageId, msg);
      else await sendHtml(chatId, msg);
    } catch (sendErr) {
      console.warn('SMM refund notice could not be delivered:', sendErr && sendErr.message);
    }
  }
}

export function buildSmmOrderControlKeyboard(providerOrderId, refillAllowed, cancelAllowed, lang = 'en') {
  const rows = [
    [{ text: t(lang, 'smm_btn_check_status'), callback_data: `smm:chk:${providerOrderId}` }],
  ];
  const actions = [];
  if (refillAllowed) {
    actions.push({ text: t(lang, 'smm_btn_refill'), callback_data: `smm:refill:${providerOrderId}` });
  }
  if (cancelAllowed) {
    actions.push({ text: t(lang, 'smm_btn_cancel_order'), callback_data: `smm:cancel:${providerOrderId}` });
  }
  if (actions.length) rows.push(actions);
  rows.push([
    { text: t(lang, 'btn_smm_orders'), callback_data: 'smm:orders' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

export async function runSmmOrdersListAction(chatId, userId, editMessageId = null, lang = 'en') {
  const rows = await getRecentSmmOrders(userId, 10);
  if (!rows.length) {
    const msg = `${t(lang, 'smm_orders_title')}\n\n${t(lang, 'smm_orders_empty')}`;
    const kb = {
      inline_keyboard: [
        [{ text: t(lang, 'smm_btn_browse'), callback_data: 'menu:smm' }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
    if (editMessageId) await editHtml(chatId, editMessageId, msg, kb);
    else await sendHtml(chatId, msg, kb);
    return;
  }

  const kbRows = rows.map((o) => {
    const title = pickFaEn(lang, o.serviceNameFa, o.serviceNameEn);
    return [
      {
        text: `#${o.providerOrderId} · ${statusLabel(o.status, lang)} · ${truncate(title, 28)}`,
        callback_data: `smm:chk:${o.providerOrderId}`,
      },
    ];
  });
  kbRows.push([
    { text: t(lang, 'smm_btn_new_order'), callback_data: 'menu:smm' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  const text = `${t(lang, 'smm_orders_title')}\n\n${t(lang, 'smm_orders_hint')}`;

  if (editMessageId) await editHtml(chatId, editMessageId, text, { inline_keyboard: kbRows });
  else await sendHtml(chatId, text, { inline_keyboard: kbRows });
}

export async function runCheckSmmOrderAction(
  chatId,
  userId,
  providerOrderId,
  editMessageId = null,
  lang = 'en',
  isOwner = false
) {
  const orderRow = await getSmmOrderByProviderId(providerOrderId);
  if (!orderRow || (Number(orderRow.userId) !== Number(userId) && !isOwner)) {
    const msg = t(lang, 'smm_order_not_found');
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return null;
  }

  const apiKey = await getProSmmApiKey();
  let statusText = orderRow.status;
  let startCount = orderRow.startCount;
  let remains = orderRow.remains;
  let refundNote = null;

  if (apiKey) {
    try {
      const client = createProSmmClient(apiKey);
      const res = await client.getOrderStatus(providerOrderId);
      if (res.ok) {
        statusText = res.status;
        startCount = res.startCount;
        remains = res.remains;
        await updateSmmOrderStatus(providerOrderId, {
          status: statusText,
          startCount,
          remains,
        });

        // Auto-refund: cancelled -> full, partial -> undelivered part (idempotent)
        const refund = await refundSmmIfEligible(orderRow, statusText, remains);
        if (refund.refundedPoints > 0) {
          refundNote = t(lang, 'smm_auto_refunded', {
            amount: escapeHtml(ptsText(lang, refund.refundedPoints)),
          });
        } else if (refund.refundedCents > 0) {
          const [currency, afnRate] = await Promise.all([getUserCurrency(userId), getAfnPerUsd()]);
          const amt = escapeHtml(formatMoneyCents(refund.refundedCents, currency, afnRate, lang));
          refundNote = t(lang, 'smm_auto_refunded', { amount: amt });
        }
      }
    } catch {
      // Non-fatal: display cached status
    }
  }

  const title = pickFaEn(lang, orderRow.serviceNameFa, orderRow.serviceNameEn);
  const nowUtc = new Date().toISOString().slice(11, 19);
  const text = [
    t(lang, 'smm_order_status_title', { id: escapeHtml(providerOrderId) }),
    '',
    '<blockquote>' +
      [
        `📦 ${t(lang, 'smm_label_service')}: <b>${escapeHtml(title)}</b>`,
        `🔗 <code>${escapeHtml(orderRow.link)}</code>`,
        `🔢 ${t(lang, 'smm_label_qty')}: <code>${Number(orderRow.quantity).toLocaleString()}</code>`,
        `📊 ${t(lang, 'smm_label_status')}: <b>${escapeHtml(statusLabel(statusText, lang))}</b>`,
        ...(startCount !== null && startCount !== undefined ? [`▶️ ${t(lang, 'smm_label_start_count')}: <code>${escapeHtml(startCount)}</code>`] : []),
        ...(remains !== null && remains !== undefined ? [`⏳ ${t(lang, 'smm_label_remains')}: <code>${escapeHtml(remains)}</code>`] : []),
        ...(refundNote ? [refundNote] : []),
      ].join('\n') +
      '</blockquote>',
    t(lang, 'smm_updated_at', { time: nowUtc }),
  ].join('\n');

  const kb = buildSmmOrderControlKeyboard(
    providerOrderId,
    orderRow.refillAllowed,
    orderRow.cancelAllowed,
    lang
  );
  if (editMessageId) await editHtml(chatId, editMessageId, text, kb);
  else await sendHtml(chatId, text, kb);
  return { status: statusText };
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
