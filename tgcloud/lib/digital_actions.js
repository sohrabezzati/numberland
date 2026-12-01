import { setUserState, clearUserState, getUserLang } from './store/settings.js';
import { formatMoneyCents, normalizeCurrency } from './store/money.js';
import { withUserLock } from './store/access.js';
import { apiGet, apiPost, qs, getMe, apiErrorText } from './server_api.js';
import { escapeHtml, sendHtml, editHtml } from './ui.js';
import { t } from './i18n.js';

/**
 * Digital products (accounts / keys) in chat. Catalog, prices, purchases, refunds and orders all
 * live on the main Gelim server; this module only renders screens and forwards choices.
 * Product ids in callbacks are the server's catalog item ids (`itemId`).
 */
const PAGE_SIZE = 8;

async function sendOrEdit(chatId, messageId, text, replyMarkup) {
  if (messageId) {
    const edited = await editHtml(chatId, messageId, text, replyMarkup);
    if (edited !== null) return;
  }
  await sendHtml(chatId, text, replyMarkup);
}

async function showError(chatId, messageId, err, lang, back = 'dig:menu') {
  await sendOrEdit(chatId, messageId, `❌ ${escapeHtml(apiErrorText(err, lang, t))}`, {
    inline_keyboard: [[{ text: t(lang, 'digital_btn_back'), callback_data: back }]],
  });
}

/** Wallet, currency and rates from the user's main account. */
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

const reqPoints = (cents, pointsPerUsd) => Math.max(1, Math.ceil((Math.max(0, cents) / 100) * pointsPerUsd));

export async function runDigitalMenuAction({ chatId, userId, messageId = null }) {
  const lang = await getUserLang(userId);
  let cats;
  try {
    const me = await getMe(userId);
    if (!me?.config?.digitalConfigured) {
      await sendOrEdit(chatId, messageId, t(lang, 'digital_not_configured'), {
        inline_keyboard: [[{ text: t(lang, 'digital_btn_main_menu'), callback_data: 'menu:main' }]],
      });
      return;
    }
    cats = (await apiGet(userId, `/api/catalog/categories${qs({ type: 'digital', lang })}`)).categories || [];
  } catch (err) {
    await showError(chatId, messageId, err, lang, 'menu:main');
    return;
  }

  const visible = cats.filter((c) => Number(c.count) > 0);
  const rows = [];
  for (let i = 0; i < visible.length; i += 2) {
    rows.push(
      visible.slice(i, i + 2).map((c) => ({
        text: `${c.icon ? `${c.icon} ` : ''}${c.label}`,
        callback_data: `dig:cat:${String(c.slug).replace(/^digital-/, '')}:0`.slice(0, 64),
      }))
    );
  }
  rows.push([{ text: t(lang, 'digital_btn_store'), callback_data: 'dig:cat:all:0' }]);
  rows.push([
    { text: t(lang, 'digital_btn_my_accounts'), callback_data: 'dig:orders' },
    { text: t(lang, 'digital_btn_main_menu'), callback_data: 'menu:main' },
  ]);

  await sendOrEdit(chatId, messageId, t(lang, 'digital_menu_intro'), { inline_keyboard: rows });
}

async function loadCategory(userId, category, lang) {
  return await apiGet(userId, `/api/digital/catalog${qs({ category: category || 'all', inStockOnly: 'true', lang })}`);
}

export async function runDigitalCategoryAction({ chatId, userId, category = 'all', page = 0, messageId = null }) {
  const lang = await getUserLang(userId);
  let res;
  let ctx;
  try {
    [res, ctx] = await Promise.all([loadCategory(userId, category, lang), moneyCtx(userId)]);
  } catch (err) {
    await showError(chatId, messageId, err, lang);
    return;
  }
  if (!res.configured) return await runDigitalMenuAction({ chatId, userId, messageId });

  const items = (res.items || []).filter((p) => p.inStock);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(Number(page) || 0, totalPages - 1));
  const slice = items.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const rows = slice.map((p) => {
    const priceTxt = formatMoneyCents(p.retailCents, ctx.currency, ctx.afnRate, lang);
    const tag = p.requiresEmailActivation ? '📧' : '⚡';
    return [
      {
        text: `${tag} ${String(p.name || p.title).slice(0, 32)} — ${priceTxt}`,
        callback_data: `dig:item:${p.itemId}:${category}:${safePage}`.slice(0, 64),
      },
    ];
  });

  if (totalPages > 1) {
    const nav = [];
    if (safePage > 0) nav.push({ text: t(lang, 'digital_btn_prev'), callback_data: `dig:cat:${category}:${safePage - 1}` });
    nav.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages - 1) nav.push({ text: t(lang, 'digital_btn_next'), callback_data: `dig:cat:${category}:${safePage + 1}` });
    rows.push(nav);
  }
  rows.push([{ text: t(lang, 'digital_btn_categories'), callback_data: 'dig:menu' }]);

  const catObj = (res.categories || []).find((c) => c.id === category);
  const catLabel = catObj ? catObj.label : category;
  const header = t(lang, 'digital_category_header', { category: escapeHtml(catLabel), count: items.length });
  await sendOrEdit(chatId, messageId, header, { inline_keyboard: rows });
}

/**
 * Product by catalog item id: from its category listing (has stock/email/points fields), else the
 * generic item endpoint.
 */
async function findProduct(userId, itemId, category, lang, pointsPerUsd) {
  const id = Number(itemId);
  if (!Number.isFinite(id) || id <= 0) return null;
  try {
    const res = await loadCategory(userId, category || 'all', lang);
    const hit = (res.items || []).find((p) => Number(p.itemId) === id);
    if (hit) return hit;
  } catch {
    /* fall through */
  }
  try {
    const { item } = await apiGet(userId, `/api/catalog/items/${id}${qs({ lang })}`);
    if (!item || item.type !== 'digital') return null;
    const retailCents = Math.max(1, Math.ceil(Number(item.retailUsd) * 100));
    return {
      itemId: item.id,
      name: item.title,
      description: item.description || '',
      activationPrompt: item.instructions || null,
      inStock: item.inStock,
      requiresEmailActivation: null, // unknown here; the server asks for it on purchase
      retailCents,
      requiredPoints: reqPoints(retailCents, pointsPerUsd),
    };
  } catch {
    return null;
  }
}

export async function runDigitalProductDetailAction({ chatId, userId, productId, category = 'all', page = 0, messageId = null }) {
  const lang = await getUserLang(userId);
  let ctx;
  try {
    ctx = await moneyCtx(userId);
  } catch (err) {
    await showError(chatId, messageId, err, lang, `dig:cat:${category}:${page}`);
    return;
  }
  const p = await findProduct(userId, productId, category, lang, ctx.pointsPerUsd);
  if (!p) {
    await sendOrEdit(chatId, messageId, t(lang, 'digital_not_found'), {
      inline_keyboard: [[{ text: t(lang, 'digital_btn_back'), callback_data: `dig:cat:${category}:${page}` }]],
    });
    return;
  }

  const pts = p.requiredPoints || reqPoints(p.retailCents, ctx.pointsPerUsd);
  const priceStr = formatMoneyCents(p.retailCents, ctx.currency, ctx.afnRate, lang);
  const balStr = formatMoneyCents(ctx.wallet.balanceCents, ctx.currency, ctx.afnRate, lang);
  const desc = p.description ? `\n\n${escapeHtml(String(p.description).slice(0, 600))}` : '';
  const deliveryLine = p.requiresEmailActivation ? t(lang, 'digital_delivery_email') : t(lang, 'digital_delivery_instant');

  const text = [
    `💻 <b>${escapeHtml(p.name || p.title)}</b>`,
    '',
    deliveryLine,
    t(lang, 'digital_price_line', { price: escapeHtml(priceStr), pts }),
    t(lang, 'digital_balance_line', { bal: escapeHtml(balStr), pts: ctx.wallet.pointsBalance }),
    desc,
  ].join('\n');

  const rows = [];
  if (p.inStock === false) {
    rows.push([{ text: t(lang, 'digital_out_of_stock').replace(/<[^>]+>/g, '').slice(0, 60), callback_data: 'noop' }]);
  } else {
    rows.push([{ text: t(lang, 'digital_btn_buy_wallet', { price: priceStr }), callback_data: `dig:buy:${p.itemId}:wallet` }]);
    rows.push([{ text: t(lang, 'digital_btn_buy_points', { pts }), callback_data: `dig:buy:${p.itemId}:points` }]);
  }
  rows.push([{ text: t(lang, 'digital_btn_back'), callback_data: `dig:cat:${category}:${page}` }]);

  await sendOrEdit(chatId, messageId, text, { inline_keyboard: rows });
}

async function runDigitalBuyActionUnlocked({ chatId, userId, productId, paymentMethod = 'wallet', email = null, messageId = null }) {
  const lang = await getUserLang(userId);
  const itemId = Number(productId);
  const method = paymentMethod === 'points' ? 'points' : 'wallet';

  let order;
  try {
    order = await apiPost(userId, '/api/digital/buy', { itemId, paymentMethod: method, ...(email ? { email } : {}) });
  } catch (err) {
    // The server validates the activation email before charging anything.
    if (!email && err?.status === 400 && /email/i.test(String(err.message || ''))) {
      let name = '';
      let prompt = '';
      try {
        const { item } = await apiGet(userId, `/api/catalog/items/${itemId}${qs({ lang })}`);
        name = item?.title || '';
        prompt = item?.instructions ? `\n\n<i>${escapeHtml(item.instructions)}</i>` : '';
      } catch {
        /* name is optional */
      }
      await setUserState(userId, { mode: 'digital_email', productId: itemId, paymentMethod: method });
      await sendOrEdit(chatId, messageId, `${t(lang, 'digital_email_prompt', { name: escapeHtml(name) })}${prompt}`, {
        inline_keyboard: [[{ text: t(lang, 'digital_btn_cancel'), callback_data: 'dig:menu' }]],
      });
      return;
    }
    if (email) await clearUserState(userId);
    if (err?.code === 'INSUFFICIENT_POINTS') {
      await sendOrEdit(chatId, messageId, t(lang, 'digital_no_points'), {
        inline_keyboard: [[{ text: t(lang, 'digital_btn_earn_points'), callback_data: 'menu:referral' }]],
      });
      return;
    }
    if (err?.code === 'INSUFFICIENT_BALANCE') {
      await sendOrEdit(chatId, messageId, t(lang, 'digital_no_balance'), {
        inline_keyboard: [[{ text: t(lang, 'digital_btn_topup'), callback_data: 'menu:topup' }]],
      });
      return;
    }
    if (err?.code === 'OUT_OF_STOCK') {
      await sendOrEdit(chatId, messageId, t(lang, 'digital_out_of_stock'), {
        inline_keyboard: [[{ text: t(lang, 'digital_btn_back'), callback_data: 'dig:menu' }]],
      });
      return;
    }
    await showError(chatId, messageId, err, lang);
    return;
  }

  if (email) await clearUserState(userId);

  const keys = Array.isArray(order.deliveredKeys) ? order.deliveredKeys : [];
  const instr = Array.isArray(order.activationInstructions) ? order.activationInstructions : [];
  const keyBlock = keys.length
    ? `\n\n${t(lang, 'digital_credentials_hdr')}\n<code>${escapeHtml(keys.join('\n'))}</code>`
    : `\n\n${t(lang, 'digital_email_pending')}`;
  const instrBlock = instr.length ? `\n\n<blockquote>📌 ${escapeHtml(instr.join('\n'))}</blockquote>` : '';

  const kb = [];
  if (order.status !== 'delivered') {
    kb.push([{ text: t(lang, 'digital_btn_check'), callback_data: `dig:chk:${order.providerOrderId}`.slice(0, 64) }]);
  }
  kb.push([{ text: t(lang, 'digital_btn_my_accounts'), callback_data: 'dig:orders' }]);

  const name = (order.title && order.title[lang]) || order.productName;
  await sendOrEdit(
    chatId,
    messageId,
    `${t(lang, 'digital_order_done', {
      name: escapeHtml(name),
      id: escapeHtml(order.providerOrderId),
      status: escapeHtml(order.status),
    })}${keyBlock}${instrBlock}`,
    { inline_keyboard: kb }
  );
}

export async function runDigitalOrdersListAction({ chatId, userId, messageId = null }) {
  const lang = await getUserLang(userId);
  let list;
  try {
    list = ((await apiGet(userId, '/api/bootstrap')).digitalOrders || []).slice(0, 8);
  } catch (err) {
    await showError(chatId, messageId, err, lang, 'menu:main');
    return;
  }

  if (list.length === 0) {
    await sendOrEdit(chatId, messageId, t(lang, 'digital_orders_empty'), {
      inline_keyboard: [
        [{ text: t(lang, 'digital_btn_browse'), callback_data: 'dig:menu' }],
        [{ text: t(lang, 'digital_btn_main_menu'), callback_data: 'menu:main' }],
      ],
    });
    return;
  }

  const lines = [t(lang, 'digital_orders_title')];
  const kb = [];
  for (const o of list) {
    const name = String((o.title && o.title[lang]) || o.productName || '');
    lines.push(`• <b>${escapeHtml(name)}</b> — <i>${escapeHtml(o.status)}</i>`);
    if (o.deliveredKeys && o.deliveredKeys.length) {
      lines.push(`  🔑 <code>${escapeHtml(o.deliveredKeys.join(' | '))}</code>`);
    } else {
      kb.push([{ text: `🔄 ${name.slice(0, 26)}`, callback_data: `dig:chk:${o.providerOrderId}`.slice(0, 64) }]);
    }
  }
  kb.push([
    { text: t(lang, 'digital_btn_store'), callback_data: 'dig:menu' },
    { text: t(lang, 'digital_btn_main_menu'), callback_data: 'menu:main' },
  ]);

  await sendOrEdit(chatId, messageId, lines.join('\n'), { inline_keyboard: kb });
}

export async function runCheckDigitalOrderAction({ chatId, userId, providerOrderId, messageId = null }) {
  const lang = await getUserLang(userId);
  try {
    await apiPost(userId, '/api/digital/status', { providerOrderId: String(providerOrderId) });
  } catch (err) {
    if (err?.status === 404) return; // not this user's order
    await sendOrEdit(chatId, messageId, `❌ ${escapeHtml(apiErrorText(err, lang, t) || t(lang, 'digital_check_failed'))}`);
    return;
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
        const lang = args.lang || (await getUserLang(args.userId));
        await sendHtml(args.chatId, t(lang, 'digital_busy'));
      } catch {
        // ignore
      }
    }
  );
}
