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

export async function runSmmMenuAction(chatId, userId, editMessageId = null, lang = 'en') {
  const isFa = lang === 'fa';
  const [currency, afnRate, markup] = await Promise.all([
    getUserCurrency(userId),
    getAfnPerUsd(),
    getSmmMarkupPercent(),
  ]);

  // Lazy-sync catalog if empty
  await syncSmmCatalog({ force: false }).catch(() => null);

  const curLabel = currency === 'AFN' ? (isFa ? 'افغانی (AFG)' : 'AFG') : 'USD ($)';
  const text = isFa
    ? [
        '<b>🌐 شبکه‌های اجتماعی</b>',
        'به حضورت جان بده؛ سفارش، پیگیری و جبران در یک‌جا — با پرداخت از <b>کیف پول</b> یا <b>امتیاز دعوت دوستان</b>.',
        '',
        `<blockquote>ارز نمایش قیمت: <b>${escapeHtml(curLabel)}</b> (1$ = ${afnRate} افغانی)\nپلتفرم مورد نظر را انتخاب کنید یا جستجو بزنید:</blockquote>`,
      ].join('\n')
    : [
        '<b>🌐 Social Media</b>',
        'Grow your presence; order, track &amp; refill in one place — pay with your <b>Wallet</b> or <b>Referral Points</b>.',
        '',
        `<blockquote>Price currency: <b>${escapeHtml(curLabel)}</b> ($1 = ${afnRate} AFG)\nChoose a platform below or search any service:</blockquote>`,
      ].join('\n');

  const rows = [];
  for (let i = 0; i < SMM_PLATFORMS.length; i += 2) {
    const pair = SMM_PLATFORMS.slice(i, i + 2).map((p) => ({
      text: `${p.emoji} ${isFa ? p.labelFa : p.labelEn}`,
      callback_data: `smm:plat:${p.id}:0`,
    }));
    rows.push(pair);
  }

  rows.push([
    { text: isFa ? '🔎 جستجو' : '🔎 Search', callback_data: 'smm:search' },
    { text: t(lang, 'btn_smm_orders'), callback_data: 'smm:orders' },
  ]);
  rows.push([
    {
      text: currency === 'AFN' ? (isFa ? '💱 تغییر ارز به دلار ($)' : '💱 Switch to USD ($)') : (isFa ? '💱 تغییر ارز به افغانی (AFG)' : '💱 Switch to AFG'),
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
  const isFa = lang === 'fa';
  await syncSmmCatalog({ force: false }).catch(() => null);

  const [res, markup, currency, afnRate] = await Promise.all([
    querySmmServices({ platform: query ? 'all' : platform, query, page, pageSize: SMM_PAGE_SIZE }),
    getSmmMarkupPercent(),
    getUserCurrency(userId),
    getAfnPerUsd(),
  ]);

  const platMeta = SMM_PLATFORMS.find((p) => p.id === platform);
  const title = query
    ? isFa
      ? `🔎 نتایج جستجوی SMM: <code>${escapeHtml(query)}</code>`
      : `🔎 SMM Search: <code>${escapeHtml(query)}</code>`
    : platMeta
      ? `${platMeta.emoji} <b>${isFa ? platMeta.labelFa : platMeta.labelEn}</b>`
      : isFa
        ? '<b>سرویس‌های SMM</b>'
        : '<b>SMM Services</b>';

  const lines = [
    title,
    isFa
      ? `تعداد: <b>${res.total.toLocaleString()}</b> سرویس · صفحه <b>${res.page + 1}/${res.totalPages}</b>`
      : `Found: <b>${res.total.toLocaleString()}</b> services · Page <b>${res.page + 1}/${res.totalPages}</b>`,
    '',
    res.items.length
      ? isFa
        ? 'قیمت‌ها برای هر <b>۱٬۰۰۰</b> عدد است. یک سرویس را انتخاب کنید:'
        : 'Prices shown are per <b>1,000</b>. Tap a service to order:'
      : isFa
        ? 'سرویسی یافت نشد.'
        : 'No matching services found.',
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
    { text: isFa ? '🔎 جستجو' : '🔎 Search', callback_data: 'smm:search' },
    { text: isFa ? '‹ پلتفرم‌ها' : '‹ Platforms', callback_data: 'menu:smm' },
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
  const isFa = lang === 'fa';
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await sendHtml(
      chatId,
      isFa ? '⚠️ سرویس مورد نظر یافت نشد.' : '⚠️ Service not found.',
      { inline_keyboard: [[{ text: isFa ? '‹ بازگشت' : '‹ Back', callback_data: 'menu:smm' }]] }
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
  if (svc.refill) badges.push(isFa ? '♻️ دارای جبران ریزش' : '♻️ Refill');
  if (svc.cancel) badges.push(isFa ? '↩️ قابل لغو' : '↩️ Cancellable');

  const text = [
    isFa ? `<b>📦 سرویس #${svc.serviceId}</b>` : `<b>📦 Service #${svc.serviceId}</b>`,
    `<b>${escapeHtml(loc.name)}</b>`,
    `<i>${escapeHtml(loc.category)}</i>`,
    '',
    '<blockquote>' +
      [
        `${isFa ? 'قیمت هر ۱٬۰۰۰ عدد' : 'Price per 1,000'}: <code>${escapeHtml(rateDisplay)}</code>`,
        `${isFa ? 'حداقل / حداکثر' : 'Min / Max'}: <code>${svc.minQty.toLocaleString()}</code> – <code>${svc.maxQty.toLocaleString()}</code>`,
        `${isFa ? 'شروع از' : 'Starts at'} (${svc.minQty.toLocaleString()}): <code>${escapeHtml(minPriceDisplay)}</code> · <code>${minPts.toLocaleString()} ${isFa ? 'امتیاز' : 'pts'}</code>`,
        ...(badges.length ? [badges.join(' · ')] : []),
      ].join('\n') +
      '</blockquote>',
    '',
    isFa
      ? '🔗 <b>مرحله ۱ از ۲:</b> لینک کانال، پست یا صفحه مورد نظر خود را ارسال کنید (مثلاً <code>https://t.me/channel</code>):'
      : '🔗 <b>Step 1 of 2:</b> Send the target link (e.g. <code>https://t.me/channel</code>):',
  ].join('\n');

  const kb = {
    inline_keyboard: [
      [{ text: isFa ? '‹ بازگشت به لیست' : '‹ Back to Services', callback_data: `smm:plat:${svc.platform}:0` }],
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
  const isFa = lang === 'fa';
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await clearUserState(userId);
    await sendHtml(chatId, isFa ? '⚠️ سرویس یافت نشد.' : '⚠️ Service not found.');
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
  rows.push([{ text: isFa ? '❌ انصراف' : '❌ Cancel', callback_data: 'menu:smm' }]);

  await sendHtml(
    chatId,
    [
      `<b>${escapeHtml(loc.name)}</b>`,
      `🔗 <code>${escapeHtml(link)}</code>`,
      '',
      isFa
        ? `🔢 <b>مرحله ۲ از ۲:</b> تعداد مورد نظر را انتخاب کنید یا بنویسید (بین <code>${svc.minQty.toLocaleString()}</code> تا <code>${svc.maxQty.toLocaleString()}</code>):`
        : `🔢 <b>Step 2 of 2:</b> Pick or type the quantity (between <code>${svc.minQty.toLocaleString()}</code> and <code>${svc.maxQty.toLocaleString()}</code>):`,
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
  const isFa = lang === 'fa';
  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    await sendHtml(chatId, isFa ? '⚠️ سرویس یافت نشد.' : '⚠️ Service not found.');
    return;
  }

  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty < svc.minQty || qty > svc.maxQty) {
    await sendHtml(
      chatId,
      isFa
        ? `⚠️ تعداد باید بین <code>${svc.minQty.toLocaleString()}</code> تا <code>${svc.maxQty.toLocaleString()}</code> باشد.`
        : `⚠️ Quantity must be between <code>${svc.minQty.toLocaleString()}</code> and <code>${svc.maxQty.toLocaleString()}</code>.`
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
    isFa ? '<b>🧾 تایید سفارش SMM</b>' : '<b>🧾 Confirm SMM Order</b>',
    '',
    '<blockquote>' +
      [
        `${isFa ? 'سرویس' : 'Service'}: <b>${escapeHtml(loc.name)}</b>`,
        `🔗 ${isFa ? 'لینک' : 'Link'}: <code>${escapeHtml(link)}</code>`,
        `🔢 ${isFa ? 'تعداد' : 'Quantity'}: <code>${qty.toLocaleString()}</code>`,
        `💵 ${isFa ? 'قیمت کل' : 'Total Price'}: <code>${escapeHtml(priceDisplay)}</code>`,
        `⭐ ${isFa ? 'قیمت با امتیاز دعوت' : 'Or with Referral Points'}: <code>${requiredPoints.toLocaleString()} ${isFa ? 'امتیاز' : 'pts'}</code>`,
        `💰 ${isFa ? 'موجودی کیف پول' : 'Wallet'}: <code>${escapeHtml(balDisplay)}</code> · <code>${ptsBal.toLocaleString()} ${isFa ? 'امتیاز' : 'pts'}</code>`,
      ].join('\n') +
      '</blockquote>',
    '',
    isFa ? 'روش پرداخت خود را انتخاب کنید:' : 'Choose how to pay:',
  ].join('\n');

  const rows = [];
  if (canWallet) {
    rows.push([
      {
        text: isFa ? `💳 پرداخت از کیف پول (${priceDisplay})` : `💳 Pay from Wallet (${priceDisplay})`,
        callback_data: 'smm:pay:wallet',
      },
    ]);
  } else {
    rows.push([
      {
        text: isFa ? '➕ شارژ کیف پول' : '➕ Top Up Wallet',
        callback_data: 'menu:topup',
      },
    ]);
  }

  if (canPoints) {
    rows.push([
      {
        text: isFa
          ? `🎁 پرداخت با امتیاز دعوت (${requiredPoints.toLocaleString()} امتیاز)`
          : `🎁 Pay with Referral Points (${requiredPoints.toLocaleString()} pts)`,
        callback_data: 'smm:pay:points',
      },
    ]);
  } else {
    rows.push([
      {
        text: isFa
          ? `🎁 امتیاز (${ptsBal}/${requiredPoints}) · دعوت دوستان`
          : `🎁 Points (${ptsBal}/${requiredPoints} pts) · Invite & Earn`,
        callback_data: 'menu:referral',
      },
    ]);
  }

  rows.push([{ text: isFa ? '❌ انصراف' : '❌ Cancel', callback_data: 'menu:smm' }]);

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
  const isFa = lang === 'fa';
  const isPoints = paymentMethod === 'points';

  const apiKey = await getProSmmApiKey();
  if (!apiKey) {
    const msg = isFa
      ? '⚠️ درگاه ProSMM هنوز توسط مدیر تنظیم نشده است (<code>/setsmmkey API_KEY</code>).'
      : '⚠️ ProSMM gateway is not configured yet (<code>/setsmmkey API_KEY</code>).';
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return;
  }

  const svc = await getSmmServiceById(serviceId);
  if (!svc) {
    const msg = isFa ? '⚠️ سرویس یافت نشد.' : '⚠️ Service not found.';
    if (editMessageId) await editHtml(chatId, editMessageId, msg);
    else await sendHtml(chatId, msg);
    return;
  }

  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty < svc.minQty || qty > svc.maxQty) {
    const msg = isFa
      ? `⚠️ تعداد نامعتبر است (${svc.minQty}–${svc.maxQty}).`
      : `⚠️ Invalid quantity (${svc.minQty}–${svc.maxQty}).`;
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
      const msg = isFa
        ? `⚠️ امتیاز شما کافی نیست. مورد نیاز: <code>${requiredPoints.toLocaleString()} امتیاز</code>`
        : `⚠️ Insufficient points. Required: <code>${requiredPoints.toLocaleString()} pts</code>`;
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
      const msg = isFa
        ? `⚠️ موجودی کیف پول کافی نیست. مبلغ مورد نیاز: <code>${escapeHtml(formatMoneyCents(pricing.retailCents, currency, afnRate, lang))}</code>`
        : `⚠️ Insufficient wallet balance. Needed: <code>${escapeHtml(formatMoneyCents(pricing.retailCents, currency, afnRate, lang))}</code>`;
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
        isFa ? '❌ <b>خطا در ثبت سفارش SMM</b>' : '❌ <b>Could Not Place SMM Order</b>',
        `<code>${escapeHtml(res.error || 'Provider error')}</code>`,
        isFa ? 'مبلغ / امتیاز به حساب شما بازگشت داده شد.' : 'Your balance/points have been refunded automatically.',
      ].join('\n');
      if (editMessageId) await editHtml(chatId, editMessageId, errMsg, { inline_keyboard: [[{ text: isFa ? '‹ سرویس‌های SMM' : '‹ SMM Menu', callback_data: 'menu:smm' }]] });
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

    const paidLine = isPoints
      ? isFa
        ? `پرداختی: <code>${requiredPoints.toLocaleString()} امتیاز</code>`
        : `Paid: <code>${requiredPoints.toLocaleString()} pts</code>`
      : isFa
        ? `پرداختی: <code>${escapeHtml(formatMoneyCents(pricing.retailCents, currency, afnRate, lang))}</code>`
        : `Paid: <code>${escapeHtml(formatMoneyCents(pricing.retailCents, currency, afnRate, lang))}</code>`;

    const text = [
      isFa ? '✅ <b>سفارش SMM ثبت شد!</b>' : '✅ <b>SMM Order Placed!</b>',
      '',
      '<blockquote>' +
        [
          `${isFa ? 'شماره سفارش' : 'Order ID'}: <code>#${escapeHtml(res.orderId)}</code>`,
          `${isFa ? 'سرویس' : 'Service'}: <b>${escapeHtml(loc.name)}</b>`,
          `🔗 <code>${escapeHtml(link)}</code>`,
          `🔢 ${isFa ? 'تعداد' : 'Quantity'}: <code>${qty.toLocaleString()}</code>`,
          paidLine,
          `${isFa ? 'وضعیت' : 'Status'}: <b>Pending</b>`,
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
      isFa ? '⚠️ <b>خطای شبکه در ثبت سفارش</b>' : '⚠️ <b>Network Error Placing Order</b>',
      isFa ? 'مبلغ / امتیاز به حساب شما برگشت داده شد.' : 'Your balance/points have been refunded automatically.',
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
  const isFa = lang === 'fa';
  const rows = [
    [{ text: isFa ? '🔄 بررسی وضعیت سفارش' : '🔄 Check Status', callback_data: `smm:chk:${providerOrderId}` }],
  ];
  const actions = [];
  if (refillAllowed) {
    actions.push({ text: isFa ? '♻️ درخواست جبران (Refill)' : '♻️ Refill', callback_data: `smm:refill:${providerOrderId}` });
  }
  if (cancelAllowed) {
    actions.push({ text: isFa ? '❌ لغو سفارش' : '❌ Cancel Order', callback_data: `smm:cancel:${providerOrderId}` });
  }
  if (actions.length) rows.push(actions);
  rows.push([
    { text: isFa ? '📦 سفارش‌های SMM' : '📦 My SMM Orders', callback_data: 'smm:orders' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

export async function runSmmOrdersListAction(chatId, userId, editMessageId = null, lang = 'en') {
  const isFa = lang === 'fa';
  const rows = await getRecentSmmOrders(userId, 10);
  if (!rows.length) {
    const msg = isFa
      ? '<b>📦 سفارش‌های SMM من</b>\n\nهنوز سفارش SMM ثبت نکرده‌اید.'
      : '<b>📦 My SMM Orders</b>\n\nYou have not placed any SMM orders yet.';
    const kb = {
      inline_keyboard: [
        [{ text: isFa ? '📈 مشاهده سرویس‌های SMM' : '📈 Browse SMM Services', callback_data: 'menu:smm' }],
        [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
      ],
    };
    if (editMessageId) await editHtml(chatId, editMessageId, msg, kb);
    else await sendHtml(chatId, msg, kb);
    return;
  }

  const kbRows = rows.map((o) => {
    const title = isFa && o.serviceNameFa ? o.serviceNameFa : o.serviceNameEn;
    return [
      {
        text: `#${o.providerOrderId} · ${o.status} · ${truncate(title, 28)}`,
        callback_data: `smm:chk:${o.providerOrderId}`,
      },
    ];
  });
  kbRows.push([
    { text: isFa ? '📈 سفارش جدید SMM' : '📈 New SMM Order', callback_data: 'menu:smm' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  const text = isFa
    ? '<b>📦 سفارش‌های SMM من</b>\n\nبرای بررسی وضعیت یا مدیریت هر سفارش روی آن بزنید:'
    : '<b>📦 My SMM Orders</b>\n\nTap any order to check live status, refill, or cancel:';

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
  const isFa = lang === 'fa';
  const orderRow = await getSmmOrderByProviderId(providerOrderId);
  if (!orderRow || (Number(orderRow.userId) !== Number(userId) && !isOwner)) {
    const msg = isFa ? '⚠️ سفارش یافت نشد.' : '⚠️ Order not found.';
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
          refundNote = isFa
            ? `♻️ بازگشت خودکار: <code>+${refund.refundedPoints.toLocaleString()} امتیاز</code>`
            : `♻️ Auto-refunded: <code>+${refund.refundedPoints.toLocaleString()} pts</code>`;
        } else if (refund.refundedCents > 0) {
          const [currency, afnRate] = await Promise.all([getUserCurrency(userId), getAfnPerUsd()]);
          const amt = escapeHtml(formatMoneyCents(refund.refundedCents, currency, afnRate, lang));
          refundNote = isFa
            ? `♻️ بازگشت خودکار: <code>+${amt}</code>`
            : `♻️ Auto-refunded: <code>+${amt}</code>`;
        }
      }
    } catch {
      // Non-fatal: display cached status
    }
  }

  const title = isFa && orderRow.serviceNameFa ? orderRow.serviceNameFa : orderRow.serviceNameEn;
  const nowUtc = new Date().toISOString().slice(11, 19);
  const text = [
    isFa ? `<b>📦 وضعیت سفارش SMM #${escapeHtml(providerOrderId)}</b>` : `<b>📦 SMM Order #${escapeHtml(providerOrderId)}</b>`,
    '',
    '<blockquote>' +
      [
        `${isFa ? 'سرویس' : 'Service'}: <b>${escapeHtml(title)}</b>`,
        `🔗 <code>${escapeHtml(orderRow.link)}</code>`,
        `🔢 ${isFa ? 'تعداد' : 'Quantity'}: <code>${Number(orderRow.quantity).toLocaleString()}</code>`,
        `📊 ${isFa ? 'وضعیت' : 'Status'}: <b>${escapeHtml(statusText)}</b>`,
        ...(startCount !== null && startCount !== undefined ? [`${isFa ? 'شمارش اولیه' : 'Start Count'}: <code>${escapeHtml(startCount)}</code>`] : []),
        ...(remains !== null && remains !== undefined ? [`${isFa ? 'باقیمانده' : 'Remains'}: <code>${escapeHtml(remains)}</code>`] : []),
        ...(refundNote ? [refundNote] : []),
      ].join('\n') +
      '</blockquote>',
    `<i>${nowUtc} UTC</i>`,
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
        await sendHtml(
          args.chatId,
          args.lang === 'fa'
            ? '⏳ یک خرید دیگر در حال انجام است. لطفاً چند لحظه صبر کنید.'
            : '⏳ Another purchase is already in progress. Please wait a moment.'
        );
      } catch {
        // ignore
      }
    }
  );
}
