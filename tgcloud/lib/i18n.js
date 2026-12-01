/**
 * Multi-language dictionary for Gelim Bot.
 * Supported: English (en), Persian (fa), Arabic (ar), Russian (ru), Turkish (tr).
 *
 * Core keys live in MESSAGES below (menus, wallet, top-up, numbers, `ui_*` for lib/ui.js,
 * `act_*` for lib/actions.js). Domain keys live in lib/locales/*.js and are merged in at the
 * bottom. Every key must exist in all 5 languages with identical {placeholders}
 * (checked by `npx tsx scripts/check-i18n.ts`).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', flag: '🌐', rtl: false },
  { code: 'fa', label: 'Persian', native: 'فارسی', flag: '🌐', rtl: true },
  { code: 'ar', label: 'Arabic', native: 'العربية', flag: '🌐', rtl: true },
  { code: 'ru', label: 'Russian', native: 'Русский', flag: '🌐', rtl: false },
  { code: 'tr', label: 'Turkish', native: 'Türkçe', flag: '🌐', rtl: false },
];

import smmLocale from './locales/smm.js';
import digitalLocale from './locales/digital.js';
import paymentsLocale from './locales/payments.js';
import botLocale from './locales/bot.js';
import adminLocale from './locales/admin.js';

const SUPPORTED_SET = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function normalizeLang(code) {
  const short = String(code || '').trim().toLowerCase().slice(0, 2);
  return SUPPORTED_SET.has(short) ? short : 'en';
}

const MESSAGES = {
  en: {
    btn_open_app: '🚀 Open Gelim',
    btn_buy: '📱 Virtual Numbers',
    btn_smm: '🌐 Social Media',
    btn_all_orders: '📦 My Orders',
    btn_smm_orders: '🌐 Social Media Orders',
    btn_currency: '💱 {cur}',
    btn_by_country: '🌍 Browse by Country',
    btn_orders: '📱 My Numbers',
    btn_wallet: '👛 Wallet · {bal}',
    btn_wallet_plain: '👛 Wallet',
    btn_topup: '➕ Top Up',
    btn_referral: '🎁 Invite & Earn',
    btn_share_invite: '📤 Share Invite Link',
    btn_lang: '🗣 Language',
    btn_stats: '📊 Stats',
    btn_gw_balance: '🏦 Gateways',
    btn_main_menu: '‹ Main Menu',
    btn_back_countries: '‹ Countries',
    btn_back_services: '‹ Services',
    btn_search_country: '🔎 Search Country',
    btn_search_service: '🔎 Search Service',
    btn_all_countries_n: '🌍 All Countries ({n})',
    btn_popular_countries: '⭐ Popular Countries',
    btn_all_services_n: 'All Services ({n})',
    btn_refresh_prices: '🔄 Refresh',
    btn_stars_topup: '⭐ Telegram Stars',
    btn_crypto_topup: '💎 Binance Pay / Crypto',
    btn_check_sms: '📩 Check SMS',
    btn_next_sms: '🔁 Next SMS',
    btn_complete: '✅ Done',
    btn_cancel: '✖️ Cancel & Refund',
    btn_buy_another: '🛒 Buy Another',
    btn_prev: '‹ Prev',
    btn_next: 'Next ›',
    btn_back_topup: '‹ Back',

    welcome_title: '<b>Gelim</b>',
    welcome_tagline: 'Make yourself at home — it’s your Gelim.',
    welcome_hi: 'Hi, <b>{name}</b> 👋',
    welcome_hi_plain: 'Welcome 👋',
    status_online: 'Status: <b>Online</b>',
    status_setup: 'Status: <b>Setup required</b> — send <code>/setkey YOUR_API_KEY</code>',
    wallet_line: '👛 Balance: <code>{bal}</code>',
    points_line: '🎁 Points: <code>{pts}</code>',
    catalog_line: '🌍 {countries} countries · {services}+ services',
    welcome_desc: 'Tap <b>Open Gelim</b> for the full store, or pick an option below.',
    smart_step1: '<b>📱 Buy a Virtual Number</b>\nPick a service to see live prices by country:',

    ref_title: '<b>🎁 Invite &amp; Earn</b>',
    ref_subtitle: 'Share your link with friends. You earn points for every new user who joins — spend them on virtual numbers and more.',
    ref_invites: 'Friends invited: <code>{n}</code>',
    ref_reward_each: 'Reward per invite: <code>+{pts} pts</code>',
    ref_points_bal: 'Your points: <code>{pts}</code>',
    ref_rate_line: 'Rate: <code>{rate} pts = $1.00</code>',
    ref_link_label: 'Your invite link (tap to copy):',
    ref_notify_referrer: '🎉 <b>A friend just joined!</b>\n\n<blockquote>Earned: <code>+{pts} pts</code>\nPoints balance: <code>{bal}</code></blockquote>',
    ref_welcome_bonus: '🎁 Welcome bonus: <code>+{pts} pts</code> added to your account.',
    paid_points_label: 'Paid: <code>{paid} pts</code> · Points left: <code>{left}</code>',
    refunded_points_line: '♻️ Refunded: <code>+{amt} pts</code> · Points balance: <code>{bal}</code>',

    lang_title: '<b>🗣 Language</b>\nChoose your language:',
    lang_updated: '✅ Language set to <b>{lang}</b>.',

    step1_country: '<b>🌍 Browse by Country</b>\nPick a country to see available services &amp; prices:',
    all_countries_title: '<b>🌍 All Countries ({n})</b>\nPick a country to see live prices:',
    step2_service: '<b>📱 Choose a Service</b>',
    country_label: 'Country: <b>{country}</b>',
    available_services: 'Available: <b>{n}</b> services',
    tap_service_hint: 'Pick a service to continue:',
    no_services_found: 'No services found. Try another country or search term.',
    search_country_prompt: '<b>🔎 Search Countries</b>\n\nSend a country name in English (e.g. <code>United Kingdom</code>, <code>USA</code>, <code>Germany</code>):',
    search_service_prompt: '<b>🔎 Search Services</b>\nCountry: <b>{country}</b>\n\nSend a service name (e.g. <code>Telegram</code>, <code>WhatsApp</code>, <code>Google</code>):',

    wallet_title: '<b>👛 Wallet</b>',
    wallet_avail: 'Balance: <code>{bal}</code>',
    wallet_dep: 'Total deposited: <code>{dep}</code>',
    wallet_spent: 'Total spent: <code>{spent}</code>',
    wallet_recent: '<b>Recent activity</b>',
    wallet_empty: '<i>No transactions yet.</i>',

    topup_title: '<b>➕ Top Up Wallet</b>',
    topup_choose: 'Choose a payment method:',
    topup_stars_desc: '⭐ <b>Telegram Stars</b> — instant (<code>{rate} Stars = $1.00</code>)',
    topup_crypto_desc: '💎 <b>Binance Pay / USDT / USDC</b> — verified automatically',
    stars_title: '<b>⭐ Top Up with Telegram Stars</b>',
    stars_rate: 'Rate: <code>{rate} Stars = $1.00</code>\nChoose an amount:',
    crypto_title: '<b>💎 Binance Pay / Crypto</b>',
    crypto_details_hdr: '<b>Payment details</b>',
    crypto_not_set: '<i>Payment details haven’t been set up yet.</i>',
    crypto_steps: 'Send the amount you want (in USD), then reply here with the amount and the TXID / Order ID.',

    insufficient_title: '<b>⚠️ Insufficient Balance</b>',
    price_label: 'Price: <code>{price}</code>',
    your_bal_label: 'Your balance: <code>{bal}</code>',
    needed_label: 'Still needed: <code>{need}</code>',
    topup_prompt: 'Top up your wallet to continue:',

    activated_title: '<b>✅ Number Activated</b>',
    phone_label: 'Number: <code>+{phone}</code>',
    paid_label: 'Paid: <code>{paid}</code> · Balance: <code>{left}</code>',
    act_id_label: 'Order ID: <code>{id}</code>',
    svc_label: 'Service: <b>{svc}</b>',
    waiting_sms_hint: '⏳ <b>Waiting for SMS</b>\n<i>Enter the number in the app, request the code, then tap <b>Check SMS</b>.</i>',
    vpn_tip: '<b>Tip for fast delivery:</b>\nConnect your VPN to <b>{country}</b> before requesting the code. No SMS? Cancel anytime for an instant refund.',

    otp_received: '<b>📩 Code Received</b>',
    otp_code_label: 'Code: <code>{code}</code>',
    waiting_sms: '<b>⏳ Waiting for SMS…</b>',
    waiting_next_sms: '<b>⏳ Waiting for the next SMS…</b>',
    act_cancelled: '<b>✖️ Activation Cancelled</b>',
    act_completed: '<b>✅ Activation Completed</b>',
    act_next_requested: '<b>🔁 Next SMS Requested</b>',
    refunded_line: '♻️ Refunded: <code>{amt}</code> · Balance: <code>{bal}</code>',

    orders_title: '<b>📱 My Numbers</b>',
    orders_empty: '<b>📱 My Numbers</b>\n\nYou haven’t bought any numbers yet.',
    orders_hint: 'Tap a number to check for SMS or manage it:',

    restricted_msg: '<b>⛔ Account Restricted</b>\nAn administrator has restricted your access.',
    unrecognized_msg: 'Sorry, I didn’t get that. Use the menu below or /help.',

    // ── lib/ui.js ──
    ui_btn_digital: '💻 Digital Accounts',
    ui_btn_cur_to_afn: '💱 USD → AFG',
    ui_btn_cur_to_usd: '💱 AFG → USD',
    ui_price_live: 'Live',
    ui_status_error: '⚠️ <b>Couldn’t check the status</b>',
    ui_help_user:
      '📖 <b>Gelim — Commands</b>\n\n' +
      '<b>👛 Wallet &amp; settings</b>\n' +
      '• /wallet — Balance &amp; recent activity\n' +
      '• /topup — Top up with Telegram Stars or crypto\n' +
      '• /currency — Show prices in USD or AFG\n' +
      '• /lang — Change language\n\n' +
      '<b>📱 Virtual Numbers</b>\n' +
      '• /start — Main menu &amp; Mini App\n' +
      '• /buy — Browse countries &amp; live prices\n' +
      '• <code>/buy &lt;service&gt; &lt;country&gt; [maxPrice]</code> — Quick order\n' +
      '• <code>/search &lt;query&gt;</code> — Find a country or service\n' +
      '• <code>/prices &lt;service&gt; &lt;country&gt;</code> — Live price &amp; stock\n' +
      '• /orders — Your recent numbers\n' +
      '• <code>/status &lt;id&gt;</code> — Check for an SMS code\n' +
      '• <code>/next &lt;id&gt;</code> — Request another SMS\n' +
      '• <code>/finish &lt;id&gt;</code> — Mark as completed\n' +
      '• <code>/cancel &lt;id&gt;</code> — Cancel &amp; refund to your wallet\n\n' +
      '<b>🌐 Social Media</b>\n' +
      '• /smm — Telegram, Instagram, TikTok, YouTube &amp; more\n' +
      '• /smmorders — Your social media orders\n\n' +
      '<b>ℹ️ Other</b>\n' +
      '• /id — Your Telegram user ID',
    ui_help_owner:
      '<b>⚙️ Owner tools</b>\n' +
      '• /stats — Revenue, costs, points &amp; profit\n' +
      '• /users [page] — Users with balances, points, orders &amp; invites\n' +
      '• /balance — Gateway balances\n' +
      '• <code>/addbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/deductbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/setpay binance|bep20|usdt_bep20|usdc_bep20 &lt;address&gt;</code>\n' +
      '• <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code> — Auto-verify Binance Pay\n' +
      '• <code>/refundstar &lt;user_id&gt; &lt;charge_id&gt;</code> — Refund a Stars payment\n' +
      '• /payconfig — Configured payment addresses\n' +
      '• <code>/setstarsrate &lt;stars_per_usd&gt;</code> — Stars rate\n' +
      '• <code>/setmarkup &lt;percent&gt;</code> — Number markup\n' +
      '• <code>/setrefpoints &lt;points&gt;</code> — Points per referral\n' +
      '• <code>/setrefbonus &lt;points&gt;</code> — Welcome bonus for invited friends\n' +
      '• <code>/setpointsrate &lt;pts_per_usd&gt;</code> — Points exchange rate\n' +
      '• <code>/setservicepoints &lt;service&gt; &lt;points|clear&gt;</code> — Per-service points price\n' +
      '• /servicepoints — Custom service point prices\n' +
      '• <code>/addpoints &lt;user_id&gt; &lt;points&gt; [note]</code> | <code>/deductpoints</code>\n' +
      '• <code>/setkey &lt;api_key&gt;</code> — Connect the SMS gateway\n' +
      '• <code>/setsmmkey &lt;api_key&gt;</code> — Connect ProSMM API v2\n' +
      '• <code>/setsmmmarkup &lt;percent&gt;</code> — Social media margin (default +25%)\n' +
      '• /syncsmm — Sync the ProSMM catalog (EN &amp; FA)\n' +
      '• <code>/setafgrate &lt;afg_per_usd&gt;</code> — AFG exchange rate (default 70)\n' +
      '• <code>/block &lt;user_id&gt;</code> | <code>/unblock &lt;user_id&gt;</code> | /blocked',

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>Gateway not connected</b>\nSend <code>/setkey YOUR_API_KEY</code> to connect it.',
    act_share_text: 'Instant virtual numbers & digital services on Gelim',
    act_link_unavailable: '<i>Not available right now.</i>',
    act_stats_title: '<b>📊 Gelim Sales &amp; Profit</b>',
    act_stats_body:
      'Users: <code>{users}</code>\n' +
      'User balances (USD): <code>{balances}</code>\n' +
      'Total deposits: <code>{deposits}</code>\n\n' +
      'Points held: <code>{points}</code>\n' +
      'Points earned / spent: <code>{earned}</code> / <code>{spent}</code>\n' +
      'Referrals: <code>{referrals}</code>\n\n' +
      'Orders: <code>{orders}</code> ({active} active · {pointsOrders} paid with points)\n' +
      'Gross revenue: <code>{revenue}</code>\n' +
      'Gateway cost: <code>{cost}</code>\n' +
      'Net profit (+{markup}%): <code>{profit}</code>',
    act_btn_users: '👥 Users & Wallets ({n})',
    act_users_header: '<b>👥 Users &amp; Wallets</b> · {total} users · page {page}/{pages}',
    act_users_empty: '<i>No users yet.</i>',
    act_users_role_owner: ' · Owner',
    act_users_role_blocked: ' · Blocked',
    act_users_link: 'User',
    act_users_balances: '   USD: <code>{usd}</code> · Points: <code>{pts}</code>',
    act_users_activity: '   Deposited: <code>{dep}</code> · Spent: <code>{spent}</code> · Orders: <code>{orders}</code> · Invites: <code>{invites}</code>',
    act_smm_balance: 'ProSMM gateway: <code>${bal}</code>',
    act_smm_not_set: 'ProSMM gateway: <i>not configured (/setsmmkey)</i>',
    admin_catalog_source_saved: '✅ Catalog source connected. {n} products pulled; the snapshot refreshes every 5 minutes.',
    admin_catalog_source_failed: '❌ Could not pull the catalog: {err}\nCheck the server URL and the export token.',
    act_balance_ok: '<b>🏦 Gateway Balances</b>\n\n<blockquote>SMS gateway: <code>${bal}</code>\n{smm}</blockquote>\n<i>Updated {time} UTC</i>',
    act_balance_failed: '⚠️ <b>Couldn’t fetch the gateway balance</b>\n<code>{err}</code>\n{smm}',
    act_balance_net_err: '⚠️ <b>Network error while fetching balances</b>\n<code>{err}</code>',
    act_pick_country_title: '<b>🌍 Choose a Country</b>',
    act_filter_line: '🔎 Filter: <code>{q}</code> ({n})',
    act_countries_available: 'Available: <b>{n}</b> countries · {stock} numbers in stock',
    act_pick_country_hint: 'Pick a country to continue:',
    act_no_countries: 'No matching countries found.',
    act_price_unavailable_title: '⚠️ <b>Price Unavailable</b>',
    act_reason_line: 'Reason: <code>{reason}</code>',
    act_no_stock: 'No live stock for this service in this country.',
    act_price_title: '<b>💵 Live Price &amp; Availability</b>',
    act_stock_line: 'In stock: <code>{n}</code>',
    act_btn_buy_now: '🛒 Buy Now — {price}',
    act_btn_all_countries: '🌍 Other Countries',
    act_prices_net_err: '⚠️ <b>Network error while loading prices</b>\n<code>{err}</code>',
    act_unavailable_title: '<b>⚠️ Number Currently Unavailable</b>',
    act_unavailable_hint: '<i>Try another country or check back in a moment.</i>',
    act_max_price_title: '<b>⚠️ Price Above Your Limit</b>',
    act_max_price_current: 'Current price: <code>{price}</code>',
    act_max_price_yours: 'Your max price: <code>{price}</code>',
    act_points_low_title: '<b>⚠️ Not Enough Points</b>',
    act_points_required: 'Required: <code>{pts} pts</code>',
    act_points_yours: 'Your points: <code>{pts}</code>',
    act_points_needed: 'Still needed: <code>{pts} pts</code>',
    act_points_hint: 'Invite friends to earn more points:',
    act_net_err_title: '<b>⚠️ Network Error</b>',
    act_net_err_desc: 'We couldn’t reach the number provider.',
    act_refund_points: '♻️ <code>{pts} pts</code> returned to your points balance.',
    act_refund_wallet: '♻️ <code>{amt}</code> returned to your wallet.',
    act_buy_failed_title: '<b>⚠️ Couldn’t Activate the Number</b>',
    act_provider_error: 'Provider error',
    act_auto_refund_cents: '♻️ Refunded: <code>+{amt}</code>',
    act_auto_refund_points: '♻️ Refunded: <code>+{pts} pts</code>',
    act_check_error: '⚠️ <b>Couldn’t check the activation status</b>\n<code>{err}</code>',
    act_order_not_found: '⛔ <b>Order not found</b>\nYou can only view and manage your own numbers.',
    act_code_already_received: '⛔ <b>SMS code already received</b>\nThis activation can no longer be cancelled for a refund.',
    act_set_failed: '⚠️ <b>Couldn’t update the activation</b>\nOrder ID: <code>{id}</code>\nReason: <code>{reason}</code>',
    act_set_net_err: '⚠️ <b>Network error while updating the status</b>\n<code>{err}</code>',
    act_purchase_in_progress: '⏳ Another purchase is in progress. Please wait a moment.',
  },

  fa: {
    btn_open_app: '🚀 ورود به گلیم',
    btn_buy: '📱 شماره مجازی',
    btn_smm: '🌐 شبکه‌های اجتماعی',
    btn_all_orders: '📦 سفارش‌های من',
    btn_smm_orders: '🌐 سفارش‌های شبکه‌های اجتماعی',
    btn_currency: '💱 {cur}',
    btn_by_country: '🌍 انتخاب بر اساس کشور',
    btn_orders: '📱 شماره‌های من',
    btn_wallet: '👛 کیف پول · {bal}',
    btn_wallet_plain: '👛 کیف پول',
    btn_topup: '➕ افزایش موجودی',
    btn_referral: '🎁 دعوت از دوستان',
    btn_share_invite: '📤 ارسال لینک دعوت',
    btn_lang: '🗣 زبان',
    btn_stats: '📊 آمار فروش',
    btn_gw_balance: '🏦 درگاه‌ها',
    btn_main_menu: '‹ منوی اصلی',
    btn_back_countries: '‹ کشورها',
    btn_back_services: '‹ سرویس‌ها',
    btn_search_country: '🔎 جست‌وجوی کشور',
    btn_search_service: '🔎 جست‌وجوی سرویس',
    btn_all_countries_n: '🌍 همه کشورها ({n})',
    btn_popular_countries: '⭐ کشورهای پرطرفدار',
    btn_all_services_n: 'همه سرویس‌ها ({n})',
    btn_refresh_prices: '🔄 به‌روزرسانی',
    btn_stars_topup: '⭐ استارز تلگرام',
    btn_crypto_topup: '💎 بایننس‌پی / ارز دیجیتال',
    btn_check_sms: '📩 دریافت کد',
    btn_next_sms: '🔁 پیامک بعدی',
    btn_complete: '✅ تمام شد',
    btn_cancel: '✖️ لغو و بازگشت وجه',
    btn_buy_another: '🛒 خرید دوباره',
    btn_prev: '‹ قبلی',
    btn_next: 'بعدی ›',
    btn_back_topup: '‹ بازگشت',

    welcome_title: '<b>گلیم</b>',
    welcome_tagline: 'راحت باش، گلیم خودت است.',
    welcome_hi: 'سلام <b>{name}</b> 👋',
    welcome_hi_plain: 'خوش آمدید 👋',
    status_online: 'وضعیت: <b>آنلاین</b>',
    status_setup: 'وضعیت: <b>نیاز به راه‌اندازی</b> — <code>/setkey YOUR_API_KEY</code> را بفرستید',
    wallet_line: '👛 موجودی: <code>{bal}</code>',
    points_line: '🎁 امتیاز: <code>{pts}</code>',
    catalog_line: '🌍 {countries} کشور · بیش از {services} سرویس',
    welcome_desc: 'برای دیدن فروشگاه کامل روی <b>ورود به گلیم</b> بزنید یا یکی از گزینه‌های زیر را انتخاب کنید.',
    smart_step1: '<b>📱 خرید شماره مجازی</b>\nسرویس موردنظر را انتخاب کنید تا قیمت لحظه‌ای کشورها را ببینید:',

    ref_title: '<b>🎁 دعوت از دوستان</b>',
    ref_subtitle: 'لینک اختصاصی‌تان را برای دوستان بفرستید. با عضویت هر کاربر جدید امتیاز می‌گیرید و می‌توانید با آن شماره مجازی و خدمات دیگر بخرید.',
    ref_invites: 'دوستان دعوت‌شده: <code>{n}</code>',
    ref_reward_each: 'پاداش هر دعوت: <code>+{pts} امتیاز</code>',
    ref_points_bal: 'امتیاز شما: <code>{pts}</code>',
    ref_rate_line: 'نرخ تبدیل: <code>{rate} امتیاز = ۱ دلار</code>',
    ref_link_label: 'لینک دعوت شما (برای کپی، روی آن بزنید):',
    ref_notify_referrer: '🎉 <b>یک دوست تازه عضو شد!</b>\n\n<blockquote>پاداش شما: <code>+{pts} امتیاز</code>\nموجودی امتیاز: <code>{bal}</code></blockquote>',
    ref_welcome_bonus: '🎁 هدیه خوش‌آمدگویی: <code>+{pts} امتیاز</code> به حساب شما اضافه شد.',
    paid_points_label: 'پرداختی: <code>{paid} امتیاز</code> · امتیاز باقی‌مانده: <code>{left}</code>',
    refunded_points_line: '♻️ بازگشت امتیاز: <code>+{amt} امتیاز</code> · موجودی امتیاز: <code>{bal}</code>',

    lang_title: '<b>🗣 زبان</b>\nزبان موردنظر خود را انتخاب کنید:',
    lang_updated: '✅ زبان به <b>{lang}</b> تغییر کرد.',

    step1_country: '<b>🌍 انتخاب کشور</b>\nیک کشور را انتخاب کنید تا سرویس‌ها و قیمت‌های لحظه‌ای را ببینید:',
    all_countries_title: '<b>🌍 همه کشورها ({n})</b>\nیک کشور را برای دیدن قیمت‌های لحظه‌ای انتخاب کنید:',
    step2_service: '<b>📱 انتخاب سرویس</b>',
    country_label: 'کشور: <b>{country}</b>',
    available_services: 'سرویس‌های موجود: <b>{n}</b>',
    tap_service_hint: 'برای ادامه، یک سرویس را انتخاب کنید:',
    no_services_found: 'سرویسی پیدا نشد. کشور یا عبارت دیگری را امتحان کنید.',
    search_country_prompt: '<b>🔎 جست‌وجوی کشور</b>\n\nنام انگلیسی کشور را بفرستید (مثلاً <code>United Kingdom</code>، <code>USA</code> یا <code>Germany</code>):',
    search_service_prompt: '<b>🔎 جست‌وجوی سرویس</b>\nکشور: <b>{country}</b>\n\nنام انگلیسی سرویس را بفرستید (مثلاً <code>Telegram</code>، <code>WhatsApp</code> یا <code>Google</code>):',

    wallet_title: '<b>👛 کیف پول</b>',
    wallet_avail: 'موجودی: <code>{bal}</code>',
    wallet_dep: 'مجموع واریزی‌ها: <code>{dep}</code>',
    wallet_spent: 'مجموع خریدها: <code>{spent}</code>',
    wallet_recent: '<b>تراکنش‌های اخیر</b>',
    wallet_empty: '<i>هنوز تراکنشی ثبت نشده است.</i>',

    topup_title: '<b>➕ افزایش موجودی کیف پول</b>',
    topup_choose: 'روش پرداخت را انتخاب کنید:',
    topup_stars_desc: '⭐ <b>استارز تلگرام</b> — آنی (<code>{rate} استارز = ۱ دلار</code>)',
    topup_crypto_desc: '💎 <b>بایننس‌پی / تتر / یواس‌دی‌سی</b> — تأیید خودکار',
    stars_title: '<b>⭐ افزایش موجودی با استارز تلگرام</b>',
    stars_rate: 'نرخ: <code>{rate} استارز = ۱ دلار</code>\nمبلغ موردنظر را انتخاب کنید:',
    crypto_title: '<b>💎 بایننس‌پی / ارز دیجیتال</b>',
    crypto_details_hdr: '<b>مشخصات واریز</b>',
    crypto_not_set: '<i>مشخصات پرداخت هنوز تنظیم نشده است.</i>',
    crypto_steps: 'مبلغ موردنظر (به دلار) را واریز کنید، سپس مبلغ و شناسه تراکنش یا شماره سفارش را همین‌جا بفرستید.',

    insufficient_title: '<b>⚠️ موجودی کافی نیست</b>',
    price_label: 'قیمت: <code>{price}</code>',
    your_bal_label: 'موجودی شما: <code>{bal}</code>',
    needed_label: 'مبلغ کسری: <code>{need}</code>',
    topup_prompt: 'برای ادامه، موجودی کیف پول خود را افزایش دهید:',

    activated_title: '<b>✅ شماره فعال شد</b>',
    phone_label: 'شماره: <code>+{phone}</code>',
    paid_label: 'پرداختی: <code>{paid}</code> · موجودی: <code>{left}</code>',
    act_id_label: 'شناسه سفارش: <code>{id}</code>',
    svc_label: 'سرویس: <b>{svc}</b>',
    waiting_sms_hint: '⏳ <b>در انتظار پیامک</b>\n<i>شماره را در برنامه وارد کنید، کد را درخواست دهید و سپس <b>دریافت کد</b> را بزنید.</i>',
    vpn_tip: '<b>نکته برای دریافت سریع کد:</b>\nپیش از درخواست کد، وی‌پی‌ان خود را به کشور <b>{country}</b> وصل کنید. اگر پیامکی نیامد، هر زمان می‌توانید سفارش را لغو کنید تا مبلغ فوراً برگردد.',

    otp_received: '<b>📩 کد تأیید دریافت شد</b>',
    otp_code_label: 'کد تأیید: <code>{code}</code>',
    waiting_sms: '<b>⏳ در انتظار پیامک…</b>',
    waiting_next_sms: '<b>⏳ در انتظار پیامک بعدی…</b>',
    act_cancelled: '<b>✖️ سفارش لغو شد</b>',
    act_completed: '<b>✅ سفارش تکمیل شد</b>',
    act_next_requested: '<b>🔁 پیامک بعدی درخواست شد</b>',
    refunded_line: '♻️ بازگشت وجه: <code>{amt}</code> · موجودی: <code>{bal}</code>',

    orders_title: '<b>📱 شماره‌های من</b>',
    orders_empty: '<b>📱 شماره‌های من</b>\n\nهنوز شماره‌ای نخریده‌اید.',
    orders_hint: 'برای دریافت کد یا مدیریت هر شماره، روی آن بزنید:',

    restricted_msg: '<b>⛔ حساب محدود شده است</b>\nدسترسی شما توسط مدیر محدود شده است.',
    unrecognized_msg: 'متوجه نشدم. از منوی زیر یا /help استفاده کنید.',

    // ── lib/ui.js ──
    ui_btn_digital: '💻 حساب‌های دیجیتال',
    ui_btn_cur_to_afn: '💱 دلار → افغانی',
    ui_btn_cur_to_usd: '💱 افغانی → دلار',
    ui_price_live: 'لحظه‌ای',
    ui_status_error: '⚠️ <b>بررسی وضعیت ممکن نشد</b>',
    ui_help_user:
      '📖 <b>راهنمای دستورات گلیم</b>\n\n' +
      '<b>👛 کیف پول و تنظیمات</b>\n' +
      '• /wallet — موجودی و تراکنش‌های اخیر\n' +
      '• /topup — افزایش موجودی با استارز تلگرام یا ارز دیجیتال\n' +
      '• /currency — نمایش قیمت‌ها به دلار یا افغانی\n' +
      '• /lang — تغییر زبان\n\n' +
      '<b>📱 شماره مجازی</b>\n' +
      '• /start — منوی اصلی و مینی‌اپ\n' +
      '• /buy — مرور کشورها و قیمت‌های لحظه‌ای\n' +
      '• <code>/buy &lt;سرویس&gt; &lt;کشور&gt; [سقف_قیمت]</code> — خرید سریع\n' +
      '• <code>/search &lt;عبارت&gt;</code> — جست‌وجوی کشور یا سرویس\n' +
      '• <code>/prices &lt;سرویس&gt; &lt;کشور&gt;</code> — قیمت و موجودی لحظه‌ای\n' +
      '• /orders — شماره‌های اخیر شما\n' +
      '• <code>/status &lt;شناسه&gt;</code> — بررسی دریافت کد پیامک\n' +
      '• <code>/next &lt;شناسه&gt;</code> — درخواست پیامک بعدی\n' +
      '• <code>/finish &lt;شناسه&gt;</code> — تکمیل سفارش\n' +
      '• <code>/cancel &lt;شناسه&gt;</code> — لغو و بازگشت وجه به کیف پول\n\n' +
      '<b>🌐 شبکه‌های اجتماعی</b>\n' +
      '• /smm — تلگرام، اینستاگرام، تیک‌تاک، یوتیوب و…\n' +
      '• /smmorders — سفارش‌های شبکه‌های اجتماعی شما\n\n' +
      '<b>ℹ️ سایر</b>\n' +
      '• /id — شناسه کاربری تلگرام شما',
    ui_help_owner:
      '<b>⚙️ ابزارهای مدیریت</b>\n' +
      '• /stats — درآمد، هزینه‌ها، امتیازها و سود\n' +
      '• /users [page] — کاربران با موجودی، امتیاز، سفارش‌ها و دعوت‌ها\n' +
      '• /balance — موجودی درگاه‌ها\n' +
      '• <code>/addbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/deductbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/setpay binance|bep20|usdt_bep20|usdc_bep20 &lt;address&gt;</code>\n' +
      '• <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code> — تأیید خودکار بایننس‌پی\n' +
      '• <code>/refundstar &lt;user_id&gt; &lt;charge_id&gt;</code> — بازگشت پرداخت استارز\n' +
      '• /payconfig — آدرس‌های پرداخت تنظیم‌شده\n' +
      '• <code>/setstarsrate &lt;stars_per_usd&gt;</code> — نرخ استارز\n' +
      '• <code>/setmarkup &lt;percent&gt;</code> — سود شماره‌ها\n' +
      '• <code>/setrefpoints &lt;points&gt;</code> — امتیاز هر دعوت\n' +
      '• <code>/setrefbonus &lt;points&gt;</code> — هدیه خوش‌آمدگویی دوستان دعوت‌شده\n' +
      '• <code>/setpointsrate &lt;pts_per_usd&gt;</code> — نرخ تبدیل امتیاز\n' +
      '• <code>/setservicepoints &lt;service&gt; &lt;points|clear&gt;</code> — قیمت امتیازی هر سرویس\n' +
      '• /servicepoints — فهرست قیمت‌های امتیازی سفارشی\n' +
      '• <code>/addpoints &lt;user_id&gt; &lt;points&gt; [note]</code> | <code>/deductpoints</code>\n' +
      '• <code>/setkey &lt;api_key&gt;</code> — اتصال درگاه پیامک\n' +
      '• <code>/setsmmkey &lt;api_key&gt;</code> — اتصال درگاه شبکه‌های اجتماعی\n' +
      '• <code>/setsmmmarkup &lt;percent&gt;</code> — سود شبکه‌های اجتماعی (پیش‌فرض ۲۵٪+)\n' +
      '• /syncsmm — همگام‌سازی فهرست خدمات شبکه‌های اجتماعی (انگلیسی و فارسی)\n' +
      '• <code>/setafgrate &lt;afg_per_usd&gt;</code> — نرخ افغانی (پیش‌فرض ۷۰)\n' +
      '• <code>/block &lt;user_id&gt;</code> | <code>/unblock &lt;user_id&gt;</code> | /blocked',

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>درگاه متصل نیست</b>\nبرای اتصال، دستور <code>/setkey YOUR_API_KEY</code> را بفرستید.',
    act_share_text: 'شماره مجازی و خدمات دیجیتال آنی در گلیم',
    act_link_unavailable: '<i>فعلاً در دسترس نیست.</i>',
    act_stats_title: '<b>📊 آمار فروش و سود گلیم</b>',
    act_stats_body:
      'کاربران: <code>{users}</code>\n' +
      'مجموع موجودی کاربران (دلار): <code>{balances}</code>\n' +
      'مجموع واریزی‌ها: <code>{deposits}</code>\n\n' +
      'امتیازهای نزد کاربران: <code>{points}</code>\n' +
      'امتیاز کسب‌شده / خرج‌شده: <code>{earned}</code> / <code>{spent}</code>\n' +
      'دعوت‌ها: <code>{referrals}</code>\n\n' +
      'سفارش‌ها: <code>{orders}</code> ({active} فعال · {pointsOrders} با امتیاز)\n' +
      'درآمد ناخالص: <code>{revenue}</code>\n' +
      'هزینه درگاه: <code>{cost}</code>\n' +
      'سود خالص (+{markup}٪): <code>{profit}</code>',
    act_btn_users: '👥 کاربران و کیف پول‌ها ({n})',
    act_users_header: '<b>👥 کاربران و کیف پول‌ها</b> · {total} کاربر · صفحه {page}/{pages}',
    act_users_empty: '<i>هنوز کاربری ثبت نشده است.</i>',
    act_users_role_owner: ' · مالک',
    act_users_role_blocked: ' · مسدود',
    act_users_link: 'کاربر',
    act_users_balances: '   دلار: <code>{usd}</code> · امتیاز: <code>{pts}</code>',
    act_users_activity: '   واریز: <code>{dep}</code> · خرید: <code>{spent}</code> · سفارش: <code>{orders}</code> · دعوت: <code>{invites}</code>',
    act_smm_balance: 'درگاه شبکه‌های اجتماعی: <code>${bal}</code>',
    act_smm_not_set: 'درگاه شبکه‌های اجتماعی: <i>تنظیم نشده (/setsmmkey)</i>',
    admin_catalog_source_saved: '✅ منبع کاتالوگ وصل شد. {n} محصول دریافت شد؛ هر ۵ دقیقه به‌روز می‌شود.',
    admin_catalog_source_failed: '❌ دریافت کاتالوگ ناموفق بود: {err}\nآدرس سرور و توکن خروجی را بررسی کنید.',
    act_balance_ok: '<b>🏦 موجودی درگاه‌ها</b>\n\n<blockquote>درگاه پیامک: <code>${bal}</code>\n{smm}</blockquote>\n<i>به‌روزرسانی: {time} به وقت جهانی</i>',
    act_balance_failed: '⚠️ <b>دریافت موجودی درگاه ممکن نشد</b>\n<code>{err}</code>\n{smm}',
    act_balance_net_err: '⚠️ <b>خطای شبکه هنگام دریافت موجودی</b>\n<code>{err}</code>',
    act_pick_country_title: '<b>🌍 انتخاب کشور</b>',
    act_filter_line: '🔎 فیلتر: <code>{q}</code> ({n})',
    act_countries_available: 'موجود: <b>{n}</b> کشور · {stock} شماره',
    act_pick_country_hint: 'برای ادامه، یک کشور را انتخاب کنید:',
    act_no_countries: 'کشوری با این مشخصات پیدا نشد.',
    act_price_unavailable_title: '⚠️ <b>قیمت در دسترس نیست</b>',
    act_reason_line: 'علت: <code>{reason}</code>',
    act_no_stock: 'برای این سرویس در این کشور فعلاً شماره‌ای موجود نیست.',
    act_price_title: '<b>💵 قیمت و موجودی لحظه‌ای</b>',
    act_stock_line: 'شماره‌های موجود: <code>{n}</code>',
    act_btn_buy_now: '🛒 خرید — {price}',
    act_btn_all_countries: '🌍 کشورهای دیگر',
    act_prices_net_err: '⚠️ <b>خطای شبکه هنگام دریافت قیمت‌ها</b>\n<code>{err}</code>',
    act_unavailable_title: '<b>⚠️ فعلاً شماره‌ای موجود نیست</b>',
    act_unavailable_hint: '<i>کشور دیگری را امتحان کنید یا کمی بعد دوباره سر بزنید.</i>',
    act_max_price_title: '<b>⚠️ قیمت بیشتر از سقف شماست</b>',
    act_max_price_current: 'قیمت فعلی: <code>{price}</code>',
    act_max_price_yours: 'سقف قیمت شما: <code>{price}</code>',
    act_points_low_title: '<b>⚠️ امتیاز کافی نیست</b>',
    act_points_required: 'امتیاز لازم: <code>{pts} امتیاز</code>',
    act_points_yours: 'امتیاز شما: <code>{pts}</code>',
    act_points_needed: 'امتیاز کسری: <code>{pts} امتیاز</code>',
    act_points_hint: 'با دعوت از دوستان امتیاز بیشتری بگیرید:',
    act_net_err_title: '<b>⚠️ خطای شبکه</b>',
    act_net_err_desc: 'ارتباط با ارائه‌دهنده شماره برقرار نشد.',
    act_refund_points: '♻️ <code>{pts} امتیاز</code> به موجودی امتیاز شما برگشت.',
    act_refund_wallet: '♻️ <code>{amt}</code> به کیف پول شما برگشت.',
    act_buy_failed_title: '<b>⚠️ فعال‌سازی شماره ممکن نشد</b>',
    act_provider_error: 'خطای ارائه‌دهنده',
    act_auto_refund_cents: '♻️ بازگشت وجه: <code>+{amt}</code>',
    act_auto_refund_points: '♻️ بازگشت امتیاز: <code>+{pts} امتیاز</code>',
    act_check_error: '⚠️ <b>بررسی وضعیت سفارش ممکن نشد</b>\n<code>{err}</code>',
    act_order_not_found: '⛔ <b>سفارش پیدا نشد</b>\nفقط می‌توانید شماره‌های خودتان را ببینید و مدیریت کنید.',
    act_code_already_received: '⛔ <b>کد پیامک قبلاً دریافت شده است</b>\nاین سفارش دیگر قابل لغو و بازگشت وجه نیست.',
    act_set_failed: '⚠️ <b>به‌روزرسانی سفارش ممکن نشد</b>\nشناسه سفارش: <code>{id}</code>\nعلت: <code>{reason}</code>',
    act_set_net_err: '⚠️ <b>خطای شبکه هنگام به‌روزرسانی وضعیت</b>\n<code>{err}</code>',
    act_purchase_in_progress: '⏳ یک خرید دیگر در حال انجام است. لطفاً چند لحظه صبر کنید.',
  },

  ar: {
    btn_open_app: '🚀 افتح گلیم',
    btn_buy: '📱 الأرقام الافتراضية',
    btn_smm: '🌐 التواصل الاجتماعي',
    btn_all_orders: '📦 طلباتي',
    btn_smm_orders: '🌐 طلبات التواصل الاجتماعي',
    btn_currency: '💱 {cur}',
    btn_by_country: '🌍 تصفّح حسب الدولة',
    btn_orders: '📱 أرقامي',
    btn_wallet: '👛 المحفظة · {bal}',
    btn_wallet_plain: '👛 المحفظة',
    btn_topup: '➕ شحن الرصيد',
    btn_referral: '🎁 ادعُ واربح',
    btn_share_invite: '📤 مشاركة رابط الدعوة',
    btn_lang: '🗣 اللغة',
    btn_stats: '📊 الإحصائيات',
    btn_gw_balance: '🏦 البوابات',
    btn_main_menu: '‹ القائمة الرئيسية',
    btn_back_countries: '‹ الدول',
    btn_back_services: '‹ الخدمات',
    btn_search_country: '🔎 ابحث عن دولة',
    btn_search_service: '🔎 ابحث عن خدمة',
    btn_all_countries_n: '🌍 جميع الدول ({n})',
    btn_popular_countries: '⭐ الدول الأكثر طلبًا',
    btn_all_services_n: 'جميع الخدمات ({n})',
    btn_refresh_prices: '🔄 تحديث',
    btn_stars_topup: '⭐ نجوم تيليجرام',
    btn_crypto_topup: '💎 باينانس باي / عملات رقمية',
    btn_check_sms: '📩 تحقّق من الرسالة',
    btn_next_sms: '🔁 رسالة أخرى',
    btn_complete: '✅ تم',
    btn_cancel: '✖️ إلغاء واسترداد',
    btn_buy_another: '🛒 شراء رقم آخر',
    btn_prev: '‹ السابق',
    btn_next: 'التالي ›',
    btn_back_topup: '‹ رجوع',

    welcome_title: '<b>Gelim</b>',
    welcome_tagline: 'خذ راحتك، گلیم بيتك.',
    welcome_hi: 'مرحبًا <b>{name}</b> 👋',
    welcome_hi_plain: 'أهلًا بك 👋',
    status_online: 'الحالة: <b>متصل</b>',
    status_setup: 'الحالة: <b>يلزم الإعداد</b> — أرسل <code>/setkey YOUR_API_KEY</code>',
    wallet_line: '👛 الرصيد: <code>{bal}</code>',
    points_line: '🎁 النقاط: <code>{pts}</code>',
    catalog_line: '🌍 {countries} دولة · أكثر من {services} خدمة',
    welcome_desc: 'اضغط <b>افتح گلیم</b> للمتجر الكامل، أو اختر من الخيارات أدناه.',
    smart_step1: '<b>📱 شراء رقم افتراضي</b>\nاختر خدمة لعرض الأسعار المباشرة حسب الدولة:',

    ref_title: '<b>🎁 ادعُ واربح</b>',
    ref_subtitle: 'شارك رابطك مع أصدقائك واحصل على نقاط عن كل مستخدم جديد ينضم، ثم استخدمها لشراء الأرقام الافتراضية وغيرها.',
    ref_invites: 'الأصدقاء المدعوون: <code>{n}</code>',
    ref_reward_each: 'مكافأة كل دعوة: <code>+{pts} نقطة</code>',
    ref_points_bal: 'نقاطك: <code>{pts}</code>',
    ref_rate_line: 'سعر التحويل: <code>{rate} نقطة = ١ دولار</code>',
    ref_link_label: 'رابط دعوتك (اضغط للنسخ):',
    ref_notify_referrer: '🎉 <b>انضم صديق جديد!</b>\n\n<blockquote>ربحت: <code>+{pts} نقطة</code>\nرصيد النقاط: <code>{bal}</code></blockquote>',
    ref_welcome_bonus: '🎁 مكافأة ترحيبية: أُضيفت <code>+{pts} نقطة</code> إلى حسابك.',
    paid_points_label: 'المدفوع: <code>{paid} نقطة</code> · النقاط المتبقية: <code>{left}</code>',
    refunded_points_line: '♻️ تم الاسترداد: <code>+{amt} نقطة</code> · رصيد النقاط: <code>{bal}</code>',

    lang_title: '<b>🗣 اللغة</b>\nاختر لغتك:',
    lang_updated: '✅ تم تغيير اللغة إلى <b>{lang}</b>.',

    step1_country: '<b>🌍 تصفّح حسب الدولة</b>\nاختر دولة لعرض الخدمات والأسعار المتاحة:',
    all_countries_title: '<b>🌍 جميع الدول ({n})</b>\nاختر دولة لعرض الأسعار المباشرة:',
    step2_service: '<b>📱 اختر الخدمة</b>',
    country_label: 'الدولة: <b>{country}</b>',
    available_services: 'المتاح: <b>{n}</b> خدمة',
    tap_service_hint: 'اختر خدمة للمتابعة:',
    no_services_found: 'لم يتم العثور على خدمات. جرّب دولة أو كلمة بحث أخرى.',
    search_country_prompt: '<b>🔎 البحث عن دولة</b>\n\nأرسل اسم الدولة بالإنجليزية (مثل <code>United Kingdom</code> أو <code>USA</code> أو <code>Germany</code>):',
    search_service_prompt: '<b>🔎 البحث عن خدمة</b>\nالدولة: <b>{country}</b>\n\nأرسل اسم الخدمة بالإنجليزية (مثل <code>Telegram</code> أو <code>WhatsApp</code> أو <code>Google</code>):',

    wallet_title: '<b>👛 المحفظة</b>',
    wallet_avail: 'الرصيد: <code>{bal}</code>',
    wallet_dep: 'إجمالي الإيداعات: <code>{dep}</code>',
    wallet_spent: 'إجمالي المصروفات: <code>{spent}</code>',
    wallet_recent: '<b>آخر العمليات</b>',
    wallet_empty: '<i>لا توجد عمليات بعد.</i>',

    topup_title: '<b>➕ شحن المحفظة</b>',
    topup_choose: 'اختر طريقة الدفع:',
    topup_stars_desc: '⭐ <b>نجوم تيليجرام</b> — فوري (<code>{rate} نجمة = ١ دولار</code>)',
    topup_crypto_desc: '💎 <b>باينانس باي / تيثر / يو إس دي سي</b> — تحقق تلقائي',
    stars_title: '<b>⭐ الشحن بنجوم تيليجرام</b>',
    stars_rate: 'السعر: <code>{rate} نجمة = ١ دولار</code>\nاختر المبلغ:',
    crypto_title: '<b>💎 باينانس باي / عملات رقمية</b>',
    crypto_details_hdr: '<b>بيانات الدفع</b>',
    crypto_not_set: '<i>لم يتم إعداد بيانات الدفع بعد.</i>',
    crypto_steps: 'أرسل المبلغ المطلوب (بالدولار)، ثم أرسل هنا المبلغ مع معرّف المعاملة أو رقم الطلب.',

    insufficient_title: '<b>⚠️ الرصيد غير كافٍ</b>',
    price_label: 'السعر: <code>{price}</code>',
    your_bal_label: 'رصيدك: <code>{bal}</code>',
    needed_label: 'المبلغ الناقص: <code>{need}</code>',
    topup_prompt: 'اشحن محفظتك للمتابعة:',

    activated_title: '<b>✅ تم تفعيل الرقم</b>',
    phone_label: 'الرقم: <code>+{phone}</code>',
    paid_label: 'المدفوع: <code>{paid}</code> · الرصيد: <code>{left}</code>',
    act_id_label: 'رقم الطلب: <code>{id}</code>',
    svc_label: 'الخدمة: <b>{svc}</b>',
    waiting_sms_hint: '⏳ <b>بانتظار الرسالة</b>\n<i>أدخل الرقم في التطبيق واطلب الرمز، ثم اضغط <b>تحقّق من الرسالة</b>.</i>',
    vpn_tip: '<b>نصيحة لاستلام الرمز بسرعة:</b>\nاتصل عبر «في بي إن» بخادم في <b>{country}</b> قبل طلب الرمز. لم تصلك الرسالة؟ ألغِ الطلب في أي وقت لاسترداد فوري.',

    otp_received: '<b>📩 تم استلام رمز التحقق</b>',
    otp_code_label: 'الرمز: <code>{code}</code>',
    waiting_sms: '<b>⏳ بانتظار الرسالة…</b>',
    waiting_next_sms: '<b>⏳ بانتظار الرسالة التالية…</b>',
    act_cancelled: '<b>✖️ تم إلغاء التفعيل</b>',
    act_completed: '<b>✅ اكتمل التفعيل</b>',
    act_next_requested: '<b>🔁 تم طلب رسالة أخرى</b>',
    refunded_line: '♻️ تم الاسترداد: <code>{amt}</code> · الرصيد: <code>{bal}</code>',

    orders_title: '<b>📱 أرقامي</b>',
    orders_empty: '<b>📱 أرقامي</b>\n\nلم تشترِ أي رقم بعد.',
    orders_hint: 'اضغط على رقم للتحقق من الرسائل أو لإدارته:',

    restricted_msg: '<b>⛔ الحساب مقيّد</b>\nقامت الإدارة بتقييد وصولك.',
    unrecognized_msg: 'لم أفهم طلبك. استخدم القائمة أدناه أو /help.',

    // ── lib/ui.js ──
    ui_btn_digital: '💻 الحسابات الرقمية',
    ui_btn_cur_to_afn: '💱 دولار → أفغاني',
    ui_btn_cur_to_usd: '💱 أفغاني → دولار',
    ui_price_live: 'مباشر',
    ui_status_error: '⚠️ <b>تعذّر التحقق من الحالة</b>',
    ui_help_user:
      '📖 <b>أوامر گلیم</b>\n\n' +
      '<b>👛 المحفظة والإعدادات</b>\n' +
      '• /wallet — الرصيد وآخر العمليات\n' +
      '• /topup — الشحن بنجوم تيليجرام أو العملات الرقمية\n' +
      '• /currency — عرض الأسعار بالدولار أو الأفغاني\n' +
      '• /lang — تغيير اللغة\n\n' +
      '<b>📱 الأرقام الافتراضية</b>\n' +
      '• /start — القائمة الرئيسية والتطبيق المصغّر\n' +
      '• /buy — تصفّح الدول والأسعار المباشرة\n' +
      '• <code>/buy &lt;الخدمة&gt; &lt;الدولة&gt; [أعلى_سعر]</code> — طلب سريع\n' +
      '• <code>/search &lt;كلمة_البحث&gt;</code> — البحث عن دولة أو خدمة\n' +
      '• <code>/prices &lt;الخدمة&gt; &lt;الدولة&gt;</code> — السعر والمخزون المباشر\n' +
      '• /orders — أرقامك الأخيرة\n' +
      '• <code>/status &lt;المعرّف&gt;</code> — التحقق من وصول رمز التحقق\n' +
      '• <code>/next &lt;المعرّف&gt;</code> — طلب رسالة أخرى\n' +
      '• <code>/finish &lt;المعرّف&gt;</code> — إنهاء التفعيل\n' +
      '• <code>/cancel &lt;المعرّف&gt;</code> — إلغاء واسترداد إلى المحفظة\n\n' +
      '<b>🌐 التواصل الاجتماعي</b>\n' +
      '• /smm — تيليجرام وإنستغرام وتيك توك ويوتيوب وغيرها\n' +
      '• /smmorders — طلباتك في التواصل الاجتماعي\n\n' +
      '<b>ℹ️ أخرى</b>\n' +
      '• /id — معرّفك في تيليجرام',
    ui_help_owner:
      '<b>⚙️ أدوات المالك</b>\n' +
      '• /stats — الإيرادات والتكاليف والنقاط والأرباح\n' +
      '• /users [page] — المستخدمون مع الأرصدة والنقاط والطلبات والدعوات\n' +
      '• /balance — أرصدة البوابات\n' +
      '• <code>/addbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/deductbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/setpay binance|bep20|usdt_bep20|usdc_bep20 &lt;address&gt;</code>\n' +
      '• <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code> — تحقق تلقائي من باينانس باي\n' +
      '• <code>/refundstar &lt;user_id&gt; &lt;charge_id&gt;</code> — استرداد دفعة نجوم\n' +
      '• /payconfig — عناوين الدفع المُعدّة\n' +
      '• <code>/setstarsrate &lt;stars_per_usd&gt;</code> — سعر النجوم\n' +
      '• <code>/setmarkup &lt;percent&gt;</code> — هامش الأرقام\n' +
      '• <code>/setrefpoints &lt;points&gt;</code> — نقاط كل دعوة\n' +
      '• <code>/setrefbonus &lt;points&gt;</code> — المكافأة الترحيبية للمدعوين\n' +
      '• <code>/setpointsrate &lt;pts_per_usd&gt;</code> — سعر تحويل النقاط\n' +
      '• <code>/setservicepoints &lt;service&gt; &lt;points|clear&gt;</code> — سعر النقاط لكل خدمة\n' +
      '• /servicepoints — أسعار النقاط المخصصة\n' +
      '• <code>/addpoints &lt;user_id&gt; &lt;points&gt; [note]</code> | <code>/deductpoints</code>\n' +
      '• <code>/setkey &lt;api_key&gt;</code> — ربط بوابة الرسائل\n' +
      '• <code>/setsmmkey &lt;api_key&gt;</code> — ربط بوابة الشبكات الاجتماعية\n' +
      '• <code>/setsmmmarkup &lt;percent&gt;</code> — هامش التواصل الاجتماعي (الافتراضي +٢٥٪)\n' +
      '• /syncsmm — مزامنة قائمة خدمات الشبكات الاجتماعية (الإنجليزية والفارسية)\n' +
      '• <code>/setafgrate &lt;afg_per_usd&gt;</code> — سعر الأفغاني (الافتراضي ٧٠)\n' +
      '• <code>/block &lt;user_id&gt;</code> | <code>/unblock &lt;user_id&gt;</code> | /blocked',

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>البوابة غير متصلة</b>\nأرسل <code>/setkey YOUR_API_KEY</code> لربطها.',
    act_share_text: 'أرقام افتراضية وخدمات رقمية فورية على گلیم',
    act_link_unavailable: '<i>غير متاح حاليًا.</i>',
    act_stats_title: '<b>📊 مبيعات وأرباح گلیم</b>',
    act_stats_body:
      'المستخدمون: <code>{users}</code>\n' +
      'أرصدة المستخدمين (دولار): <code>{balances}</code>\n' +
      'إجمالي الإيداعات: <code>{deposits}</code>\n\n' +
      'النقاط لدى المستخدمين: <code>{points}</code>\n' +
      'النقاط المكتسبة / المصروفة: <code>{earned}</code> / <code>{spent}</code>\n' +
      'الدعوات: <code>{referrals}</code>\n\n' +
      'الطلبات: <code>{orders}</code> ({active} نشط · {pointsOrders} بالنقاط)\n' +
      'إجمالي الإيرادات: <code>{revenue}</code>\n' +
      'تكلفة البوابة: <code>{cost}</code>\n' +
      'صافي الربح (+{markup}٪): <code>{profit}</code>',
    act_btn_users: '👥 المستخدمون والمحافظ ({n})',
    act_users_header: '<b>👥 المستخدمون والمحافظ</b> · {total} مستخدم · صفحة {page}/{pages}',
    act_users_empty: '<i>لا يوجد مستخدمون بعد.</i>',
    act_users_role_owner: ' · المالك',
    act_users_role_blocked: ' · محظور',
    act_users_link: 'مستخدم',
    act_users_balances: '   دولار: <code>{usd}</code> · النقاط: <code>{pts}</code>',
    act_users_activity: '   إيداع: <code>{dep}</code> · مصروف: <code>{spent}</code> · طلبات: <code>{orders}</code> · دعوات: <code>{invites}</code>',
    act_smm_balance: 'بوابة الشبكات الاجتماعية: <code>${bal}</code>',
    act_smm_not_set: 'بوابة الشبكات الاجتماعية: <i>غير مُعدّة (/setsmmkey)</i>',
    admin_catalog_source_saved: '✅ تم ربط مصدر الكتالوج. تم جلب {n} منتجًا، ويُحدَّث كل ٥ دقائق.',
    admin_catalog_source_failed: '❌ تعذّر جلب الكتالوج: {err}\nتحقّق من عنوان الخادم ورمز التصدير.',
    act_balance_ok: '<b>🏦 أرصدة البوابات</b>\n\n<blockquote>بوابة الرسائل: <code>${bal}</code>\n{smm}</blockquote>\n<i>آخر تحديث: {time} بالتوقيت العالمي</i>',
    act_balance_failed: '⚠️ <b>تعذّر جلب رصيد البوابة</b>\n<code>{err}</code>\n{smm}',
    act_balance_net_err: '⚠️ <b>خطأ في الشبكة أثناء جلب الأرصدة</b>\n<code>{err}</code>',
    act_pick_country_title: '<b>🌍 اختر الدولة</b>',
    act_filter_line: '🔎 التصفية: <code>{q}</code> ({n})',
    act_countries_available: 'المتاح: <b>{n}</b> دولة · {stock} رقم في المخزون',
    act_pick_country_hint: 'اختر دولة للمتابعة:',
    act_no_countries: 'لم يتم العثور على دول مطابقة.',
    act_price_unavailable_title: '⚠️ <b>السعر غير متاح</b>',
    act_reason_line: 'السبب: <code>{reason}</code>',
    act_no_stock: 'لا يوجد مخزون حاليًا لهذه الخدمة في هذه الدولة.',
    act_price_title: '<b>💵 السعر والتوفر المباشر</b>',
    act_stock_line: 'المتوفر: <code>{n}</code>',
    act_btn_buy_now: '🛒 اشترِ الآن — {price}',
    act_btn_all_countries: '🌍 دول أخرى',
    act_prices_net_err: '⚠️ <b>خطأ في الشبكة أثناء تحميل الأسعار</b>\n<code>{err}</code>',
    act_unavailable_title: '<b>⚠️ الرقم غير متاح حاليًا</b>',
    act_unavailable_hint: '<i>جرّب دولة أخرى أو عد بعد قليل.</i>',
    act_max_price_title: '<b>⚠️ السعر أعلى من حدّك</b>',
    act_max_price_current: 'السعر الحالي: <code>{price}</code>',
    act_max_price_yours: 'حدّك الأقصى: <code>{price}</code>',
    act_points_low_title: '<b>⚠️ النقاط غير كافية</b>',
    act_points_required: 'المطلوب: <code>{pts} نقطة</code>',
    act_points_yours: 'نقاطك: <code>{pts}</code>',
    act_points_needed: 'الناقص: <code>{pts} نقطة</code>',
    act_points_hint: 'ادعُ أصدقاءك لكسب المزيد من النقاط:',
    act_net_err_title: '<b>⚠️ خطأ في الشبكة</b>',
    act_net_err_desc: 'تعذّر الاتصال بمزوّد الأرقام.',
    act_refund_points: '♻️ أُعيدت <code>{pts} نقطة</code> إلى رصيد نقاطك.',
    act_refund_wallet: '♻️ أُعيد <code>{amt}</code> إلى محفظتك.',
    act_buy_failed_title: '<b>⚠️ تعذّر تفعيل الرقم</b>',
    act_provider_error: 'خطأ من المزوّد',
    act_auto_refund_cents: '♻️ تم الاسترداد: <code>+{amt}</code>',
    act_auto_refund_points: '♻️ تم الاسترداد: <code>+{pts} نقطة</code>',
    act_check_error: '⚠️ <b>تعذّر التحقق من حالة التفعيل</b>\n<code>{err}</code>',
    act_order_not_found: '⛔ <b>الطلب غير موجود</b>\nيمكنك عرض وإدارة أرقامك فقط.',
    act_code_already_received: '⛔ <b>تم استلام رمز التحقق مسبقًا</b>\nلم يعد بالإمكان إلغاء هذا التفعيل واسترداد المبلغ.',
    act_set_failed: '⚠️ <b>تعذّر تحديث التفعيل</b>\nرقم الطلب: <code>{id}</code>\nالسبب: <code>{reason}</code>',
    act_set_net_err: '⚠️ <b>خطأ في الشبكة أثناء تحديث الحالة</b>\n<code>{err}</code>',
    act_purchase_in_progress: '⏳ هناك عملية شراء أخرى قيد التنفيذ. يُرجى الانتظار قليلًا.',
  },

  ru: {
    btn_open_app: '🚀 Открыть Gelim',
    btn_buy: '📱 Виртуальные номера',
    btn_smm: '🌐 Соцсети',
    btn_all_orders: '📦 Мои заказы',
    btn_smm_orders: '🌐 Заказы в соцсетях',
    btn_currency: '💱 {cur}',
    btn_by_country: '🌍 По странам',
    btn_orders: '📱 Мои номера',
    btn_wallet: '👛 Кошелёк · {bal}',
    btn_wallet_plain: '👛 Кошелёк',
    btn_topup: '➕ Пополнить',
    btn_referral: '🎁 Пригласить друзей',
    btn_share_invite: '📤 Поделиться ссылкой',
    btn_lang: '🗣 Язык',
    btn_stats: '📊 Статистика',
    btn_gw_balance: '🏦 Шлюзы',
    btn_main_menu: '‹ Главное меню',
    btn_back_countries: '‹ Страны',
    btn_back_services: '‹ Сервисы',
    btn_search_country: '🔎 Найти страну',
    btn_search_service: '🔎 Найти сервис',
    btn_all_countries_n: '🌍 Все страны ({n})',
    btn_popular_countries: '⭐ Популярные страны',
    btn_all_services_n: 'Все сервисы ({n})',
    btn_refresh_prices: '🔄 Обновить',
    btn_stars_topup: '⭐ Звёзды Telegram',
    btn_crypto_topup: '💎 Binance Pay / Криптовалюта',
    btn_check_sms: '📩 Проверить СМС',
    btn_next_sms: '🔁 Ещё СМС',
    btn_complete: '✅ Готово',
    btn_cancel: '✖️ Отменить и вернуть',
    btn_buy_another: '🛒 Купить ещё',
    btn_prev: '‹ Назад',
    btn_next: 'Далее ›',
    btn_back_topup: '‹ Назад',

    welcome_title: '<b>Gelim</b>',
    welcome_tagline: 'Располагайтесь — это ваш Gelim.',
    welcome_hi: 'Привет, <b>{name}</b> 👋',
    welcome_hi_plain: 'Добро пожаловать 👋',
    status_online: 'Статус: <b>Онлайн</b>',
    status_setup: 'Статус: <b>Нужна настройка</b> — отправьте <code>/setkey YOUR_API_KEY</code>',
    wallet_line: '👛 Баланс: <code>{bal}</code>',
    points_line: '🎁 Баллы: <code>{pts}</code>',
    catalog_line: '🌍 Стран: {countries} · сервисов: {services}+',
    welcome_desc: 'Нажмите <b>Открыть Gelim</b>, чтобы перейти в магазин, или выберите действие ниже.',
    smart_step1: '<b>📱 Купить виртуальный номер</b>\nВыберите сервис, чтобы увидеть актуальные цены по странам:',

    ref_title: '<b>🎁 Приглашайте друзей</b>',
    ref_subtitle: 'Поделитесь ссылкой с друзьями. За каждого нового пользователя вы получаете баллы — тратьте их на виртуальные номера и другие услуги.',
    ref_invites: 'Приглашено друзей: <code>{n}</code>',
    ref_reward_each: 'Бонус за приглашение: <code>+{pts}</code> баллов',
    ref_points_bal: 'Ваши баллы: <code>{pts}</code>',
    ref_rate_line: 'Курс: <code>{rate} баллов = $1.00</code>',
    ref_link_label: 'Ваша ссылка-приглашение (нажмите, чтобы скопировать):',
    ref_notify_referrer: '🎉 <b>По вашей ссылке присоединился друг!</b>\n\n<blockquote>Начислено баллов: <code>+{pts}</code>\nБаланс баллов: <code>{bal}</code></blockquote>',
    ref_welcome_bonus: '🎁 Приветственный бонус: на ваш счёт начислено <code>+{pts}</code> баллов.',
    paid_points_label: 'Списано баллов: <code>{paid}</code> · Осталось: <code>{left}</code>',
    refunded_points_line: '♻️ Возвращено баллов: <code>+{amt}</code> · Баланс баллов: <code>{bal}</code>',

    lang_title: '<b>🗣 Язык</b>\nВыберите язык:',
    lang_updated: '✅ Язык изменён на <b>{lang}</b>.',

    step1_country: '<b>🌍 Выбор страны</b>\nВыберите страну, чтобы увидеть доступные сервисы и цены:',
    all_countries_title: '<b>🌍 Все страны ({n})</b>\nВыберите страну, чтобы увидеть актуальные цены:',
    step2_service: '<b>📱 Выбор сервиса</b>',
    country_label: 'Страна: <b>{country}</b>',
    available_services: 'Доступно сервисов: <b>{n}</b>',
    tap_service_hint: 'Выберите сервис, чтобы продолжить:',
    no_services_found: 'Сервисы не найдены. Попробуйте другую страну или запрос.',
    search_country_prompt: '<b>🔎 Поиск страны</b>\n\nОтправьте название страны на английском (например, <code>United Kingdom</code>, <code>USA</code>, <code>Germany</code>):',
    search_service_prompt: '<b>🔎 Поиск сервиса</b>\nСтрана: <b>{country}</b>\n\nОтправьте название сервиса на английском (например, <code>Telegram</code>, <code>WhatsApp</code>, <code>Google</code>):',

    wallet_title: '<b>👛 Кошелёк</b>',
    wallet_avail: 'Баланс: <code>{bal}</code>',
    wallet_dep: 'Всего пополнено: <code>{dep}</code>',
    wallet_spent: 'Всего потрачено: <code>{spent}</code>',
    wallet_recent: '<b>Последние операции</b>',
    wallet_empty: '<i>Операций пока нет.</i>',

    topup_title: '<b>➕ Пополнение кошелька</b>',
    topup_choose: 'Выберите способ оплаты:',
    topup_stars_desc: '⭐ <b>Звёзды Telegram</b> — мгновенно (<code>{rate} звёзд = $1.00</code>)',
    topup_crypto_desc: '💎 <b>Binance Pay / USDT / USDC</b> — автоматическая проверка',
    stars_title: '<b>⭐ Пополнение Звёздами Telegram</b>',
    stars_rate: 'Курс: <code>{rate} звёзд = $1.00</code>\nВыберите сумму:',
    crypto_title: '<b>💎 Binance Pay / Криптовалюта</b>',
    crypto_details_hdr: '<b>Реквизиты для оплаты</b>',
    crypto_not_set: '<i>Реквизиты для оплаты пока не настроены.</i>',
    crypto_steps: 'Переведите нужную сумму (в долларах), затем отправьте сюда сумму и хеш транзакции (TxID) или номер заказа.',

    insufficient_title: '<b>⚠️ Недостаточно средств</b>',
    price_label: 'Цена: <code>{price}</code>',
    your_bal_label: 'Ваш баланс: <code>{bal}</code>',
    needed_label: 'Не хватает: <code>{need}</code>',
    topup_prompt: 'Пополните кошелёк, чтобы продолжить:',

    activated_title: '<b>✅ Номер активирован</b>',
    phone_label: 'Номер: <code>+{phone}</code>',
    paid_label: 'Оплачено: <code>{paid}</code> · Баланс: <code>{left}</code>',
    act_id_label: 'Номер заказа: <code>{id}</code>',
    svc_label: 'Сервис: <b>{svc}</b>',
    waiting_sms_hint: '⏳ <b>Ожидаем СМС</b>\n<i>Введите номер в приложении, запросите код и нажмите <b>Проверить СМС</b>.</i>',
    vpn_tip: '<b>Совет для быстрой доставки:</b>\nПодключите VPN к стране <b>{country}</b> перед запросом кода. СМС не пришло? Отмените заказ в любой момент — деньги вернутся сразу.',

    otp_received: '<b>📩 Код получен</b>',
    otp_code_label: 'Код: <code>{code}</code>',
    waiting_sms: '<b>⏳ Ожидаем СМС…</b>',
    waiting_next_sms: '<b>⏳ Ожидаем следующее СМС…</b>',
    act_cancelled: '<b>✖️ Активация отменена</b>',
    act_completed: '<b>✅ Активация завершена</b>',
    act_next_requested: '<b>🔁 Запрошено ещё одно СМС</b>',
    refunded_line: '♻️ Возвращено: <code>{amt}</code> · Баланс: <code>{bal}</code>',

    orders_title: '<b>📱 Мои номера</b>',
    orders_empty: '<b>📱 Мои номера</b>\n\nВы ещё не покупали номера.',
    orders_hint: 'Нажмите на номер, чтобы проверить СМС или управлять им:',

    restricted_msg: '<b>⛔ Доступ ограничен</b>\nАдминистратор ограничил ваш доступ.',
    unrecognized_msg: 'Не понял команду. Воспользуйтесь меню ниже или /help.',

    // ── lib/ui.js ──
    ui_btn_digital: '💻 Цифровые аккаунты',
    ui_btn_cur_to_afn: '💱 Доллары → афгани',
    ui_btn_cur_to_usd: '💱 Афгани → доллары',
    ui_price_live: 'Онлайн',
    ui_status_error: '⚠️ <b>Не удалось проверить статус</b>',
    ui_help_user:
      '📖 <b>Команды Gelim</b>\n\n' +
      '<b>👛 Кошелёк и настройки</b>\n' +
      '• /wallet — Баланс и последние операции\n' +
      '• /topup — Пополнение Звёздами Telegram или криптовалютой\n' +
      '• /currency — Цены в долларах или афгани\n' +
      '• /lang — Сменить язык\n\n' +
      '<b>📱 Виртуальные номера</b>\n' +
      '• /start — Главное меню и мини-приложение\n' +
      '• /buy — Страны и актуальные цены\n' +
      '• <code>/buy &lt;service&gt; &lt;country&gt; [maxPrice]</code> — Быстрый заказ\n' +
      '• <code>/search &lt;query&gt;</code> — Найти страну или сервис\n' +
      '• <code>/prices &lt;service&gt; &lt;country&gt;</code> — Цена и наличие\n' +
      '• /orders — Ваши последние номера\n' +
      '• <code>/status &lt;id&gt;</code> — Проверить СМС-код\n' +
      '• <code>/next &lt;id&gt;</code> — Запросить ещё одно СМС\n' +
      '• <code>/finish &lt;id&gt;</code> — Завершить активацию\n' +
      '• <code>/cancel &lt;id&gt;</code> — Отменить и вернуть деньги в кошелёк\n\n' +
      '<b>🌐 Соцсети</b>\n' +
      '• /smm — Telegram, Instagram, TikTok, YouTube и другие\n' +
      '• /smmorders — Ваши заказы в соцсетях\n\n' +
      '<b>ℹ️ Прочее</b>\n' +
      '• /id — Ваш идентификатор в Telegram',
    ui_help_owner:
      '<b>⚙️ Инструменты владельца</b>\n' +
      '• /stats — Выручка, затраты, баллы и прибыль\n' +
      '• /users [page] — Пользователи: балансы, баллы, заказы и приглашения\n' +
      '• /balance — Балансы шлюзов\n' +
      '• <code>/addbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/deductbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/setpay binance|bep20|usdt_bep20|usdc_bep20 &lt;address&gt;</code>\n' +
      '• <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code> — Автопроверка Binance Pay\n' +
      '• <code>/refundstar &lt;user_id&gt; &lt;charge_id&gt;</code> — Возврат платежа в Звёздах\n' +
      '• /payconfig — Настроенные платёжные адреса\n' +
      '• <code>/setstarsrate &lt;stars_per_usd&gt;</code> — Курс звёзд\n' +
      '• <code>/setmarkup &lt;percent&gt;</code> — Наценка на номера\n' +
      '• <code>/setrefpoints &lt;points&gt;</code> — Баллы за приглашение\n' +
      '• <code>/setrefbonus &lt;points&gt;</code> — Приветственный бонус приглашённым\n' +
      '• <code>/setpointsrate &lt;pts_per_usd&gt;</code> — Курс баллов\n' +
      '• <code>/setservicepoints &lt;service&gt; &lt;points|clear&gt;</code> — Цена сервиса в баллах\n' +
      '• /servicepoints — Индивидуальные цены в баллах\n' +
      '• <code>/addpoints &lt;user_id&gt; &lt;points&gt; [note]</code> | <code>/deductpoints</code>\n' +
      '• <code>/setkey &lt;api_key&gt;</code> — Подключить СМС-шлюз\n' +
      '• <code>/setsmmkey &lt;api_key&gt;</code> — Подключить ProSMM API v2\n' +
      '• <code>/setsmmmarkup &lt;percent&gt;</code> — Наценка на соцсети (по умолчанию +25%)\n' +
      '• /syncsmm — Синхронизировать каталог ProSMM (английский и фарси)\n' +
      '• <code>/setafgrate &lt;afg_per_usd&gt;</code> — Курс афгани (по умолчанию 70)\n' +
      '• <code>/block &lt;user_id&gt;</code> | <code>/unblock &lt;user_id&gt;</code> | /blocked',

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>Шлюз не подключён</b>\nОтправьте <code>/setkey YOUR_API_KEY</code>, чтобы подключить его.',
    act_share_text: 'Виртуальные номера и цифровые услуги мгновенно — в Gelim',
    act_link_unavailable: '<i>Сейчас недоступно.</i>',
    act_stats_title: '<b>📊 Продажи и прибыль Gelim</b>',
    act_stats_body:
      'Пользователи: <code>{users}</code>\n' +
      'Балансы пользователей (USD): <code>{balances}</code>\n' +
      'Всего пополнений: <code>{deposits}</code>\n\n' +
      'Баллы у пользователей: <code>{points}</code>\n' +
      'Баллов начислено / потрачено: <code>{earned}</code> / <code>{spent}</code>\n' +
      'Приглашения: <code>{referrals}</code>\n\n' +
      'Заказы: <code>{orders}</code> (активных: {active} · за баллы: {pointsOrders})\n' +
      'Валовая выручка: <code>{revenue}</code>\n' +
      'Затраты на шлюз: <code>{cost}</code>\n' +
      'Чистая прибыль (+{markup}%): <code>{profit}</code>',
    act_btn_users: '👥 Пользователи и кошельки ({n})',
    act_users_header: '<b>👥 Пользователи и кошельки</b> · всего {total} · стр. {page}/{pages}',
    act_users_empty: '<i>Пользователей пока нет.</i>',
    act_users_role_owner: ' · Владелец',
    act_users_role_blocked: ' · Заблокирован',
    act_users_link: 'Пользователь',
    act_users_balances: '   USD: <code>{usd}</code> · Баллы: <code>{pts}</code>',
    act_users_activity: '   Пополнено: <code>{dep}</code> · Потрачено: <code>{spent}</code> · Заказы: <code>{orders}</code> · Приглашения: <code>{invites}</code>',
    act_smm_balance: 'Шлюз ProSMM: <code>${bal}</code>',
    act_smm_not_set: 'Шлюз ProSMM: <i>не настроен (/setsmmkey)</i>',
    admin_catalog_source_saved: '✅ Источник каталога подключён. Загружено товаров: {n}; обновление каждые 5 минут.',
    admin_catalog_source_failed: '❌ Не удалось загрузить каталог: {err}\nПроверьте адрес сервера и токен экспорта.',
    act_balance_ok: '<b>🏦 Балансы шлюзов</b>\n\n<blockquote>СМС-шлюз: <code>${bal}</code>\n{smm}</blockquote>\n<i>Обновлено в {time} UTC</i>',
    act_balance_failed: '⚠️ <b>Не удалось получить баланс шлюза</b>\n<code>{err}</code>\n{smm}',
    act_balance_net_err: '⚠️ <b>Ошибка сети при получении балансов</b>\n<code>{err}</code>',
    act_pick_country_title: '<b>🌍 Выбор страны</b>',
    act_filter_line: '🔎 Фильтр: <code>{q}</code> ({n})',
    act_countries_available: 'Доступно стран: <b>{n}</b> · номеров в наличии: {stock}',
    act_pick_country_hint: 'Выберите страну, чтобы продолжить:',
    act_no_countries: 'Подходящие страны не найдены.',
    act_price_unavailable_title: '⚠️ <b>Цена недоступна</b>',
    act_reason_line: 'Причина: <code>{reason}</code>',
    act_no_stock: 'Для этого сервиса в этой стране сейчас нет номеров.',
    act_price_title: '<b>💵 Актуальная цена и наличие</b>',
    act_stock_line: 'В наличии: <code>{n}</code>',
    act_btn_buy_now: '🛒 Купить — {price}',
    act_btn_all_countries: '🌍 Другие страны',
    act_prices_net_err: '⚠️ <b>Ошибка сети при загрузке цен</b>\n<code>{err}</code>',
    act_unavailable_title: '<b>⚠️ Номер сейчас недоступен</b>',
    act_unavailable_hint: '<i>Попробуйте другую страну или загляните чуть позже.</i>',
    act_max_price_title: '<b>⚠️ Цена выше вашего лимита</b>',
    act_max_price_current: 'Текущая цена: <code>{price}</code>',
    act_max_price_yours: 'Ваш лимит: <code>{price}</code>',
    act_points_low_title: '<b>⚠️ Недостаточно баллов</b>',
    act_points_required: 'Нужно баллов: <code>{pts}</code>',
    act_points_yours: 'Ваши баллы: <code>{pts}</code>',
    act_points_needed: 'Не хватает баллов: <code>{pts}</code>',
    act_points_hint: 'Приглашайте друзей, чтобы получить больше баллов:',
    act_net_err_title: '<b>⚠️ Ошибка сети</b>',
    act_net_err_desc: 'Не удалось связаться с поставщиком номеров.',
    act_refund_points: '♻️ Баллы возвращены на ваш баланс: <code>{pts}</code>.',
    act_refund_wallet: '♻️ <code>{amt}</code> возвращено в кошелёк.',
    act_buy_failed_title: '<b>⚠️ Не удалось активировать номер</b>',
    act_provider_error: 'Ошибка поставщика',
    act_auto_refund_cents: '♻️ Возвращено: <code>+{amt}</code>',
    act_auto_refund_points: '♻️ Возвращено баллов: <code>+{pts}</code>',
    act_check_error: '⚠️ <b>Не удалось проверить статус активации</b>\n<code>{err}</code>',
    act_order_not_found: '⛔ <b>Заказ не найден</b>\nВы можете просматривать и управлять только своими номерами.',
    act_code_already_received: '⛔ <b>СМС-код уже получен</b>\nЭту активацию больше нельзя отменить с возвратом средств.',
    act_set_failed: '⚠️ <b>Не удалось обновить активацию</b>\nНомер заказа: <code>{id}</code>\nПричина: <code>{reason}</code>',
    act_set_net_err: '⚠️ <b>Ошибка сети при обновлении статуса</b>\n<code>{err}</code>',
    act_purchase_in_progress: '⏳ Уже выполняется другая покупка. Подождите немного.',
  },

  tr: {
    btn_open_app: '🚀 Gelim’i Aç',
    btn_buy: '📱 Sanal Numaralar',
    btn_smm: '🌐 Sosyal Medya',
    btn_all_orders: '📦 Siparişlerim',
    btn_smm_orders: '🌐 Sosyal Medya Siparişleri',
    btn_currency: '💱 {cur}',
    btn_by_country: '🌍 Ülkeye Göre',
    btn_orders: '📱 Numaralarım',
    btn_wallet: '👛 Cüzdan · {bal}',
    btn_wallet_plain: '👛 Cüzdan',
    btn_topup: '➕ Bakiye Yükle',
    btn_referral: '🎁 Davet Et & Kazan',
    btn_share_invite: '📤 Davet Linkini Paylaş',
    btn_lang: '🗣 Dil',
    btn_stats: '📊 İstatistikler',
    btn_gw_balance: '🏦 Ağ Geçitleri',
    btn_main_menu: '‹ Ana Menü',
    btn_back_countries: '‹ Ülkeler',
    btn_back_services: '‹ Servisler',
    btn_search_country: '🔎 Ülke Ara',
    btn_search_service: '🔎 Servis Ara',
    btn_all_countries_n: '🌍 Tüm Ülkeler ({n})',
    btn_popular_countries: '⭐ Popüler Ülkeler',
    btn_all_services_n: 'Tüm Servisler ({n})',
    btn_refresh_prices: '🔄 Yenile',
    btn_stars_topup: '⭐ Telegram Yıldızları',
    btn_crypto_topup: '💎 Binance Pay / Kripto',
    btn_check_sms: '📩 SMS’i Kontrol Et',
    btn_next_sms: '🔁 Yeni SMS',
    btn_complete: '✅ Tamamla',
    btn_cancel: '✖️ İptal Et ve İade Al',
    btn_buy_another: '🛒 Bir Tane Daha Al',
    btn_prev: '‹ Önceki',
    btn_next: 'Sonraki ›',
    btn_back_topup: '‹ Geri',

    welcome_title: '<b>Gelim</b>',
    welcome_tagline: 'Rahatına bak, Gelim senin.',
    welcome_hi: 'Merhaba <b>{name}</b> 👋',
    welcome_hi_plain: 'Hoş geldiniz 👋',
    status_online: 'Durum: <b>Çevrimiçi</b>',
    status_setup: 'Durum: <b>Kurulum gerekli</b> — <code>/setkey YOUR_API_KEY</code> gönderin',
    wallet_line: '👛 Bakiye: <code>{bal}</code>',
    points_line: '🎁 Puan: <code>{pts}</code>',
    catalog_line: '🌍 {countries} ülke · {services}+ servis',
    welcome_desc: 'Mağazanın tamamı için <b>Gelim’i Aç</b> butonuna dokunun veya aşağıdan bir seçenek belirleyin.',
    smart_step1: '<b>📱 Sanal Numara Al</b>\nÜlkelere göre güncel fiyatları görmek için bir servis seçin:',

    ref_title: '<b>🎁 Davet Et & Kazan</b>',
    ref_subtitle: 'Linkini arkadaşlarınla paylaş. Katılan her yeni kullanıcı için puan kazan; puanlarını sanal numaralar ve diğer hizmetler için kullan.',
    ref_invites: 'Davet edilen arkadaş: <code>{n}</code>',
    ref_reward_each: 'Davet başına ödül: <code>+{pts} puan</code>',
    ref_points_bal: 'Puanın: <code>{pts}</code>',
    ref_rate_line: 'Kur: <code>{rate} puan = $1.00</code>',
    ref_link_label: 'Davet linkin (kopyalamak için dokun):',
    ref_notify_referrer: '🎉 <b>Bir arkadaşın katıldı!</b>\n\n<blockquote>Kazanılan: <code>+{pts} puan</code>\nPuan bakiyesi: <code>{bal}</code></blockquote>',
    ref_welcome_bonus: '🎁 Hoş geldin bonusu: hesabına <code>+{pts} puan</code> eklendi.',
    paid_points_label: 'Ödenen: <code>{paid} puan</code> · Kalan puan: <code>{left}</code>',
    refunded_points_line: '♻️ İade edildi: <code>+{amt} puan</code> · Puan bakiyesi: <code>{bal}</code>',

    lang_title: '<b>🗣 Dil</b>\nDilinizi seçin:',
    lang_updated: '✅ Dil <b>{lang}</b> olarak ayarlandı.',

    step1_country: '<b>🌍 Ülkeye Göre</b>\nMevcut servisleri ve fiyatları görmek için bir ülke seçin:',
    all_countries_title: '<b>🌍 Tüm Ülkeler ({n})</b>\nGüncel fiyatları görmek için bir ülke seçin:',
    step2_service: '<b>📱 Servis Seçin</b>',
    country_label: 'Ülke: <b>{country}</b>',
    available_services: 'Mevcut: <b>{n}</b> servis',
    tap_service_hint: 'Devam etmek için bir servis seçin:',
    no_services_found: 'Servis bulunamadı. Başka bir ülke veya arama terimi deneyin.',
    search_country_prompt: '<b>🔎 Ülke Ara</b>\n\nÜlke adını İngilizce yazın (örn. <code>United Kingdom</code>, <code>USA</code>, <code>Germany</code>):',
    search_service_prompt: '<b>🔎 Servis Ara</b>\nÜlke: <b>{country}</b>\n\nServis adını İngilizce yazın (örn. <code>Telegram</code>, <code>WhatsApp</code>, <code>Google</code>):',

    wallet_title: '<b>👛 Cüzdan</b>',
    wallet_avail: 'Bakiye: <code>{bal}</code>',
    wallet_dep: 'Toplam yükleme: <code>{dep}</code>',
    wallet_spent: 'Toplam harcama: <code>{spent}</code>',
    wallet_recent: '<b>Son işlemler</b>',
    wallet_empty: '<i>Henüz işlem yok.</i>',

    topup_title: '<b>➕ Bakiye Yükle</b>',
    topup_choose: 'Bir ödeme yöntemi seçin:',
    topup_stars_desc: '⭐ <b>Telegram Yıldızları</b> — anında (<code>{rate} Yıldız = $1.00</code>)',
    topup_crypto_desc: '💎 <b>Binance Pay / USDT / USDC</b> — otomatik doğrulama',
    stars_title: '<b>⭐ Telegram Yıldızları ile Yükle</b>',
    stars_rate: 'Kur: <code>{rate} Yıldız = $1.00</code>\nBir tutar seçin:',
    crypto_title: '<b>💎 Binance Pay / Kripto</b>',
    crypto_details_hdr: '<b>Ödeme bilgileri</b>',
    crypto_not_set: '<i>Ödeme bilgileri henüz ayarlanmadı.</i>',
    crypto_steps: 'İstediğiniz tutarı (dolar olarak) gönderin, ardından tutarı ve işlem kimliğini (TxID) ya da sipariş numarasını buraya yazın.',

    insufficient_title: '<b>⚠️ Yetersiz Bakiye</b>',
    price_label: 'Fiyat: <code>{price}</code>',
    your_bal_label: 'Bakiyeniz: <code>{bal}</code>',
    needed_label: 'Eksik tutar: <code>{need}</code>',
    topup_prompt: 'Devam etmek için bakiye yükleyin:',

    activated_title: '<b>✅ Numara Aktif</b>',
    phone_label: 'Numara: <code>+{phone}</code>',
    paid_label: 'Ödenen: <code>{paid}</code> · Bakiye: <code>{left}</code>',
    act_id_label: 'Sipariş No: <code>{id}</code>',
    svc_label: 'Servis: <b>{svc}</b>',
    waiting_sms_hint: '⏳ <b>SMS bekleniyor</b>\n<i>Numarayı uygulamaya girin, kodu isteyin ve ardından <b>SMS’i Kontrol Et</b> butonuna dokunun.</i>',
    vpn_tip: '<b>Hızlı teslimat için ipucu:</b>\nKodu istemeden önce VPN’inizi <b>{country}</b> konumuna bağlayın. SMS gelmedi mi? İstediğiniz an iptal edin, tutar anında iade edilir.',

    otp_received: '<b>📩 Kod Geldi</b>',
    otp_code_label: 'Kod: <code>{code}</code>',
    waiting_sms: '<b>⏳ SMS bekleniyor…</b>',
    waiting_next_sms: '<b>⏳ Sonraki SMS bekleniyor…</b>',
    act_cancelled: '<b>✖️ Aktivasyon İptal Edildi</b>',
    act_completed: '<b>✅ Aktivasyon Tamamlandı</b>',
    act_next_requested: '<b>🔁 Yeni SMS İstendi</b>',
    refunded_line: '♻️ İade edildi: <code>{amt}</code> · Bakiye: <code>{bal}</code>',

    orders_title: '<b>📱 Numaralarım</b>',
    orders_empty: '<b>📱 Numaralarım</b>\n\nHenüz numara satın almadınız.',
    orders_hint: 'SMS kontrolü veya yönetim için bir numaraya dokunun:',

    restricted_msg: '<b>⛔ Hesap Kısıtlandı</b>\nErişiminiz bir yönetici tarafından kısıtlandı.',
    unrecognized_msg: 'Bunu anlayamadım. Aşağıdaki menüyü veya /help komutunu kullanın.',

    // ── lib/ui.js ──
    ui_btn_digital: '💻 Dijital Hesaplar',
    ui_btn_cur_to_afn: '💱 Dolar → Afgani',
    ui_btn_cur_to_usd: '💱 Afgani → Dolar',
    ui_price_live: 'Canlı',
    ui_status_error: '⚠️ <b>Durum kontrol edilemedi</b>',
    ui_help_user:
      '📖 <b>Gelim Komutları</b>\n\n' +
      '<b>👛 Cüzdan ve ayarlar</b>\n' +
      '• /wallet — Bakiye ve son işlemler\n' +
      '• /topup — Telegram Yıldızları veya kripto ile bakiye yükle\n' +
      '• /currency — Fiyatları dolar veya afgani olarak göster\n' +
      '• /lang — Dili değiştir\n\n' +
      '<b>📱 Sanal Numaralar</b>\n' +
      '• /start — Ana menü ve Mini Uygulama\n' +
      '• /buy — Ülkeler ve güncel fiyatlar\n' +
      '• <code>/buy &lt;service&gt; &lt;country&gt; [maxPrice]</code> — Hızlı sipariş\n' +
      '• <code>/search &lt;query&gt;</code> — Ülke veya servis ara\n' +
      '• <code>/prices &lt;service&gt; &lt;country&gt;</code> — Güncel fiyat ve stok\n' +
      '• /orders — Son numaralarınız\n' +
      '• <code>/status &lt;id&gt;</code> — SMS kodunu kontrol et\n' +
      '• <code>/next &lt;id&gt;</code> — Yeni SMS iste\n' +
      '• <code>/finish &lt;id&gt;</code> — Aktivasyonu tamamla\n' +
      '• <code>/cancel &lt;id&gt;</code> — İptal et ve cüzdana iade al\n\n' +
      '<b>🌐 Sosyal Medya</b>\n' +
      '• /smm — Telegram, Instagram, TikTok, YouTube ve daha fazlası\n' +
      '• /smmorders — Sosyal medya siparişleriniz\n\n' +
      '<b>ℹ️ Diğer</b>\n' +
      '• /id — Telegram kullanıcı kimliğiniz',
    ui_help_owner:
      '<b>⚙️ Yönetici araçları</b>\n' +
      '• /stats — Gelir, maliyet, puan ve kâr\n' +
      '• /users [page] — Bakiye, puan, sipariş ve davetleriyle kullanıcılar\n' +
      '• /balance — Ağ geçidi bakiyeleri\n' +
      '• <code>/addbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/deductbalance &lt;user_id&gt; &lt;usd&gt; [note]</code>\n' +
      '• <code>/setpay binance|bep20|usdt_bep20|usdc_bep20 &lt;address&gt;</code>\n' +
      '• <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code> — Binance Pay otomatik doğrulama\n' +
      '• <code>/refundstar &lt;user_id&gt; &lt;charge_id&gt;</code> — Yıldız ödemesini iade et\n' +
      '• /payconfig — Tanımlı ödeme adresleri\n' +
      '• <code>/setstarsrate &lt;stars_per_usd&gt;</code> — Yıldız kuru\n' +
      '• <code>/setmarkup &lt;percent&gt;</code> — Numara kâr marjı\n' +
      '• <code>/setrefpoints &lt;points&gt;</code> — Davet başına puan\n' +
      '• <code>/setrefbonus &lt;points&gt;</code> — Davet edilenlere hoş geldin bonusu\n' +
      '• <code>/setpointsrate &lt;pts_per_usd&gt;</code> — Puan kuru\n' +
      '• <code>/setservicepoints &lt;service&gt; &lt;points|clear&gt;</code> — Servis başına puan fiyatı\n' +
      '• /servicepoints — Özel puan fiyatları\n' +
      '• <code>/addpoints &lt;user_id&gt; &lt;points&gt; [note]</code> | <code>/deductpoints</code>\n' +
      '• <code>/setkey &lt;api_key&gt;</code> — SMS ağ geçidini bağla\n' +
      '• <code>/setsmmkey &lt;api_key&gt;</code> — ProSMM API v2’yi bağla\n' +
      '• <code>/setsmmmarkup &lt;percent&gt;</code> — Sosyal medya kâr marjı (varsayılan +%25)\n' +
      '• /syncsmm — ProSMM kataloğunu eşitle (İngilizce ve Farsça)\n' +
      '• <code>/setafgrate &lt;afg_per_usd&gt;</code> — Afgani kuru (varsayılan 70)\n' +
      '• <code>/block &lt;user_id&gt;</code> | <code>/unblock &lt;user_id&gt;</code> | /blocked',

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>Ağ geçidi bağlı değil</b>\nBağlamak için <code>/setkey YOUR_API_KEY</code> gönderin.',
    act_share_text: 'Gelim’de anında sanal numaralar ve dijital hizmetler',
    act_link_unavailable: '<i>Şu anda kullanılamıyor.</i>',
    act_stats_title: '<b>📊 Gelim Satış ve Kâr</b>',
    act_stats_body:
      'Kullanıcılar: <code>{users}</code>\n' +
      'Kullanıcı bakiyeleri (USD): <code>{balances}</code>\n' +
      'Toplam yükleme: <code>{deposits}</code>\n\n' +
      'Kullanıcılardaki puan: <code>{points}</code>\n' +
      'Kazanılan / harcanan puan: <code>{earned}</code> / <code>{spent}</code>\n' +
      'Davetler: <code>{referrals}</code>\n\n' +
      'Siparişler: <code>{orders}</code> ({active} aktif · {pointsOrders} puanla)\n' +
      'Brüt gelir: <code>{revenue}</code>\n' +
      'Ağ geçidi maliyeti: <code>{cost}</code>\n' +
      'Net kâr (+%{markup}): <code>{profit}</code>',
    act_btn_users: '👥 Kullanıcılar ve Cüzdanlar ({n})',
    act_users_header: '<b>👥 Kullanıcılar ve Cüzdanlar</b> · {total} kullanıcı · sayfa {page}/{pages}',
    act_users_empty: '<i>Henüz kullanıcı yok.</i>',
    act_users_role_owner: ' · Sahip',
    act_users_role_blocked: ' · Engelli',
    act_users_link: 'Kullanıcı',
    act_users_balances: '   USD: <code>{usd}</code> · Puan: <code>{pts}</code>',
    act_users_activity: '   Yükleme: <code>{dep}</code> · Harcama: <code>{spent}</code> · Sipariş: <code>{orders}</code> · Davet: <code>{invites}</code>',
    act_smm_balance: 'ProSMM ağ geçidi: <code>${bal}</code>',
    act_smm_not_set: 'ProSMM ağ geçidi: <i>ayarlanmadı (/setsmmkey)</i>',
    admin_catalog_source_saved: '✅ Katalog kaynağı bağlandı. {n} ürün alındı; her 5 dakikada bir yenilenir.',
    admin_catalog_source_failed: '❌ Katalog alınamadı: {err}\nSunucu adresini ve dışa aktarma jetonunu kontrol edin.',
    act_balance_ok: '<b>🏦 Ağ Geçidi Bakiyeleri</b>\n\n<blockquote>SMS ağ geçidi: <code>${bal}</code>\n{smm}</blockquote>\n<i>Güncellendi: {time} UTC</i>',
    act_balance_failed: '⚠️ <b>Ağ geçidi bakiyesi alınamadı</b>\n<code>{err}</code>\n{smm}',
    act_balance_net_err: '⚠️ <b>Bakiyeler alınırken ağ hatası oluştu</b>\n<code>{err}</code>',
    act_pick_country_title: '<b>🌍 Ülke Seçin</b>',
    act_filter_line: '🔎 Filtre: <code>{q}</code> ({n})',
    act_countries_available: 'Mevcut: <b>{n}</b> ülke · stokta {stock} numara',
    act_pick_country_hint: 'Devam etmek için bir ülke seçin:',
    act_no_countries: 'Eşleşen ülke bulunamadı.',
    act_price_unavailable_title: '⚠️ <b>Fiyat Alınamadı</b>',
    act_reason_line: 'Neden: <code>{reason}</code>',
    act_no_stock: 'Bu ülkede bu servis için şu anda stok yok.',
    act_price_title: '<b>💵 Güncel Fiyat ve Stok</b>',
    act_stock_line: 'Stokta: <code>{n}</code>',
    act_btn_buy_now: '🛒 Hemen Al — {price}',
    act_btn_all_countries: '🌍 Diğer Ülkeler',
    act_prices_net_err: '⚠️ <b>Fiyatlar yüklenirken ağ hatası oluştu</b>\n<code>{err}</code>',
    act_unavailable_title: '<b>⚠️ Numara Şu Anda Mevcut Değil</b>',
    act_unavailable_hint: '<i>Başka bir ülke deneyin veya biraz sonra tekrar bakın.</i>',
    act_max_price_title: '<b>⚠️ Fiyat Limitinizin Üzerinde</b>',
    act_max_price_current: 'Güncel fiyat: <code>{price}</code>',
    act_max_price_yours: 'Limitiniz: <code>{price}</code>',
    act_points_low_title: '<b>⚠️ Yetersiz Puan</b>',
    act_points_required: 'Gereken: <code>{pts} puan</code>',
    act_points_yours: 'Puanınız: <code>{pts}</code>',
    act_points_needed: 'Eksik: <code>{pts} puan</code>',
    act_points_hint: 'Daha fazla puan için arkadaşlarınızı davet edin:',
    act_net_err_title: '<b>⚠️ Ağ Hatası</b>',
    act_net_err_desc: 'Numara sağlayıcısına ulaşılamadı.',
    act_refund_points: '♻️ <code>{pts} puan</code> puan bakiyenize iade edildi.',
    act_refund_wallet: '♻️ <code>{amt}</code> cüzdanınıza iade edildi.',
    act_buy_failed_title: '<b>⚠️ Numara Etkinleştirilemedi</b>',
    act_provider_error: 'Sağlayıcı hatası',
    act_auto_refund_cents: '♻️ İade edildi: <code>+{amt}</code>',
    act_auto_refund_points: '♻️ İade edildi: <code>+{pts} puan</code>',
    act_check_error: '⚠️ <b>Aktivasyon durumu kontrol edilemedi</b>\n<code>{err}</code>',
    act_order_not_found: '⛔ <b>Sipariş bulunamadı</b>\nYalnızca kendi numaralarınızı görüntüleyip yönetebilirsiniz.',
    act_code_already_received: '⛔ <b>SMS kodu zaten alındı</b>\nBu aktivasyon artık iade için iptal edilemez.',
    act_set_failed: '⚠️ <b>Aktivasyon güncellenemedi</b>\nSipariş No: <code>{id}</code>\nNeden: <code>{reason}</code>',
    act_set_net_err: '⚠️ <b>Durum güncellenirken ağ hatası oluştu</b>\n<code>{err}</code>',
    act_purchase_in_progress: '⏳ Başka bir satın alma işlemi sürüyor. Lütfen biraz bekleyin.',
  },
};

// Per-domain dictionaries (lib/locales/*.js) are merged over the core table.
for (const locale of [smmLocale, digitalLocale, paymentsLocale, botLocale, adminLocale]) {
  for (const code of Object.keys(MESSAGES)) Object.assign(MESSAGES[code], locale[code] || {});
}

/** Exposed for scripts/check-i18n.ts (key + placeholder parity). */
export const ALL_MESSAGES = MESSAGES;

export function t(lang, key, vars = {}) {
  const code = normalizeLang(lang);
  const dict = MESSAGES[code] || MESSAGES.en;
  let str = dict[key] ?? MESSAGES.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) {
    // Function replacer: dynamic values containing `$&`, `$'` etc. are inserted literally.
    str = str.replaceAll(`{${k}}`, () => String(v ?? ''));
  }
  return str;
}

export function getLanguageInfo(code) {
  const norm = normalizeLang(code);
  return SUPPORTED_LANGUAGES.find((l) => l.code === norm) || SUPPORTED_LANGUAGES[0];
}
