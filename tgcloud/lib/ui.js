import { api, BotApiError } from 'sdk';
import { ActivationSetStatus, formatPrice } from './activation.js';
import {
  ALL_SERVICES,
  ALL_COUNTRIES,
  POPULAR_SERVICES,
  POPULAR_COUNTRIES,
  findServiceName,
  findCountryName,
  localCountryName,
} from './catalog.js';
import { centsToUsdString, formatMoneyCents, DEFAULT_AFN_PER_USD } from './store.js';
import { SUPPORTED_LANGUAGES, t } from './i18n.js';
import { getMe } from './server_api.js';

export const BRAND_NAME = 'Gelim';

// The Mini App is the main Gelim site (/panel), configured on the server (MINIAPP_URL / PUBLIC_URL).
// Resolved from /api/bot/me and cached per isolate; until known (or if unset) the button is omitted.
const MINI_APP_TTL_MS = 10 * 60 * 1000;
let miniAppUrlCache = { url: null, at: 0 };

export function getMiniAppUrl() {
  return miniAppUrlCache.url;
}

/** Call once per update (cheap when cached). Never throws. */
export async function refreshMiniAppUrl(tgUserId) {
  if (!tgUserId || Date.now() - miniAppUrlCache.at < MINI_APP_TTL_MS) return miniAppUrlCache.url;
  try {
    const me = await getMe(tgUserId);
    const base = String(me?.config?.miniAppUrl || '').replace(/\/+$/, '');
    miniAppUrlCache = { url: /^https:\/\//.test(base) ? `${base}/panel` : null, at: Date.now() };
  } catch {
    miniAppUrlCache = { url: miniAppUrlCache.url, at: Date.now() - MINI_APP_TTL_MS + 60 * 1000 };
  }
  return miniAppUrlCache.url;
}

/** Inline-keyboard row opening the Mini App, or [] when no URL is configured. */
export function miniAppButtonRows(text, path = '') {
  const url = miniAppUrlCache.url;
  return url ? [[{ text, web_app: { url: `${url}${path}` } }]] : [];
}
export const SERVICES_PAGE_SIZE = 12;
export const COUNTRIES_PAGE_SIZE = 10;
export const STARS_PRESET_AMOUNTS_USD = [2, 5, 10, 25, 50];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendHtml(chatId, text, replyMarkup) {
  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }
  return await api.sendMessage(payload);
}

export async function editHtml(chatId, messageId, text, replyMarkup) {
  const payload = {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }
  try {
    return await api.editMessageText(payload);
  } catch (err) {
    if (err instanceof BotApiError && err.code === 400) {
      return null;
    }
    throw err;
  }
}

export async function safeAnswerCallback(callbackQueryId, text, showAlert = false) {
  try {
    const payload = { callback_query_id: callbackQueryId };
    if (text) {
      payload.text = String(text).slice(0, 190);
      payload.show_alert = showAlert;
    }
    await api.answerCallbackQuery(payload);
  } catch (err) {
    if (err instanceof BotApiError && err.code === 400) {
      return;
    }
    throw err;
  }
}

export function buildLanguageKeyboard(currentLang = 'en', showBack = true) {
  const rows = [];
  for (let i = 0; i < SUPPORTED_LANGUAGES.length; i += 2) {
    const pair = SUPPORTED_LANGUAGES.slice(i, i + 2).map((l) => ({
      text: `${l.native}${showBack && l.code === currentLang ? ' ✓' : ''}`,
      callback_data: `setlang:${l.code}`,
    }));
    rows.push(pair);
  }
  if (showBack) {
    rows.push([{ text: t(currentLang, 'btn_main_menu'), callback_data: 'menu:main' }]);
  }
  return { inline_keyboard: rows };
}

export function getFirstStartLanguageMessage(firstName) {
  const namePart = firstName ? `, <b>${escapeHtml(firstName)}</b>` : '';
  // Sent before the user has picked a language, so it greets in every supported language.
  return [
    `👋 <b>${BRAND_NAME}</b>`,
    '',
    `Welcome${namePart}! Choose your language:`,
    'لطفاً زبان خود را انتخاب کنید:',
    'اختر لغتك · Выберите язык · Dilinizi seçin',
  ].join('\n');
}

/** `_isOwner` is ignored (kept for call-site compatibility): there is no admin in the bot. */
export function buildMainMenuKeyboard(
  _isOwner = false,
  balanceCents = null,
  lang = 'en',
  currency = 'USD',
  afnRate = DEFAULT_AFN_PER_USD
) {
  const walletLabel =
    balanceCents !== null && balanceCents !== undefined
      ? t(lang, 'btn_wallet', { bal: formatMoneyCents(balanceCents, currency, afnRate, lang) })
      : t(lang, 'btn_wallet_plain');

  const nextCur = currency === 'AFN' ? 'USD' : 'AFN';
  const curBtnLabel = t(lang, currency === 'AFN' ? 'ui_btn_cur_to_usd' : 'ui_btn_cur_to_afn');

  const rows = [
    ...miniAppButtonRows(t(lang, 'btn_open_app')),
    [
      { text: t(lang, 'btn_buy'), callback_data: 'menu:vn' },
      { text: t(lang, 'btn_smm'), callback_data: 'menu:smm' },
    ],
    [
      { text: t(lang, 'ui_btn_digital'), callback_data: 'dig:menu' },
    ],
    [
      { text: walletLabel, callback_data: 'menu:wallet' },
      { text: t(lang, 'btn_topup'), callback_data: 'menu:topup' },
    ],
    [
      { text: t(lang, 'btn_all_orders'), callback_data: 'menu:all_orders' },
      { text: t(lang, 'btn_referral'), callback_data: 'menu:referral' },
    ],
    [
      { text: curBtnLabel, callback_data: `setcur:${nextCur}:main` },
      { text: t(lang, 'btn_lang'), callback_data: 'menu:lang' },
    ],
  ];

  return { inline_keyboard: rows };
}

export function buildWalletKeyboard(lang = 'en') {
  return {
    inline_keyboard: [
      [
        { text: t(lang, 'btn_topup'), callback_data: 'menu:topup' },
        { text: t(lang, 'btn_buy'), callback_data: 'menu:smart' },
      ],
      [{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }],
    ],
  };
}

export function buildTopUpMenuKeyboard(lang = 'en') {
  return {
    inline_keyboard: [
      [{ text: t(lang, 'btn_stars_topup'), callback_data: 'topup:stars_menu' }],
      [{ text: t(lang, 'btn_crypto_topup'), callback_data: 'topup:crypto' }],
      [
        { text: t(lang, 'btn_wallet_plain'), callback_data: 'menu:wallet' },
        { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
      ],
    ],
  };
}

export function buildStarsAmountKeyboard(starsPerUsd, lang = 'en') {
  const rows = [];
  for (let i = 0; i < STARS_PRESET_AMOUNTS_USD.length; i += 2) {
    const pair = STARS_PRESET_AMOUNTS_USD.slice(i, i + 2).map((usd) => {
      const stars = Math.round(usd * starsPerUsd);
      return {
        text: `$${usd}.00 (${stars} ⭐)`,
        callback_data: `topup:stars:${usd}`,
      };
    });
    rows.push(pair);
  }
  rows.push([
    { text: t(lang, 'btn_back_topup'), callback_data: 'menu:topup' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

export function buildCountrySelectionKeyboard(
  countries = POPULAR_COUNTRIES,
  page = 0,
  mode = 'popular',
  lang = 'en'
) {
  const rows = [];
  const totalPages = Math.max(1, Math.ceil(countries.length / SERVICES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice =
    mode === 'all'
      ? countries.slice(safePage * SERVICES_PAGE_SIZE, (safePage + 1) * SERVICES_PAGE_SIZE)
      : countries.slice(0, 16);

  for (let i = 0; i < slice.length; i += 2) {
    const pair = slice.slice(i, i + 2).map((c) => ({
      text: `${c.flag} ${localCountryName(c, lang)}`,
      callback_data: `pickctry:${c.id}`,
    }));
    rows.push(pair);
  }

  if (mode === 'all' && totalPages > 1) {
    const nav = [];
    if (safePage > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `ctrys:all:${safePage - 1}` });
    }
    nav.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `ctrys:all:${safePage + 1}` });
    }
    rows.push(nav);
  }

  if (mode === 'popular') {
    rows.push([
      { text: t(lang, 'btn_all_countries_n', { n: ALL_COUNTRIES.length }), callback_data: 'ctrys:all:0' },
      { text: t(lang, 'btn_search_country'), callback_data: 'search:ctry_pick' },
    ]);
  } else if (mode === 'all') {
    rows.push([
      { text: t(lang, 'btn_popular_countries'), callback_data: 'menu:countries' },
      { text: t(lang, 'btn_search_country'), callback_data: 'search:ctry_pick' },
    ]);
  } else {
    rows.push([
      { text: t(lang, 'btn_search_country'), callback_data: 'search:ctry_pick' },
      { text: t(lang, 'btn_popular_countries'), callback_data: 'menu:countries' },
    ]);
  }

  rows.push([{ text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' }]);
  return { inline_keyboard: rows };
}

export function buildCountryServicesPriceKeyboard(countryId, items, page = 0, totalPages = 1, lang = 'en') {
  const rows = [];

  for (const s of items) {
    const priceLabel =
      s.retailPrice !== null && s.retailPrice !== undefined
        ? formatPrice(s.retailPrice)
        : t(lang, 'ui_price_live');
    const stockLabel =
      s.phones !== null && s.phones !== undefined ? ` (${s.phones})` : '';
    rows.push([
      {
        text: `${s.name} — ${priceLabel}${stockLabel}`,
        callback_data: `chkout:${s.code}:${countryId}`,
      },
    ]);
  }

  if (totalPages > 1) {
    const nav = [];
    if (page > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `svcs_in:${countryId}:${page - 1}` });
    }
    nav.push({ text: `${page + 1}/${totalPages}`, callback_data: 'noop' });
    if (page < totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `svcs_in:${countryId}:${page + 1}` });
    }
    rows.push(nav);
  }

  rows.push([
    { text: t(lang, 'btn_search_service'), callback_data: `search:svc_in:${countryId}` },
    { text: t(lang, 'btn_refresh_prices'), callback_data: `pickctry:${countryId}` },
  ]);
  rows.push([
    { text: t(lang, 'btn_back_countries'), callback_data: 'menu:countries' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  return { inline_keyboard: rows };
}

export function buildServiceSelectionKeyboard(services = POPULAR_SERVICES, page = 0, mode = 'popular', lang = 'en') {
  const rows = [];
  const totalPages = Math.max(1, Math.ceil(services.length / SERVICES_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice =
    mode === 'all'
      ? services.slice(safePage * SERVICES_PAGE_SIZE, (safePage + 1) * SERVICES_PAGE_SIZE)
      : services.slice(0, 16);

  for (let i = 0; i < slice.length; i += 2) {
    const pair = slice.slice(i, i + 2).map((s) => ({
      text: s.name,
      callback_data: `svc:${s.code}`,
    }));
    rows.push(pair);
  }

  if (mode === 'all' && totalPages > 1) {
    const nav = [];
    if (safePage > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `svcs:all:${safePage - 1}` });
    }
    nav.push({ text: `${safePage + 1}/${totalPages}`, callback_data: 'noop' });
    if (safePage < totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `svcs:all:${safePage + 1}` });
    }
    rows.push(nav);
  }

  rows.push([
    { text: t(lang, 'btn_by_country'), callback_data: 'menu:countries' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

export function buildCountryPriceKeyboard(serviceCode, items, page = 0, totalPages = 1, lang = 'en') {
  const rows = [];

  for (const c of items) {
    const priceLabel =
      c.retailPrice !== null && c.retailPrice !== undefined
        ? formatPrice(c.retailPrice)
        : t(lang, 'ui_price_live');
    const stockLabel =
      c.phones !== null && c.phones !== undefined ? ` (${c.phones})` : '';
    rows.push([
      {
        text: `${c.flag} ${localCountryName(c, lang)} — ${priceLabel}${stockLabel}`,
        callback_data: `chkout:${serviceCode}:${c.id}`,
      },
    ]);
  }

  if (totalPages > 1) {
    const nav = [];
    if (page > 0) {
      nav.push({ text: t(lang, 'btn_prev'), callback_data: `ctry:${serviceCode}:${page - 1}` });
    }
    nav.push({ text: `${page + 1}/${totalPages}`, callback_data: 'noop' });
    if (page < totalPages - 1) {
      nav.push({ text: t(lang, 'btn_next'), callback_data: `ctry:${serviceCode}:${page + 1}` });
    }
    rows.push(nav);
  }

  rows.push([
    { text: t(lang, 'btn_back_services'), callback_data: 'menu:smart' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  return { inline_keyboard: rows };
}

export function buildActivationControlKeyboard(activationId, serviceCode = '', countryId = '', lang = 'en') {
  const rows = [
    [{ text: t(lang, 'btn_check_sms'), callback_data: `chk:${activationId}` }],
    [
      {
        text: t(lang, 'btn_next_sms'),
        callback_data: `set:${activationId}:${ActivationSetStatus.REQUEST_MORE_SMS}`,
      },
      {
        text: t(lang, 'btn_complete'),
        callback_data: `set:${activationId}:${ActivationSetStatus.COMPLETE}`,
      },
    ],
    [
      {
        text: t(lang, 'btn_cancel'),
        callback_data: `set:${activationId}:${ActivationSetStatus.CANCEL}`,
      },
    ],
  ];

  if (serviceCode && countryId) {
    rows.push([
      {
        text: t(lang, 'btn_buy_another'),
        callback_data: `buy:${serviceCode}:${countryId}`,
      },
    ]);
  }

  rows.push([
    { text: t(lang, 'btn_orders'), callback_data: 'menu:orders' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);

  return { inline_keyboard: rows };
}

export function buildOrdersListKeyboard(orderRows, lang = 'en') {
  const rows = orderRows.map((o) => {
    const mark =
      o.status === 'OK' || o.status === 'COMPLETE'
        ? '✓'
        : o.status === 'CANCEL'
          ? '×'
          : '•';
    const phone = o.phoneNumber.startsWith('+') ? o.phoneNumber : `+${o.phoneNumber}`;
    return [
      {
        text: `${mark} ${phone} · ${findServiceName(o.serviceCode)}`,
        callback_data: `chk:${o.activationId}`,
      },
    ];
  });
  rows.push([
    { text: t(lang, 'btn_buy'), callback_data: 'menu:smart' },
    { text: t(lang, 'btn_main_menu'), callback_data: 'menu:main' },
  ]);
  return { inline_keyboard: rows };
}

export function getWelcomeMessage(
  firstName,
  hasApiKey,
  balanceCents = 0,
  lang = 'en',
  pointsBalance = 0,
  currency = 'USD',
  afnRate = DEFAULT_AFN_PER_USD
) {
  const statusLine = hasApiKey ? null : t(lang, 'status_setup');
  return [
    t(lang, 'welcome_title'),
    t(lang, 'welcome_tagline'),
    '',
    '<blockquote>' +
      [
        ...(statusLine ? [statusLine] : []),
        t(lang, 'wallet_line', { bal: escapeHtml(formatMoneyCents(balanceCents, currency, afnRate, lang)) }),
        t(lang, 'points_line', { pts: Number(pointsBalance || 0).toLocaleString() }),
        t(lang, 'catalog_line', {
          services: ALL_SERVICES.length.toLocaleString(),
          countries: ALL_COUNTRIES.length,
        }),
      ].join('\n') +
      '</blockquote>',
    '',
    t(lang, 'welcome_desc'),
  ].join('\n');
}

export function getHelpMessage(_isOwner, lang = 'en') {
  return t(lang, 'ui_help_user');
}

export function formatOrderStatusText(activationId, res, orderRow, lang = 'en') {
  const nowUtc = new Date().toISOString().slice(11, 19);
  const phoneLine = orderRow
    ? t(lang, 'phone_label', { phone: escapeHtml(orderRow.phoneNumber.replace(/^\+/, '')) })
    : null;
  const metaLine = orderRow
    ? `${escapeHtml(findServiceName(orderRow.serviceCode))} · ${escapeHtml(findCountryName(orderRow.countryId, lang))}`
    : null;

  const header = [];
  if (phoneLine) header.push(phoneLine);
  if (metaLine) header.push(metaLine);
  header.push(t(lang, 'act_id_label', { id: escapeHtml(activationId) }));

  if (res.state === 'OK' && res.code) {
    return [
      t(lang, 'otp_received'),
      '',
      `<blockquote>${t(lang, 'otp_code_label', { code: escapeHtml(res.code) })}</blockquote>`,
      '',
      ...header,
      '',
      `<i>${nowUtc} UTC</i>`,
    ].join('\n');
  }

  if (res.state === 'WAIT_CODE') {
    const vpnLine = orderRow
      ? `\n<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(orderRow.countryId, lang)) })}</blockquote>`
      : '';
    return [t(lang, 'waiting_sms'), '', ...header, vpnLine, '', `<i>${nowUtc} UTC</i>`]
      .filter((x) => x !== '')
      .join('\n');
  }

  if (res.state === 'WAIT_RESEND') {
    const vpnLine = orderRow
      ? `\n<blockquote>${t(lang, 'vpn_tip', { country: escapeHtml(findCountryName(orderRow.countryId, lang)) })}</blockquote>`
      : '';
    return [t(lang, 'waiting_next_sms'), '', ...header, vpnLine, '', `<i>${nowUtc} UTC</i>`]
      .filter((x) => x !== '')
      .join('\n');
  }

  if (res.state === 'CANCEL') {
    return [t(lang, 'act_cancelled'), '', ...header].join('\n');
  }

  return [
    t(lang, 'ui_status_error'),
    '',
    ...header,
    `❌ <code>${escapeHtml(res.error || res.raw)}</code>`,
  ].join('\n');
}
