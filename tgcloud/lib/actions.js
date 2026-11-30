import { api } from 'sdk';
import {
  createProviderClient,
  ActivationSetStatus,
  applyMarkup,
  formatPrice,
} from './provider.js';
import {
  usdToCents,
  centsToUsdString,
  formatMoneyCents,
  getUserCurrency,
  getAfnPerUsd,
  getProSmmApiKey,
  getApiConfig,
  getMarkupPercent,
  getStarsPerUsd,
  getPayInfo,
  getWallet,
  creditWallet,
  debitWalletAtomic,
  creditPoints,
  debitPointsAtomic,
  calculateRequiredPoints,
  getReferralSummary,
  getRecentTransactions,
  saveOrder,
  updateOrderStatus,
  getOrderByActivationId,
  getRecentOrders,
  getPlatformStats,
  getAdminUsersPage,
  withUserLock,
} from './store.js';
import { createProSmmClient } from './prosmm.js';
import {
  ALL_COUNTRIES,
  POPULAR_COUNTRY_IDS,
  POPULAR_SERVICE_CODES,
  findService,
  findServiceName,
  findCountry,
  findCountryName,
  searchCountries,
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
import { refundActivationIfEligible } from './order_refunds.js';
import { sleep } from './timers.js';
import { t } from './i18n.js';

const POPULAR_RANK = new Map(POPULAR_COUNTRY_IDS.map((id, idx) => [id, idx]));
const POPULAR_SERVICE_RANK = new Map(POPULAR_SERVICE_CODES.map((code, idx) => [code, idx]));

async function getClientOrWarn(chatId, editMessageId, lang = 'en') {
  const { apiKey, baseUrl } = await getApiConfig();
  if (!apiKey) {
    const msg = t(lang, 'act_gateway_missing');
    if (editMessageId) {
      await editHtml(chatId, editMessageId, msg, buildMainMenuKeyboard(false, null, lang));
    } else {
      await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
    }
    return null;
  }
  return createProviderClient(apiKey, baseUrl);
}

export async function runWalletAction(chatId, userId, editMessageId = null, lang = 'en') {
  const [wallet, txs, currency, afnRate] = await Promise.all([
    getWallet(userId),
    getRecentTransactions(userId, 6),
    getUserCurrency(userId),
    getAfnPerUsd(),
  ]);

  const lines = [
    t(lang, 'wallet_title'),
    '',
    '<blockquote>' +
      [
        t(lang, 'wallet_avail', { bal: escapeHtml(formatMoneyCents(wallet.balanceCents, currency, afnRate, lang)) }),
        t(lang, 'points_line', { pts: Number(wallet.pointsBalance || 0).toLocaleString() }),
        t(lang, 'wallet_dep', { dep: escapeHtml(formatMoneyCents(wallet.totalDepositedCents, currency, afnRate, lang)) }),
        t(lang, 'wallet_spent', { spent: escapeHtml(formatMoneyCents(wallet.totalSpentCents, currency, afnRate, lang)) }),
      ].join('\n') +
      '</blockquote>',
  ];

  if (txs.length > 0) {
    lines.push('', t(lang, 'wallet_recent'));
    for (const tx of txs) {
      const sign = tx.amountCents >= 0 ? '+' : '-';
      const absAmt = formatMoneyCents(Math.abs(tx.amountCents), currency, afnRate, lang);
      const label = tx.note || tx.type;
      lines.push(`• <code>${sign}${escapeHtml(absAmt)}</code> — ${escapeHtml(label)}`);
    }
  } else {
    lines.push('', t(lang, 'wallet_empty'));
  }

  const text = lines.join('\n');
  const kb = buildWalletKeyboard(lang);
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runReferralAction(chatId, userId, editMessageId = null, lang = 'en') {
  const ref = await getReferralSummary(userId);
  const shareText = t(lang, 'act_share_text');
  const shareUrl = ref.inviteLink
    ? `https://t.me/share/url?url=${encodeURIComponent(ref.inviteLink)}&text=${encodeURIComponent(shareText)}`
    : null;

  const lines = [
    t(lang, 'ref_title'),
    t(lang, 'ref_subtitle'),
    '',
    '<blockquote>' +
      [
        t(lang, 'ref_points_bal', { pts: ref.pointsBalance.toLocaleString() }),
        t(lang, 'ref_invites', { n: ref.referralCount.toLocaleString() }),
        t(lang, 'ref_reward_each', { pts: ref.rewardPoints.toLocaleString() }),
        t(lang, 'ref_rate_line', { rate: ref.pointsPerUsd.toLocaleString() }),
      ].join('\n') +
      '</blockquote>',
    '',
    t(lang, 'ref_link_label'),
    ref.inviteLink ? `<code>${escapeHtml(ref.inviteLink)}</code>` : t(lang, 'act_link_unavailable'),
  ];

  const rows = [];
  if (shareUrl) {
    rows.push([{ text: t(lang, 'btn_share_invite'), url: shareUrl }]);
  }
  rows.push([
    { text: t(lang, 'btn_buy'), callback_data: 'menu:smart' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  const kb = { inline_keyboard: rows };
  const text = lines.join('\n');
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runTopUpMenuAction(chatId, editMessageId = null, lang = 'en') {
  const starsPerUsd = await getStarsPerUsd();
  const text = [
    t(lang, 'topup_title'),
    '',
    t(lang, 'topup_choose'),
    t(lang, 'topup_stars_desc', { rate: starsPerUsd }),
    t(lang, 'topup_crypto_desc'),
  ].join('\n');

  const kb = buildTopUpMenuKeyboard(lang);
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runStarsMenuAction(chatId, editMessageId = null, lang = 'en') {
  const starsPerUsd = await getStarsPerUsd();
  const text = [
    t(lang, 'stars_title'),
    '',
    t(lang, 'stars_rate', { rate: starsPerUsd }),
  ].join('\n');

  const kb = buildStarsAmountKeyboard(starsPerUsd, lang);
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runSendStarsInvoiceAction(
  chatId,
  userId,
  amountUsd,
  targetService = null,
  targetCountry = null,
  lang = 'en'
) {
  const usd = Number(amountUsd);
  if (!Number.isFinite(usd) || usd <= 0) return;

  const starsPerUsd = await getStarsPerUsd();
  const starAmount = Math.max(1, Math.round(usd * starsPerUsd));
  const amountCents = usdToCents(usd);

  const payload =
    targetService && targetCountry
      ? `svc:${userId}:${amountCents}:${targetService}:${targetCountry}`
      : `topup:${userId}:${amountCents}`;

  await api.sendInvoice({
    chat_id: chatId,
    title:
      targetService && targetCountry
        ? t(lang, 'pay_invoice_title_number', { svc: targetService.toUpperCase(), amt: `$${usd.toFixed(2)}` })
        : t(lang, 'pay_invoice_title_topup', { amt: `$${usd.toFixed(2)}` }),
    description:
      targetService && targetCountry
        ? t(lang, 'pay_invoice_desc_number', { amt: `$${usd.toFixed(2)} USD` })
        : t(lang, 'pay_invoice_desc_topup', { amt: `$${usd.toFixed(2)} USD` }),
    payload,
    provider_token: '',
    currency: 'XTR',
    prices: [{ label: `$${usd.toFixed(2)} USD`, amount: starAmount }],
  });
}

export async function runCryptoDepositPromptAction(chatId, editMessageId = null, lang = 'en') {
  const payInfo = await getPayInfo();
  const detailsBlock = payInfo ? escapeHtml(payInfo) : t(lang, 'crypto_not_set');

  const text = [
    t(lang, 'crypto_title'),
    '',
    t(lang, 'crypto_details_hdr'),
    detailsBlock,
    '',
    t(lang, 'crypto_steps'),
  ].join('\n');

  const kb = {
    inline_keyboard: [[{ text: t(lang, 'btn_back_topup'), callback_data: 'menu:topup' }]],
  };

  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runPlatformStatsAction(
  chatId,
  editMessageId = null,
  lang = 'en',
  balanceCents = null
) {
  const stats = await getPlatformStats();
  const markup = await getMarkupPercent();

  const text = [
    t(lang, 'act_stats_title'),
    '',
    '<blockquote>' +
      t(lang, 'act_stats_body', {
        users: stats.userCount,
        balances: escapeHtml(centsToUsdString(stats.totalUserBalancesCents)),
        deposits: escapeHtml(centsToUsdString(stats.totalDepositedCents)),
        points: stats.totalPointsBalance.toLocaleString(),
        earned: stats.totalPointsEarned.toLocaleString(),
        spent: stats.totalPointsSpent.toLocaleString(),
        referrals: stats.totalReferrals.toLocaleString(),
        orders: stats.totalOrders,
        active: stats.activeOrders,
        pointsOrders: stats.pointsOrders,
        revenue: escapeHtml(centsToUsdString(stats.totalRevenueCents)),
        cost: escapeHtml(centsToUsdString(stats.totalWholesaleCents)),
        markup,
        profit: escapeHtml(centsToUsdString(stats.totalCommissionCents)),
      }) +
      '</blockquote>',
  ].join('\n');

  const mainKb = buildMainMenuKeyboard(true, balanceCents, lang);
  const kb = {
    inline_keyboard: [
      [
        {
          text: t(lang, 'act_btn_users', { n: stats.userCount }),
          callback_data: 'act:users:0',
        },
      ],
      ...mainKb.inline_keyboard,
    ],
  };

  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runAdminUsersAction(chatId, page = 0, editMessageId = null, lang = 'en') {
  const { users, total, page: safePage, totalPages } = await getAdminUsersPage({
    page,
    pageSize: 8,
  });

  const header = t(lang, 'act_users_header', { total, page: safePage + 1, pages: totalPages });

  const lines = [header, ''];

  if (!users.length) {
    lines.push(t(lang, 'act_users_empty'));
  } else {
    const startIdx = safePage * 8;
    users.forEach((u, idx) => {
      const rank = startIdx + idx + 1;
      const roleTag =
        u.role === 'owner'
          ? t(lang, 'act_users_role_owner')
          : u.role === 'blocked'
            ? t(lang, 'act_users_role_blocked')
            : '';
      lines.push(
        `${rank}. <a href="tg://user?id=${u.userId}">${t(lang, 'act_users_link')}</a> <code>${u.userId}</code>${roleTag}`,
        t(lang, 'act_users_balances', {
          usd: escapeHtml(centsToUsdString(u.balanceCents)),
          pts: u.pointsBalance.toLocaleString(),
        }),
        t(lang, 'act_users_activity', {
          dep: escapeHtml(centsToUsdString(u.totalDepositedCents)),
          spent: escapeHtml(centsToUsdString(u.totalSpentCents)),
          orders: u.orderCount,
          invites: u.referralCount,
        }),
        ''
      );
    });
  }

  const rows = [];
  if (totalPages > 1) {
    const nav = [];
    if (safePage > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `act:users:${safePage - 1}` });
    }
    nav.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `act:users:${safePage + 1}` });
    }
    rows.push(nav);
  }
  rows.push([
    { text: t(lang, 'btn_refresh_prices'), callback_data: `act:users:${safePage}` },
    { text: t(lang, 'btn_stats'), callback_data: 'act:stats' },
  ]);
  rows.push([{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }]);

  const text = lines.join('\n').trim();
  const kb = { inline_keyboard: rows };
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runBalanceAction(
  chatId,
  editMessageId = null,
  lang = 'en',
  balanceCents = null
) {
  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return null;

  const kb = buildMainMenuKeyboard(true, balanceCents, lang);
  try {
    const [res, smmKey] = await Promise.all([client.getBalance(), getProSmmApiKey()]);
    let smmLine = null;
    if (smmKey) {
      try {
        const smmRes = await createProSmmClient(smmKey).getBalance();
        if (smmRes.ok) {
          smmLine = t(lang, 'act_smm_balance', { bal: escapeHtml(smmRes.balance) });
        } else {
          smmLine = `ProSMM: <code>${escapeHtml(smmRes.error)}</code>`;
        }
      } catch (e) {
        smmLine = `ProSMM: <code>${escapeHtml(e.message)}</code>`;
      }
    } else {
      smmLine = t(lang, 'act_smm_not_set');
    }

    const nowUtc = new Date().toISOString().slice(11, 19);
    const text = res.ok
      ? t(lang, 'act_balance_ok', { bal: escapeHtml(res.balance), smm: smmLine, time: nowUtc })
      : t(lang, 'act_balance_failed', { err: escapeHtml(res.error || res.raw), smm: smmLine });

    if (editMessageId) {
      await editHtml(chatId, editMessageId, text, kb);
    } else {
      await sendHtml(chatId, text, kb);
    }
    return res;
  } catch (err) {
    const text = t(lang, 'act_balance_net_err', { err: escapeHtml(err.message) });
    if (editMessageId) {
      await editHtml(chatId, editMessageId, text, kb);
    } else {
      await sendHtml(chatId, text, kb);
    }
    return null;
  }
}

export async function runCountryServicesAction({
  chatId,
  countryId,
  page = 0,
  editMessageId = null,
  serviceQuery = null,
  lang = 'en',
}) {
  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return;

  const markupPercent = await getMarkupPercent();
  let entries = [];
  let pricesLoaded = false;

  try {
    const priceRes = await client.getPrices(undefined, countryId);
    if (priceRes.ok) {
      entries = priceRes.entries;
      pricesLoaded = true;
    }
  } catch {
    // Non-fatal fallback
  }

  const items = [];
  const seen = new Set();
  const q = String(serviceQuery || '').trim().toLowerCase();

  for (const entry of entries) {
    const code = entry.service.toLowerCase();
    if (seen.has(code)) continue;
    seen.add(code);

    const known = findService(code);
    const name = known ? known.name : entry.service.toUpperCase();
    const emoji = known ? known.emoji : '📱';

    if (q && !name.toLowerCase().includes(q) && !code.includes(q)) {
      continue;
    }

    items.push({
      code: known ? known.code : entry.service,
      name,
      emoji,
      retailPrice: applyMarkup(entry.basePrice, markupPercent),
      phones: entry.phones,
      popRank: POPULAR_SERVICE_RANK.has(code) ? POPULAR_SERVICE_RANK.get(code) : 999,
    });
  }

  items.sort((a, b) => {
    if ((a.phones > 0) !== (b.phones > 0)) return a.phones > 0 ? -1 : 1;
    if (a.popRank !== b.popRank) return a.popRank - b.popRank;
    if (a.retailPrice !== null && b.retailPrice !== null && a.retailPrice !== b.retailPrice) {
      return a.retailPrice - b.retailPrice;
    }
    return a.name.localeCompare(b.name);
  });

  const totalPages = Math.max(1, Math.ceil(items.length / COUNTRIES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const pageItems = items.slice(
    safePage * COUNTRIES_PAGE_SIZE,
    (safePage + 1) * COUNTRIES_PAGE_SIZE
  );

  const countryLabel = escapeHtml(findCountryName(countryId, lang));
  const lines = [
    t(lang, 'step2_service'),
    t(lang, 'country_label', { country: countryLabel }),
  ];

  if (serviceQuery) {
    lines.push(t(lang, 'act_filter_line', { q: escapeHtml(serviceQuery), n: items.length }));
  } else if (pricesLoaded) {
    lines.push(t(lang, 'available_services', { n: items.length }));
  }

  lines.push(
    '',
    pageItems.length > 0 ? t(lang, 'tap_service_hint') : t(lang, 'no_services_found')
  );

  const kb = buildCountryServicesPriceKeyboard(countryId, pageItems, safePage, totalPages, lang);
  const text = lines.join('\n');

  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runServiceCountriesAction({
  chatId,
  serviceCode,
  page = 0,
  editMessageId = null,
  countryQuery = null,
  lang = 'en',
}) {
  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return;

  const markupPercent = await getMarkupPercent();
  let byCountry = new Map();
  let pricesLoaded = false;

  try {
    const priceRes = await client.getPrices(serviceCode);
    if (priceRes.ok && priceRes.byCountry.size > 0) {
      byCountry = priceRes.byCountry;
      pricesLoaded = true;
    }
  } catch {
    // Fall through to per-country fallback
  }

  if (byCountry.size === 0) {
    const probeIds = ['16', '187', '36', '43', '48', '78', '6', '4', '22', '73', '15', '117', '74', '62', '95'];
    const settled = await Promise.allSettled(
      probeIds.map(async (cid) => {
        const res = await client.getPrices(serviceCode, cid);
        if (!res.ok) return null;
        const item =
          res.byCountry.get(String(cid)) ||
          res.byService.get(serviceCode.toLowerCase()) ||
          res.entries[0] ||
          null;
        return item ? { cid: String(cid), item } : null;
      })
    );
    for (const r of settled) {
      if (r.status === 'fulfilled' && r.value) {
        byCountry.set(r.value.cid, r.value.item);
      }
    }
    if (byCountry.size > 0) pricesLoaded = true;
  }

  const baseCountries = countryQuery ? searchCountries(countryQuery, 100) : ALL_COUNTRIES;

  const merged = [];
  const seen = new Set();

  for (const c of baseCountries) {
    seen.add(c.id);
    const live = byCountry.get(c.id);
    const retailPrice = live ? applyMarkup(live.basePrice, markupPercent) : null;
    const phones = live ? live.phones : null;
    merged.push({
      id: c.id,
      name: c.name,
      flag: c.flag,
      retailPrice,
      phones,
      inStock: phones !== null ? phones > 0 : false,
      popRank: POPULAR_RANK.has(c.id) ? POPULAR_RANK.get(c.id) : 999,
    });
  }

  if (!countryQuery && pricesLoaded) {
    for (const [cid, live] of byCountry.entries()) {
      if (seen.has(cid)) continue;
      const known = findCountry(cid);
      merged.push({
        id: cid,
        name: known ? known.name : `Country #${cid}`,
        flag: known ? known.flag : '🌍',
        retailPrice: applyMarkup(live.basePrice, markupPercent),
        phones: live.phones,
        inStock: live.phones > 0,
        popRank: POPULAR_RANK.has(cid) ? POPULAR_RANK.get(cid) : 999,
      });
    }
  }

  let displayList = merged;
  if (pricesLoaded && !countryQuery) {
    const inStock = merged.filter((c) => c.inStock);
    if (inStock.length > 0) {
      displayList = inStock;
    }
  }

  displayList.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    if (a.popRank !== b.popRank) return a.popRank - b.popRank;
    if (a.retailPrice !== null && b.retailPrice !== null && a.retailPrice !== b.retailPrice) {
      return a.retailPrice - b.retailPrice;
    }
    return a.name.localeCompare(b.name);
  });

  const totalPages = Math.max(1, Math.ceil(displayList.length / COUNTRIES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const pageItems = displayList.slice(
    safePage * COUNTRIES_PAGE_SIZE,
    (safePage + 1) * COUNTRIES_PAGE_SIZE
  );

  const totalStock = displayList.reduce((sum, c) => sum + (c.phones || 0), 0);
  const serviceLabel = escapeHtml(findServiceName(serviceCode));

  const lines = [t(lang, 'act_pick_country_title'), t(lang, 'svc_label', { svc: serviceLabel })];

  if (countryQuery) {
    lines.push(t(lang, 'act_filter_line', { q: escapeHtml(countryQuery), n: displayList.length }));
  } else if (pricesLoaded) {
    lines.push(
      t(lang, 'act_countries_available', { n: displayList.length, stock: totalStock.toLocaleString() })
    );
  }

  lines.push('', pageItems.length > 0 ? t(lang, 'act_pick_country_hint') : t(lang, 'act_no_countries'));

  const kb = buildCountryPriceKeyboard(serviceCode, pageItems, safePage, totalPages, lang);
  const text = lines.join('\n');

  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

export async function runPricesAction(chatId, serviceCode, countryId, editMessageId = null, lang = 'en') {
  if (!countryId) {
    await runServiceCountriesAction({ chatId, serviceCode, page: 0, editMessageId, lang });
    return;
  }

  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return;

  const markupPercent = await getMarkupPercent();

  try {
    const res = await client.getPrices(serviceCode, countryId);
    const live = res.byCountry.get(String(countryId));

    if (!res.ok || !live) {
      const msg = [
        t(lang, 'act_price_unavailable_title'),
        '',
        t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
        t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
        t(lang, 'act_reason_line', { reason: escapeHtml(res.error || t(lang, 'act_no_stock')) }),
      ].join('\n');
      await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
      return;
    }

    const retailPrice = applyMarkup(live.basePrice, markupPercent);
    const text = [
      t(lang, 'act_price_title'),
      '',
      '<blockquote>' +
        [
          t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
          t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
          t(lang, 'price_label', { price: escapeHtml(formatPrice(retailPrice)) }),
          t(lang, 'act_stock_line', { n: escapeHtml(live.phones) }),
        ].join('\n') +
        '</blockquote>',
    ].join('\n');

    const kb = {
      inline_keyboard: [
        [
          {
            text: t(lang, 'act_btn_buy_now', { price: formatPrice(retailPrice) }),
            callback_data: `buy:${serviceCode}:${countryId}`,
          },
        ],
        [
          { text: t(lang, 'act_btn_all_countries'), callback_data: `svc:${serviceCode}` },
          { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
        ],
      ],
    };

    if (editMessageId) {
      await editHtml(chatId, editMessageId, text, kb);
    } else {
      await sendHtml(chatId, text, kb);
    }
  } catch (err) {
    await sendHtml(
      chatId,
      t(lang, 'act_prices_net_err', { err: escapeHtml(err.message) }),
      buildMainMenuKeyboard(false, null, lang)
    );
  }
}

async function runBuyNumberActionUnlocked({
  chatId,
  userId,
  serviceCode,
  countryId,
  maxPrice,
  paymentMethod = 'wallet',
  editMessageId,
  lang = 'en',
}) {
  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return;

  const isPoints = paymentMethod === 'points';
  const markupPercent = await getMarkupPercent();

  // 1. Fetch live wholesale price for exact billing & commission
  let live = null;
  try {
    const priceRes = await client.getPrices(serviceCode, countryId);
    live = priceRes.ok ? priceRes.byCountry.get(String(countryId)) : null;
  } catch {
    live = null;
  }

  if (!live || !Number.isFinite(live.basePrice)) {
    const msg = [
      t(lang, 'act_unavailable_title'),
      '',
      t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
      t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
      '',
      t(lang, 'act_unavailable_hint'),
    ].join('\n');
    const kb = {
      inline_keyboard: [
        [{ text: t(lang, 'btn_back_countries'), callback_data: `svc:${serviceCode}` }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
    if (editMessageId) {
      await editHtml(chatId, editMessageId, msg, kb);
    } else {
      await sendHtml(chatId, msg, kb);
    }
    return;
  }

  const wholesalePrice = live.basePrice;
  const retailPrice = applyMarkup(wholesalePrice, markupPercent);
  const wholesaleCents = usdToCents(wholesalePrice);
  const retailCents = Math.max(1, usdToCents(retailPrice));
  const commissionCents = Math.max(0, retailCents - wholesaleCents);

  // Check optional user maxPrice (retail)
  if (!isPoints && maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const maxRetailCents = usdToCents(maxPrice);
    if (maxRetailCents > 0 && retailCents > maxRetailCents) {
      const msg = [
        t(lang, 'act_max_price_title'),
        '',
        t(lang, 'act_max_price_current', { price: escapeHtml(centsToUsdString(retailCents)) }),
        t(lang, 'act_max_price_yours', { price: escapeHtml(centsToUsdString(maxRetailCents)) }),
      ].join('\n');
      await sendHtml(chatId, msg, buildMainMenuKeyboard(false, null, lang));
      return;
    }
  }

  // 2. Atomically deduct USD wallet OR Points BEFORE ordering from gateway
  let requiredPoints = 0;
  let debit = null;

  if (isPoints) {
    requiredPoints = await calculateRequiredPoints(serviceCode, retailCents);
    debit = await debitPointsAtomic({
      userId,
      amountPoints: requiredPoints,
      type: 'purchase',
      note: `${findServiceName(serviceCode)} (${findCountryName(countryId)})`,
    });

    if (!debit.ok) {
      const currentPts = debit.wallet ? Number(debit.wallet.pointsBalance || 0) : 0;
      const neededPts = Math.max(0, requiredPoints - currentPts);
      const msg = [
        t(lang, 'act_points_low_title'),
        '',
        t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
        t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
        '',
        '<blockquote>' +
          [
            t(lang, 'act_points_required', { pts: requiredPoints.toLocaleString() }),
            t(lang, 'act_points_yours', { pts: currentPts.toLocaleString() }),
            t(lang, 'act_points_needed', { pts: neededPts.toLocaleString() }),
          ].join('\n') +
          '</blockquote>',
        '',
        t(lang, 'act_points_hint'),
      ].join('\n');

      const kb = {
        inline_keyboard: [
          [{ text: t(lang, 'btn_referral'), callback_data: 'menu:referral' }],
          [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
        ],
      };
      if (editMessageId) {
        await editHtml(chatId, editMessageId, msg, kb);
      } else {
        await sendHtml(chatId, msg, kb);
      }
      return;
    }
  } else {
    debit = await debitWalletAtomic({
      userId,
      amountCents: retailCents,
      type: 'purchase',
      note: `${findServiceName(serviceCode)} (${findCountryName(countryId)})`,
    });

    if (!debit.ok) {
      const currentCents = debit.wallet ? debit.wallet.balanceCents : 0;
      const neededCents = Math.max(0, retailCents - currentCents);
      const msg = [
        t(lang, 'insufficient_title'),
        '',
        t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
        t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
        '',
        '<blockquote>' +
          [
            t(lang, 'price_label', { price: escapeHtml(centsToUsdString(retailCents)) }),
            t(lang, 'your_bal_label', { bal: escapeHtml(centsToUsdString(currentCents)) }),
            t(lang, 'needed_label', { need: escapeHtml(centsToUsdString(neededCents)) }),
          ].join('\n') +
          '</blockquote>',
        '',
        t(lang, 'topup_prompt'),
      ].join('\n');

      const kb = {
        inline_keyboard: [
          [{ text: t(lang, 'btn_topup'), callback_data: 'menu:topup' }],
          [{ text: t(lang, 'btn_back_countries'), callback_data: `pickctry:${countryId}` }],
        ],
      };
      if (editMessageId) {
        await editHtml(chatId, editMessageId, msg, kb);
      } else {
        await sendHtml(chatId, msg, kb);
      }
      return;
    }
  }

  const refundOnFailure = async (reasonTag) => {
    if (isPoints) {
      await creditPoints({
        userId,
        amountPoints: requiredPoints,
        type: 'refund',
        note: `Auto-refund (${reasonTag}): ${findServiceName(serviceCode)}`,
      });
    } else {
      await creditWallet({
        userId,
        amountCents: retailCents,
        type: 'refund',
        note: `Auto-refund (${reasonTag}): ${findServiceName(serviceCode)}`,
      });
    }
  };

  // 3. Call gateway API. ONLY the provider call may trigger a refund: once the provider has
  // issued a number, a later failure (DB write, Telegram send) must never refund the user.
  let res;
  try {
    res = await client.getNumber(serviceCode, countryId, wholesalePrice);
  } catch (err) {
    // 4b. Network error -> immediately refund user
    console.warn('getNumber network error', { userId, serviceCode, countryId, error: err && err.message });
    await refundOnFailure('network error');

    const refundNote = isPoints
      ? t(lang, 'act_refund_points', { pts: requiredPoints.toLocaleString() })
      : t(lang, 'act_refund_wallet', { amt: escapeHtml(centsToUsdString(retailCents)) });

    const errText = [
      t(lang, 'act_net_err_title'),
      t(lang, 'act_net_err_desc'),
      '',
      refundNote,
    ].join('\n');

    try {
      if (editMessageId) {
        await editHtml(chatId, editMessageId, errText, buildMainMenuKeyboard(false, null, lang));
      } else {
        await sendHtml(chatId, errText, buildMainMenuKeyboard(false, null, lang));
      }
    } catch (sendErr) {
      console.warn('Could not deliver refund notice:', sendErr && sendErr.message);
    }
    return;
  }

  {
    if (res.ok && res.activationId && res.phoneNumber) {
      try {
        await saveOrder({
        activationId: res.activationId,
        phoneNumber: res.phoneNumber,
        serviceCode,
        countryId,
        userId,
        chatId,
        wholesaleCents,
        retailCents: isPoints ? 0 : retailCents,
        commissionCents: isPoints ? 0 : commissionCents,
        paymentMethod: isPoints ? 'points' : 'wallet',
        pointsSpent: isPoints ? requiredPoints : 0,
        });
      } catch (err) {
        // Number is issued and paid for — do NOT refund. Log for manual reconciliation.
        console.error('CRITICAL: number issued but order not saved', {
          userId,
          activationId: res.activationId,
          phoneNumber: res.phoneNumber,
          serviceCode,
          countryId,
          retailCents,
          error: err && err.message,
        });
      }

      const phone = res.phoneNumber.replace(/^\+/, '');
      const paidLine = isPoints
        ? t(lang, 'paid_points_label', {
            paid: requiredPoints.toLocaleString(),
            left: Number(debit.wallet?.pointsBalance || 0).toLocaleString(),
          })
        : t(lang, 'paid_label', {
            paid: escapeHtml(centsToUsdString(retailCents)),
            left: escapeHtml(centsToUsdString(debit.wallet ? debit.wallet.balanceCents : 0)),
          });

      const text = [
        t(lang, 'activated_title'),
        '',
        t(lang, 'phone_label', { phone: escapeHtml(phone) }),
        paidLine,
        t(lang, 'act_id_label', { id: escapeHtml(res.activationId) }),
        t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
        t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
        '',
        `<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(countryId, lang)) })}</blockquote>`,
        '',
        t(lang, 'waiting_sms_hint'),
      ].join('\n');

      const kb = buildActivationControlKeyboard(res.activationId, serviceCode, countryId, lang);
      try {
        if (editMessageId) {
          await editHtml(chatId, editMessageId, text, kb);
        } else {
          await sendHtml(chatId, text, kb);
        }
      } catch (err) {
        console.warn('Number activated but confirmation could not be delivered', {
          userId,
          activationId: res.activationId,
          error: err && err.message,
        });
      }
      return;
    }

    // 4a. Gateway returned an error -> immediately refund user
    await refundOnFailure('unavailable');

    const refundNote = isPoints
      ? t(lang, 'act_refund_points', { pts: requiredPoints.toLocaleString() })
      : t(lang, 'act_refund_wallet', { amt: escapeHtml(centsToUsdString(retailCents)) });

    const errText = [
      t(lang, 'act_buy_failed_title'),
      '',
      t(lang, 'svc_label', { svc: escapeHtml(findServiceName(serviceCode)) }),
      t(lang, 'country_label', { country: escapeHtml(findCountryName(countryId, lang)) }),
      t(lang, 'act_reason_line', { reason: escapeHtml(res.error || t(lang, 'act_provider_error')) }),
      '',
      refundNote,
    ].join('\n');

    const kb = {
      inline_keyboard: [
        [{ text: t(lang, 'btn_back_countries'), callback_data: `svc:${serviceCode}` }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
    try {
      if (editMessageId) {
        await editHtml(chatId, editMessageId, errText, kb);
      } else {
        await sendHtml(chatId, errText, kb);
      }
    } catch (err) {
      console.warn('Could not deliver refund notice:', err && err.message);
    }
  }
}

// tgcloud has no setTimeout: sleep() is a no-op there, so the poll below degrades to quick re-checks.
function sleepMs(ms) {
  return sleep(ms);
}

export async function runCheckStatusAction(
  chatId,
  userId,
  activationId,
  editMessageId,
  lang = 'en',
  isOwner = false
) {
  const orderRow = await getOrderByActivationId(activationId);
  if (!orderRow || (Number(orderRow.userId) !== Number(userId) && !isOwner)) {
    const msg = t(lang, 'act_order_not_found');
    if (editMessageId) {
      await editHtml(chatId, editMessageId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    } else {
      await sendHtml(chatId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    }
    return null;
  }

  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return null;

  try {
    // Quick 3-step live poll (~6s total) so in-flight SMS codes arrive without repeated taps
    let res = await client.getStatus(activationId);
    for (let attempt = 0; attempt < 2 && res.ok && (res.state === 'WAIT_CODE' || res.state === 'WAIT_RESEND'); attempt++) {
      await sleepMs(3000);
      res = await client.getStatus(activationId);
    }

    const isNewCode = Boolean(res.ok && res.state === 'OK' && res.code && res.code !== orderRow.smsCode);
    if (res.ok) {
      await updateOrderStatus(activationId, res.state, res.code);
    }

    // Provider expired/cancelled the activation without delivering a code -> refund (idempotent).
    const refund = res.ok
      ? await refundActivationIfEligible(orderRow, res.state)
      : { refundedCents: 0, refundedPoints: 0 };
    let text = formatOrderStatusText(activationId, res, orderRow, lang);
    if (refund.refundedCents > 0) {
      text += `\n\n${t(lang, 'act_auto_refund_cents', { amt: escapeHtml(centsToUsdString(refund.refundedCents)) })}`;
    } else if (refund.refundedPoints > 0) {
      text += `\n\n${t(lang, 'act_auto_refund_points', { pts: refund.refundedPoints.toLocaleString() })}`;
    }
    const kb = buildActivationControlKeyboard(
      activationId,
      orderRow.serviceCode || '',
      orderRow.countryId || '',
      lang
    );

    if (isNewCode) {
      // Deliver new OTP as a fresh Telegram message so the user gets an unmistakable alert
      await sendHtml(chatId, text, kb);
    } else if (editMessageId) {
      await editHtml(chatId, editMessageId, text, kb);
    } else {
      await sendHtml(chatId, text, kb);
    }
    return res;
  } catch (err) {
    const text = t(lang, 'act_check_error', { err: escapeHtml(err.message) });
    if (editMessageId) {
      await editHtml(chatId, editMessageId, text, buildMainMenuKeyboard(isOwner, null, lang));
    } else {
      await sendHtml(chatId, text, buildMainMenuKeyboard(isOwner, null, lang));
    }
    return null;
  }
}

export async function runSetStatusAction(
  chatId,
  userId,
  activationId,
  statusNum,
  editMessageId,
  lang = 'en',
  isOwner = false
) {
  const orderRow = await getOrderByActivationId(activationId);
  if (!orderRow || (Number(orderRow.userId) !== Number(userId) && !isOwner)) {
    const msg = t(lang, 'act_order_not_found');
    if (editMessageId) {
      await editHtml(chatId, editMessageId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    } else {
      await sendHtml(chatId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    }
    return { ok: false, error: 'Order not found.' };
  }

  // An activation that already delivered an SMS code is consumed: it cannot be cancelled for a refund.
  const codeReceived =
    Boolean(orderRow.smsCode) || orderRow.status === 'OK' || orderRow.status === 'COMPLETE';
  if (statusNum === ActivationSetStatus.CANCEL && codeReceived) {
    const msg = t(lang, 'act_code_already_received');
    if (editMessageId) {
      await editHtml(chatId, editMessageId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    } else {
      await sendHtml(chatId, msg, buildMainMenuKeyboard(isOwner, null, lang));
    }
    return { ok: false, error: 'Code already received.' };
  }

  const client = await getClientOrWarn(chatId, editMessageId, lang);
  if (!client) return null;

  try {
    const res = await client.setStatus(activationId, statusNum);

    if (res.ok) {
      const dbStatus =
        statusNum === ActivationSetStatus.CANCEL
          ? 'CANCEL'
          : statusNum === ActivationSetStatus.COMPLETE
            ? 'COMPLETE'
            : 'WAIT_RESEND';

      await updateOrderStatus(activationId, dbStatus);

      let refundLine = null;
      if (statusNum === ActivationSetStatus.CANCEL) {
        const refund = await refundActivationIfEligible(orderRow, 'CANCEL');
        if (refund.refundedPoints > 0 || refund.refundedCents > 0) {
          const updatedWallet = await getWallet(orderRow.userId);
          refundLine =
            refund.refundedPoints > 0
              ? t(lang, 'refunded_points_line', {
                  amt: refund.refundedPoints.toLocaleString(),
                  bal: Number(updatedWallet?.pointsBalance || 0).toLocaleString(),
                })
              : t(lang, 'refunded_line', {
                  amt: escapeHtml(centsToUsdString(refund.refundedCents)),
                  bal: escapeHtml(centsToUsdString(updatedWallet?.balanceCents || 0)),
                });
        }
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
        t(lang, 'phone_label', { phone: escapeHtml(orderRow.phoneNumber.replace(/^\+/, '')) }),
        t(lang, 'act_id_label', { id: escapeHtml(activationId) }),
        ...(refundLine ? ['', refundLine] : []),
      ].join('\n');

      const kb =
        statusNum === ActivationSetStatus.REQUEST_MORE_SMS
          ? buildActivationControlKeyboard(
              activationId,
              orderRow.serviceCode || '',
              orderRow.countryId || '',
              lang
            )
          : buildMainMenuKeyboard(isOwner, null, lang);

      if (editMessageId) {
        await editHtml(chatId, editMessageId, text, kb);
      } else {
        await sendHtml(chatId, text, kb);
      }
    } else if (!editMessageId) {
      await sendHtml(
        chatId,
        t(lang, 'act_set_failed', {
          id: escapeHtml(activationId),
          reason: escapeHtml(res.error || t(lang, 'act_provider_error')),
        })
      );
    }

    return res;
  } catch (err) {
    if (!editMessageId) {
      await sendHtml(
        chatId,
        t(lang, 'act_set_net_err', { err: escapeHtml(err.message) })
      );
    }
    return { ok: false, error: err.message, raw: err.message };
  }
}

export async function runOrdersListAction(chatId, userId, editMessageId, lang = 'en') {
  const recent = await getRecentOrders(userId, 10);
  if (recent.length === 0) {
    const text = t(lang, 'orders_empty');
    if (editMessageId) {
      await editHtml(chatId, editMessageId, text, buildMainMenuKeyboard(false, null, lang));
    } else {
      await sendHtml(chatId, text, buildMainMenuKeyboard(false, null, lang));
    }
    return;
  }

  const text = [t(lang, 'orders_title'), '', t(lang, 'orders_hint')].join('\n');

  const kb = buildOrdersListKeyboard(recent, lang);
  if (editMessageId) {
    await editHtml(chatId, editMessageId, text, kb);
  } else {
    await sendHtml(chatId, text, kb);
  }
}

// One purchase at a time per user: a double-tapped button cannot place two orders.
export async function runBuyNumberAction(args) {
  return await withUserLock(
    args.userId,
    'purchase',
    () => runBuyNumberActionUnlocked(args),
    async () => {
      try {
        await sendHtml(
          args.chatId,
          t(args.lang, 'act_purchase_in_progress')
        );
      } catch {
        // ignore
      }
    }
  );
}
