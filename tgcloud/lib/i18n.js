/**
 * Multi-language dictionary for Gelim Bot.
 * Supported: English (en) and Persian (fa). Dari/Pashto map to Persian; any other language
 * falls back to English.
 *
 * Core keys live in MESSAGES below (menus, wallet, top-up, numbers, `ui_*` for lib/ui.js,
 * `act_*` for lib/actions.js). Domain keys live in lib/locales/*.js and are merged in at the
 * bottom. Every key must exist in both languages with identical {placeholders}
 * (checked by `npx tsx scripts/check-i18n.ts`).
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', flag: '🌐', rtl: false },
  { code: 'fa', label: 'Persian', native: 'فارسی', flag: '🌐', rtl: true },
];

import smmLocale from './locales/smm.js';
import digitalLocale from './locales/digital.js';
import paymentsLocale from './locales/payments.js';
import botLocale from './locales/bot.js';
import serverLocale from './locales/server.js';

export function normalizeLang(code) {
  const v = String(code || '').trim().toLowerCase();
  if (v.startsWith('fa') || v.startsWith('ps') || v === 'prs' || v === 'dari') return 'fa';
  return 'en';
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
    status_setup: 'Status: <b>Temporarily unavailable</b> — please try again soon',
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

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>This service is temporarily unavailable.</b>\nPlease try again a little later.',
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
    status_setup: 'وضعیت: <b>موقتاً در دسترس نیست</b> — کمی بعد دوباره امتحان کنید',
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

    // ── lib/actions.js ──
    act_gateway_missing: '⚙️ <b>این سرویس موقتاً در دسترس نیست.</b>\nلطفاً کمی بعد دوباره امتحان کنید.',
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
};

// Per-domain dictionaries (lib/locales/*.js) are merged over the core table.
for (const locale of [smmLocale, digitalLocale, paymentsLocale, botLocale, serverLocale]) {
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
