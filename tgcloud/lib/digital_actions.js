import {
  getUserLang,
  getUserCurrency,
  getAfnPerUsd,
  getProdSellerApiKey,
  getDigitalMarkupPercent,
  getPointsPerUsd,
  getWallet,
  debitWalletAtomic,
  creditWallet,
  debitPointsAtomic,
  creditPoints,
  recordDigitalOrder,
  getRecentDigitalOrders,
  getDigitalOrderByProviderId,
  updateDigitalOrder,
  setUserState,
  clearUserState,
  formatMoneyUsd,
  formatMoneyCents,
  withUserLock,
} from './store.js';
import {
  DIGITAL_CATEGORIES,
  createProdSellerClient,
  applyDigitalMarkup,
  calculateDigitalOrderPricing,
} from './prodseller.js';
import { escapeHtml, sendHtml, editHtml } from './ui.js';
import { refundDigitalIfEligible } from './order_refunds.js';

const PAGE_SIZE = 8;

async function sendOrEdit(chatId, messageId, text, replyMarkup) {
  if (messageId) {
    const edited = await editHtml(chatId, messageId, text, replyMarkup);
    if (edited !== null) return;
  }
  await sendHtml(chatId, text, replyMarkup);
}

export async function runDigitalMenuAction({ chatId, userId, messageId = null }) {
  const [lang, apiKey] = await Promise.all([getUserLang(userId), getProdSellerApiKey()]);
  const isFa = lang === 'fa';

  if (!apiKey) {
    await sendOrEdit(
      chatId,
      messageId,
      isFa
        ? '💻 <b>حساب‌های دیجیتال</b>\n\nاین بخش هنوز توسط مدیر پیکربندی نشده است.'
        : '💻 <b>Digital Accounts</b>\n\nThis gateway has not been configured by the owner yet.',
      { inline_keyboard: [[{ text: isFa ? '🏠 منوی اصلی' : '🏠 Main Menu', callback_data: 'menu:main' }]] }
    );
    return;
  }

  const rows = [];
  for (let i = 0; i < DIGITAL_CATEGORIES.length; i += 2) {
    rows.push(
      DIGITAL_CATEGORIES.slice(i, i + 2).map((c) => ({
        text: isFa ? c.labelFa : c.labelEn,
        callback_data: `dig:cat:${c.id}:0`,
      }))
    );
  }
  rows.push([
    { text: isFa ? '📦 اکانت‌های من' : '📦 My Digital Accounts', callback_data: 'dig:orders' },
    { text: isFa ? '🏠 منوی اصلی' : '🏠 Main Menu', callback_data: 'menu:main' },
  ]);

  const text = isFa
    ? '💻 <b>حساب‌های دیجیتال</b>\n\nچت‌جی‌پی‌تی پلاس، کلود، VPN، کپ‌کات، کانوا پرو، آفیس ۳۶۵ و بیش از ۶۰ اکانت اورجینال با تحویل آنی.\nدسته‌بندی مورد نظر را انتخاب کنید:'
    : '💻 <b>Digital Accounts</b>\n\nChatGPT Plus, Claude API, VPNs, CapCut Pro, Canva Pro, Office 365 & 60+ accounts with instant delivery.\nChoose a category:';

  await sendOrEdit(chatId, messageId, text, { inline_keyboard: rows });
}

export async function runDigitalCategoryAction({ chatId, userId, category = 'all', page = 0, messageId = null }) {
  const [lang, currency, afnRate, apiKey, markupPct] = await Promise.all([
    getUserLang(userId),
    getUserCurrency(userId),
    getAfnPerUsd(),
    getProdSellerApiKey(),
    getDigitalMarkupPercent(),
  ]);
  const isFa = lang === 'fa';
  if (!apiKey) return await runDigitalMenuAction({ chatId, userId, messageId });

  const res = await createProdSellerClient(apiKey).listProducts(false);
  if (!res.ok) {
    await sendOrEdit(chatId, messageId, `❌ ${escapeHtml(res.error || 'Failed to load products')}`, {
      inline_keyboard: [[{ text: isFa ? '⬅️ بازگشت' : '⬅️ Back', callback_data: 'dig:menu' }]],
    });
    return;
  }

  let items = res.products.filter((p) => p.inStock);
  if (category !== 'all') items = items.filter((p) => p.category === category);
  items.sort((a, b) => b.sold - a.sold);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1));
  const slice = items.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const rows = slice.map((p) => {
    const retail = applyDigitalMarkup(p.price, markupPct);
    const priceTxt = formatMoneyUsd(retail, currency, afnRate, lang);
    const tag = p.requiresEmailActivation ? '📧' : '⚡';
    return [
      {
        text: `${tag} ${p.name.slice(0, 32)} — ${priceTxt}`,
        callback_data: `dig:item:${p.id}:${category}:${safePage}`,
      },
    ];
  });

  if (totalPages > 1) {
    const nav = [];
    if (safePage > 0) nav.push({ text: isFa ? '◀️ قبلی' : '◀️ Prev', callback_data: `dig:cat:${category}:${safePage - 1}` });
    nav.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages - 1) nav.push({ text: isFa ? 'بعدی ▶️' : 'Next ▶️', callback_data: `dig:cat:${category}:${safePage + 1}` });
    rows.push(nav);
  }
  rows.push([{ text: isFa ? '⬅️ دسته‌بندی‌ها' : '⬅️ Categories', callback_data: 'dig:menu' }]);

  const catObj = DIGITAL_CATEGORIES.find((c) => c.id === category);
  const catLabel = catObj ? (isFa ? catObj.labelFa : catObj.labelEn) : category;
  const header = isFa
    ? `💻 <b>حساب‌های دیجیتال — ${escapeHtml(catLabel)}</b> (${items.length})\n⚡ تحویل آنی  |  📧 فعال‌سازی روی ایمیل`
    : `💻 <b>Digital Accounts — ${escapeHtml(catLabel)}</b> (${items.length})\n⚡ Instant Key  |  📧 Email Activation`;

  await sendOrEdit(chatId, messageId, header, { inline_keyboard: rows });
}

export async function runDigitalProductDetailAction({ chatId, userId, productId, category = 'all', page = 0, messageId = null }) {
  const [lang, currency, afnRate, apiKey, markupPct, pointsPerUsd, wallet] = await Promise.all([
    getUserLang(userId),
    getUserCurrency(userId),
    getAfnPerUsd(),
    getProdSellerApiKey(),
    getDigitalMarkupPercent(),
    getPointsPerUsd(),
    getWallet(userId),
  ]);
  const isFa = lang === 'fa';
  if (!apiKey) return await runDigitalMenuAction({ chatId, userId, messageId });

  const res = await createProdSellerClient(apiKey).listProducts(false);
  const p = res.ok ? res.products.find((x) => x.id === productId) : null;
  if (!p) {
    await sendOrEdit(chatId, messageId, isFa ? '❌ محصول یافت نشد.' : '❌ Product not found.', {
      inline_keyboard: [[{ text: isFa ? '⬅️ بازگشت' : '⬅️ Back', callback_data: `dig:cat:${category}:${page}` }]],
    });
    return;
  }

  const pricing = calculateDigitalOrderPricing(p.price, 1, markupPct);
  const reqPts = Math.max(1, Math.ceil((pricing.retailCents / 100) * pointsPerUsd));
  const priceStr = formatMoneyCents(pricing.retailCents, currency, afnRate, lang);
  const balStr = formatMoneyCents(wallet.balanceCents, currency, afnRate, lang);

  const desc = p.description ? `\n\n${escapeHtml(p.description.slice(0, 600))}` : '';
  const deliveryLine = p.requiresEmailActivation
    ? isFa
      ? '📧 <b>تحویل:</b> فعال‌سازی مستقیم روی ایمیل شما'
      : '📧 <b>Delivery:</b> Direct activation on your email'
    : isFa
      ? '⚡ <b>تحویل:</b> آنی (اطلاعات اکانت بلافاصله ارسال می‌شود)'
      : '⚡ <b>Delivery:</b> Instant key/account delivery';

  const text = [
    `💻 <b>${escapeHtml(p.name)}</b>`,
    deliveryLine,
    isFa
      ? `💰 <b>قیمت:</b> ${priceStr}  |  🎁 <b>${reqPts} امتیاز</b>`
      : `💰 <b>Price:</b> ${priceStr}  |  🎁 <b>${reqPts} pts</b>`,
    isFa
      ? `👛 موجودی شما: ${balStr} · ${wallet.pointsBalance} امتیاز`
      : `👛 Your balance: ${balStr} · ${wallet.pointsBalance} pts`,
    desc,
  ].join('\n');

  const rows = [
    [
      { text: isFa ? `💳 خرید از کیف پول (${priceStr})` : `💳 Buy Wallet (${priceStr})`, callback_data: `dig:buy:${p.id}:wallet` },
    ],
    [
      { text: isFa ? `🎁 خرید با امتیاز (${reqPts})` : `🎁 Buy Points (${reqPts} pts)`, callback_data: `dig:buy:${p.id}:points` },
    ],
    [{ text: isFa ? '⬅️ بازگشت' : '⬅️ Back', callback_data: `dig:cat:${category}:${page}` }],
  ];

  await sendOrEdit(chatId, messageId, text, { inline_keyboard: rows });
}

async function runDigitalBuyActionUnlocked({ chatId, userId, productId, paymentMethod = 'wallet', email = null, messageId = null }) {
  const [lang, apiKey, markupPct, pointsPerUsd] = await Promise.all([
    getUserLang(userId),
    getProdSellerApiKey(),
    getDigitalMarkupPercent(),
    getPointsPerUsd(),
  ]);
  const isFa = lang === 'fa';
  if (!apiKey) return;

  const client = createProdSellerClient(apiKey);
  const catalog = await client.listProducts(false);
  const p = catalog.ok ? catalog.products.find((x) => x.id === productId) : null;
  if (!p || !p.inStock) {
    await sendOrEdit(chatId, messageId, isFa ? '❌ این محصول در حال حاضر ناموجود است.' : '❌ Product is currently out of stock.');
    return;
  }

  if (p.requiresEmailActivation && !email) {
    await setUserState(userId, { mode: 'digital_email', productId, paymentMethod });
    const prompt = p.activationPrompt
      ? `\n\n<i>${escapeHtml(p.activationPrompt)}</i>`
      : '';
    await sendOrEdit(
      chatId,
      messageId,
      isFa
        ? `📧 <b>فعال‌سازی روی ایمیل</b>\n\nلطفاً آدرس ایمیل خود را برای <b>${escapeHtml(p.name)}</b> ارسال کنید:${prompt}`
        : `📧 <b>Email Activation</b>\n\nReply with your email address for <b>${escapeHtml(p.name)}</b>:${prompt}`,
      { inline_keyboard: [[{ text: isFa ? '❌ لغو' : '❌ Cancel', callback_data: 'dig:menu' }]] }
    );
    return;
  }

  if (email) await clearUserState(userId);

  const pricing = calculateDigitalOrderPricing(p.price, 1, markupPct);
  let requiredPoints = 0;

  if (paymentMethod === 'points') {
    requiredPoints = Math.max(1, Math.ceil((pricing.retailCents / 100) * pointsPerUsd));
    const debit = await debitPointsAtomic({ userId, amountPoints: requiredPoints, type: 'purchase', note: `Digital: ${p.name}` });
    if (!debit.ok) {
      await sendOrEdit(
        chatId,
        messageId,
        isFa ? '❌ امتیاز دعوت کافی نیست.' : '❌ Insufficient referral points.',
        { inline_keyboard: [[{ text: isFa ? '🎁 کسب امتیاز' : '🎁 Earn Points', callback_data: 'menu:referral' }]] }
      );
      return;
    }
  } else {
    const debit = await debitWalletAtomic({ userId, amountCents: pricing.retailCents, type: 'purchase', note: `Digital: ${p.name}` });
    if (!debit.ok) {
      await sendOrEdit(
        chatId,
        messageId,
        isFa ? '❌ موجودی کیف پول کافی نیست.' : '❌ Insufficient wallet balance.',
        { inline_keyboard: [[{ text: isFa ? '➕ شارژ کیف پول' : '➕ Top Up Wallet', callback_data: 'menu:topup' }]] }
      );
      return;
    }
  }

  const refund = async (reason) => {
    if (paymentMethod === 'points') {
      await creditPoints({ userId, amountPoints: requiredPoints, type: 'refund', note: `Digital Refund (${reason})` });
    } else {
      await creditWallet({ userId, amountCents: pricing.retailCents, type: 'refund', note: `Digital Refund (${reason})` });
    }
  };

  // Once the provider has accepted the order, a later failure (DB write, Telegram send)
  // must never refund the user — the keys are delivered / retrievable.
  let fulfilled = false;
  let refunded = false;
  let providerOrderId = null;
  try {
    const orderRes = await client.createOrder({
      productId: p.id,
      quantity: 1,
      email: email || undefined,
      idempotencyKey: `bot_${userId}_${Date.now()}`,
    });

    if (!orderRes.ok) {
      await refund('provider_error');
      refunded = true;
      await sendOrEdit(
        chatId,
        messageId,
        `❌ ${escapeHtml(orderRes.error || 'Order failed')} (${isFa ? 'بازپرداخت خودکار انجام شد' : 'Auto-refunded'})`
      );
      return;
    }

    fulfilled = true;
    providerOrderId = orderRes.orderId;
    await recordDigitalOrder({
      providerOrderId: orderRes.orderId,
      productId: p.id,
      productName: p.name,
      productImage: p.imageUrl,
      quantity: 1,
      userId,
      chatId,
      status: orderRes.status,
      deliveryType: p.deliveryType,
      requiresEmailActivation: p.requiresEmailActivation,
      activationEmails: email ? [email] : [],
      deliveredKeys: orderRes.deliveredKeys,
      activationInstructions: orderRes.activationInstructions,
      wholesaleCents: pricing.wholesaleCents,
      retailCents: paymentMethod === 'points' ? 0 : pricing.retailCents,
      commissionCents: paymentMethod === 'points' ? 0 : pricing.commissionCents,
      paymentMethod,
      pointsSpent: paymentMethod === 'points' ? requiredPoints : 0,
    });

    const keyBlock = orderRes.deliveredKeys.length
      ? `\n\n🔑 <b>${isFa ? 'اطلاعات اکانت:' : 'Credentials:'}</b>\n<code>${escapeHtml(orderRes.deliveredKeys.join('\n'))}</code>`
      : isFa
        ? '\n\n⏳ فعال‌سازی روی ایمیل شما در حال انجام است. با دکمه زیر وضعیت را بررسی کنید.'
        : '\n\n⏳ Email activation is in progress. Tap below to check delivery.';

    const instrBlock = orderRes.activationInstructions.length
      ? `\n\n📌 ${escapeHtml(orderRes.activationInstructions.join('\n'))}`
      : '';

    const kb = [];
    if (orderRes.status !== 'delivered') {
      kb.push([{ text: isFa ? '🔄 بررسی تحویل' : '🔄 Check Delivery', callback_data: `dig:chk:${orderRes.orderId}` }]);
    }
    kb.push([{ text: isFa ? '📦 اکانت‌های من' : '📦 My Accounts', callback_data: 'dig:orders' }]);

    await sendOrEdit(
      chatId,
      messageId,
      `✅ <b>${escapeHtml(p.name)}</b>\nID: <code>${escapeHtml(orderRes.orderId)}</code> · ${escapeHtml(orderRes.status)}${keyBlock}${instrBlock}`,
      { inline_keyboard: kb }
    );
  } catch (err) {
    if (refunded) {
      console.warn('Digital refund notice could not be delivered:', err && err.message);
      return;
    }
    if (fulfilled) {
      console.error('Digital order placed but post-processing failed (no refund issued)', {
        userId,
        providerOrderId,
        error: err && err.message,
      });
      return;
    }
    console.warn('Digital createOrder network error', { userId, productId: p.id, error: err && err.message });
    await refund('network');
    try {
      await sendOrEdit(chatId, messageId, isFa ? '❌ خطای شبکه؛ مبلغ بازگشت داده شد.' : '❌ Network error; refunded automatically.');
    } catch (sendErr) {
      console.warn('Digital refund notice could not be delivered:', sendErr && sendErr.message);
    }
  }
}

export async function runDigitalOrdersListAction({ chatId, userId, messageId = null }) {
  const [lang, list] = await Promise.all([getUserLang(userId), getRecentDigitalOrders(userId, 8)]);
  const isFa = lang === 'fa';

  if (list.length === 0) {
    await sendOrEdit(
      chatId,
      messageId,
      isFa ? '📦 هنوز حساب دیجیتالی خریداری نکرده‌اید.' : '📦 You have no Digital Account orders yet.',
      {
        inline_keyboard: [
          [{ text: isFa ? '💻 خرید حساب دیجیتال' : '💻 Browse Digital Accounts', callback_data: 'dig:menu' }],
          [{ text: isFa ? '🏠 منوی اصلی' : '🏠 Main Menu', callback_data: 'menu:main' }],
        ],
      }
    );
    return;
  }

  const lines = [isFa ? '📦 <b>اکانت‌های دیجیتال من</b>\n' : '📦 <b>My Digital Accounts</b>\n'];
  const kb = [];
  for (const o of list) {
    lines.push(`• <b>${escapeHtml(o.productName)}</b> — <i>${escapeHtml(o.status)}</i>`);
    if (o.deliveredKeys.length) {
      lines.push(`  🔑 <code>${escapeHtml(o.deliveredKeys.join(' | '))}</code>`);
    } else {
      kb.push([{ text: `🔄 ${o.productName.slice(0, 26)}`, callback_data: `dig:chk:${o.providerOrderId}` }]);
    }
  }
  kb.push([
    { text: isFa ? '💻 فروشگاه' : '💻 Store', callback_data: 'dig:menu' },
    { text: isFa ? '🏠 منوی اصلی' : '🏠 Main Menu', callback_data: 'menu:main' },
  ]);

  await sendOrEdit(chatId, messageId, lines.join('\n'), { inline_keyboard: kb });
}

export async function runCheckDigitalOrderAction({ chatId, userId, providerOrderId, messageId = null }) {
  const [lang, apiKey, order] = await Promise.all([
    getUserLang(userId),
    getProdSellerApiKey(),
    getDigitalOrderByProviderId(providerOrderId),
  ]);
  const isFa = lang === 'fa';
  if (!order || order.userId !== userId || !apiKey) return;

  const res = await createProdSellerClient(apiKey).getOrder(providerOrderId);
  if (!res.ok) {
    await sendOrEdit(chatId, messageId, `❌ ${escapeHtml(res.error || 'Could not check status')}`);
    return;
  }
  await updateDigitalOrder(providerOrderId, {
    status: res.status,
    deliveredKeys: res.deliveredKeys,
    activationInstructions: res.activationInstructions,
  });
  // Provider failed/cancelled the order without delivering anything -> refund (idempotent).
  const refund = await refundDigitalIfEligible(order, res.status, res.deliveredKeys);
  if (refund.refundedCents > 0 || refund.refundedPoints > 0) {
    try {
      await sendHtml(
        chatId,
        refund.refundedPoints > 0
          ? `♻️ ${isFa ? 'بازگشت خودکار' : 'Auto-refunded'}: <code>+${refund.refundedPoints.toLocaleString()} ${isFa ? 'امتیاز' : 'pts'}</code>`
          : `♻️ ${isFa ? 'بازگشت خودکار' : 'Auto-refunded'}: <code>+$${(refund.refundedCents / 100).toFixed(2)}</code>`
      );
    } catch (err) {
      console.warn('Could not deliver digital refund notice:', err && err.message);
    }
  }
  await runDigitalOrdersListAction({ chatId, userId, messageId });
}


// One purchase at a time per user: a double-tapped button cannot place two orders.
export async function runDigitalBuyAction(args) {
  return await withUserLock(
    args.userId,
    'purchase',
    () => runDigitalBuyActionUnlocked(args),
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
