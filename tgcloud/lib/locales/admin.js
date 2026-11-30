/**
 * Bot copy for the "admin" domain, merged into MESSAGES by lib/i18n.js.
 * Every key must exist in all five languages with identical {placeholders}
 * (enforced by scripts/check-i18n.ts). Prefix keys with "admin_" to avoid collisions.
 */
export default {
  en: {
    admin_denied: '⛔ This command is for the platform owner only.',
    admin_usage: '⚠️ <b>Usage:</b> {usage}',
    admin_toast_owner_only: '⛔ Owner only',
    admin_not_set: '<i>Not set</i>',
    admin_not_configured: '<i>Not configured yet.</i>',
    admin_unknown_error: 'Unknown error',
    admin_key_deleted_note: '<i>Your message with the secret key was deleted for security.</i>',

    // Gateway key setup
    admin_setkey_unreachable: '⚠️ <b>Couldn’t reach the gateway to verify the key</b>\n<code>{err}</code>',
    admin_setkey_rejected: '❌ <b>API key rejected</b>\n<code>{err}</code>\n\nPlease check the key and try again.',
    admin_setkey_saved: '✅ <b>Gateway API key verified and saved</b>\n💰 <b>Gateway balance:</b> <code>${bal}</code>',
    admin_owner_set: '👑 <b>Platform owner set:</b> <code>{id}</code> ({name})',

    // Deposits
    admin_new_crypto_deposit: '🟡 <b>New Binance / crypto deposit request</b>',
    admin_dep_user_line: '👤 <b>User:</b> {name} (<code>{id}</code>)',
    admin_dep_proof_line: '🧾 <b>Proof / TxID:</b> <code>{proof}</code>',
    admin_toast_dep_not_found: 'Deposit request not found.',
    admin_toast_dup_tx: '⛔ This TxID was already credited on another order.',
    admin_toast_already: 'Already {status}.',
    admin_toast_dep_approved: 'Deposit approved and credited',
    admin_toast_dep_rejected: 'Deposit rejected',
    admin_dep_approved_msg:
      '✅ <b>Deposit #{id} approved</b>\n👤 <b>User:</b> <code>{user}</code>\n💵 <b>Credited:</b> <code>+{amt}</code>\n💰 <b>New user balance:</b> <code>{bal}</code>',
    admin_dep_rejected_msg:
      '❌ <b>Deposit #{id} rejected</b>\n👤 <b>User:</b> <code>{user}</code>\n💵 <b>Amount:</b> <code>{amt}</code>',

    // Wallet adjustments
    admin_credited: '✅ Credited <code>+{amt}</code> to user <code>{id}</code>.\n💰 New balance: <code>{bal}</code>',
    admin_user_wallet_credited:
      '💳 <b>Your wallet has been topped up</b>\n\n<blockquote>➕ <b>Amount:</b> <code>+{amt}</code>\n📝 <b>Note:</b> {note}\n💰 <b>New balance:</b> <code>{bal}</code></blockquote>',
    admin_debit_insufficient: '⚠️ User <code>{id}</code> only has <code>{bal}</code> — can’t deduct <code>{amt}</code>.',
    admin_deducted: '✅ Deducted <code>-{amt}</code> from user <code>{id}</code>.\n💰 New balance: <code>{bal}</code>',

    // Payment config
    admin_setpay_help:
      '⚠️ <b>Usage:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>\n\n<b>Supported methods:</b>\n• <code>/setpay binance 1188044071</code>\n• <code>/setpay bep20 0xYourBscWalletAddress</code> (sets both USDT &amp; USDC BEP20)\n• <code>/setpay usdt_bep20 0x...</code>\n• <code>/setpay usdc_bep20 0x...</code>',
    admin_setpay_saved: '✅ <b>{method}</b> address saved:\n<code>{addr}</code>',
    admin_binance_help:
      '⚠️ <b>Usage:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>Enables automatic verification of Binance Pay order IDs. Your message is deleted right away.</i>',
    admin_binance_saved: '✅ <b>Binance Pay API credentials saved</b>\nBinance Pay order IDs will now be verified automatically.',
    admin_sync_done:
      '✅ <b>Bot menu and commands synced</b>\n• Menu button: <code>Commands</code>\n• Commands: <code>{n}</code> (EN, FA, AR, RU, TR)',
    admin_sync_owner_line: '• Owner commands were added to your private menu.',
    admin_payconfig_title: '⚙️ <b>Payment settings</b>',
    admin_payconfig_stars: '⭐ <b>Telegram Stars (XTR):</b> <code>{rate} Stars = $1.00</code> (auto-verified)',
    admin_mode_auto: '(auto-verify on)',
    admin_mode_review: '(manual review)',
    admin_payinfo_current: '🟡 <b>Current Binance Pay / crypto deposit details:</b>',
    admin_payinfo_hint: 'To update, send:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
    admin_payinfo_saved: '✅ <b>Binance Pay / crypto deposit details updated</b>\n\n{info}',

    // Stars refunds
    admin_refund_no_credit: '❌ <b>Refund failed:</b> no wallet credit found for this user and charge ID.',
    admin_refund_already: '⚠️ This Stars charge has already been refunded (or a refund is in progress).',
    admin_refund_spent: '❌ <b>Refund failed:</b> the user’s balance is below the credited <code>{amt}</code> (already spent).',
    admin_refund_done:
      '✅ <b>Telegram Stars refund issued</b>\n👤 User: <code>{id}</code>\n🧾 Charge ID: <code>{charge}</code>\n💳 Wallet debited: <code>{amt}</code>',
    admin_refund_failed: '❌ <b>Refund failed:</b> <code>{err}</code>',

    // Rates & markups
    admin_stars_rate_current:
      '⭐ <b>Current Stars rate:</b> <code>{rate} Stars = $1.00</code>\n\nTo change it, send <code>/setstarsrate &lt;stars_per_usd&gt;</code>.',
    admin_stars_rate_invalid: '⚠️ Enter a valid number of Stars per $1 (e.g. <code>50</code>).',
    admin_stars_rate_saved: '✅ <b>Telegram Stars rate updated:</b> <code>{rate} ⭐ = $1.00</code>',
    admin_prodseller_rejected: '❌ <b>ProdSeller key rejected:</b> <code>{err}</code>',
    admin_prodseller_saved: '✅ <b>ProdSeller API key verified and saved</b>',
    admin_balance_tier_line: '💰 <b>Balance:</b> <code>${bal}</code> ({tier})',
    admin_live_products_line: '📦 <b>Live products:</b> <code>{n}</code>',
    admin_prodseller_error: '⚠️ <b>ProdSeller error:</b> <code>{err}</code>',
    admin_digital_markup_saved: '✅ Digital accounts markup set to <b>{pct}%</b>.',
    admin_prosmm_rejected: '❌ <b>ProSMM key rejected:</b> <code>{err}</code>',
    admin_prosmm_saved: '✅ <b>ProSMM API key verified and saved</b>',
    admin_prosmm_balance_line: '💰 <b>ProSMM balance:</b> <code>${bal} {cur}</code>',
    admin_catalog_synced_line: '📦 <b>Catalog synced:</b> <code>{n}</code> services (EN + FA)',
    admin_prosmm_error: '⚠️ <b>ProSMM error:</b> <code>{err}</code>',
    admin_smm_markup_current:
      '📈 <b>Current SMM markup:</b> <code>+{pct}%</code>\n\nUsage: <code>/setsmmmarkup &lt;percent&gt;</code> (e.g. <code>/setsmmmarkup 25</code>)',
    admin_pct_invalid: '⚠️ Enter a valid percentage between <code>0</code> and <code>500</code>.',
    admin_smm_markup_saved: '✅ <b>SMM markup updated to +{pct}%</b>',
    admin_sync_smm_progress: '⏳ Syncing the ProSMM catalog (English &amp; Persian)…',
    admin_sync_smm_done:
      '✅ <b>ProSMM catalog synced</b>\n• Total services: <code>{n}</code>\n• Persian translations: <code>{fa}</code>',
    admin_sync_failed: '❌ <b>Sync failed:</b> <code>{err}</code>',
    admin_afg_current:
      '💱 <b>Current AFG rate:</b> <code>$1.00 = {rate} AFG</code>\n\nUsage: <code>/setafgrate &lt;afg_per_usd&gt;</code> (e.g. <code>/setafgrate 70</code>)',
    admin_afg_invalid: '⚠️ Enter a valid AFG rate per $1 (e.g. <code>70</code>).',
    admin_afg_saved: '✅ <b>AFG exchange rate updated:</b> <code>$1.00 = {rate} AFG</code>',
    admin_markup_current:
      '📈 <b>Current number markup:</b> <code>+{pct}%</code>\n\nTo change it, send <code>/setmarkup &lt;percent&gt;</code> (e.g. <code>/setmarkup 20</code>).',
    admin_markup_saved: '✅ <b>Markup updated to +{pct}%</b>',

    // Points & referrals
    admin_refpoints_current: '🎁 <b>Referral reward:</b> <code>{pts} pts</code> per invite\n\nUsage: <code>/setrefpoints &lt;points&gt;</code>',
    admin_points_invalid: '⚠️ Enter a valid number of points (e.g. <code>{ex}</code>).',
    admin_refpoints_saved: '✅ <b>Referral reward updated:</b> <code>+{pts} pts</code> per new friend',
    admin_refbonus_current:
      '🎁 <b>Welcome bonus for invited friends:</b> <code>{pts} pts</code>\n\nUsage: <code>/setrefbonus &lt;points&gt;</code>',
    admin_refbonus_saved: '✅ <b>Friend welcome bonus updated:</b> <code>+{pts} pts</code>',
    admin_pointsrate_current: '🪙 <b>Points rate:</b> <code>{rate} pts = $1.00</code>\n\nUsage: <code>/setpointsrate &lt;points_per_usd&gt;</code>',
    admin_pointsrate_invalid: '⚠️ Enter a valid rate (e.g. <code>100</code> for 100 pts = $1.00).',
    admin_pointsrate_saved: '✅ <b>Points rate updated:</b> <code>{rate} pts = $1.00</code>',
    admin_svcpoints_help:
      '<b>Usage:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nExample: <code>/setservicepoints tg 120</code>',
    admin_svcpoints_cleared: '✅ <b>Custom points removed</b> for <b>{label}</b> — now using the dynamic USD rate.',
    admin_svcpoints_invalid: '⚠️ Enter a positive number of points (or <code>clear</code>).',
    admin_svcpoints_saved: '✅ <b>Service points set:</b> <b>{label}</b> = <code>{pts} pts</code>',
    admin_points_cfg_title: '🪙 <b>Points &amp; referral settings</b>',
    admin_points_cfg_reward: 'Referral reward: <code>+{pts} pts</code>',
    admin_points_cfg_bonus: 'Friend bonus: <code>+{pts} pts</code>',
    admin_points_cfg_rate: 'Dynamic rate: <code>{rate} pts = $1.00</code>',
    admin_points_overrides_hdr: '<b>Custom service prices</b>',
    admin_points_no_overrides: '<i>No custom overrides — all services use the dynamic rate.</i>',
    admin_points_override_line: '• <b>{name}</b> (<code>{code}</code>): <code>{pts} pts</code>',
    admin_points_credited:
      '✅ <b>Points credited</b>\nUser: <code>{id}</code>\nAdded: <code>+{pts} pts</code>\nNew balance: <code>{bal} pts</code>',
    admin_points_insufficient: '⚠️ Not enough points. User <code>{id}</code> only has <code>{bal} pts</code>.',
    admin_points_deducted:
      '✅ <b>Points deducted</b>\nUser: <code>{id}</code>\nDeducted: <code>-{pts} pts</code>\nNew balance: <code>{bal} pts</code>',

    // Blocking
    admin_block_self: '⚠️ You can’t block yourself — you’re the platform owner.',
    admin_blocked: '🚫 Blocked user <code>{id}</code> (<b>{reason}</b>).',
    admin_unblocked: '✅ Unblocked user <code>{id}</code>.',
    admin_no_blocked: '✅ No users are blocked right now.',
    admin_blocked_title: '🚫 <b>Blocked users</b>',

    // Customer notifications sent from the admin panel
    admin_order_refunded_notify: '↩️ {amount} was refunded to your account for order #{key}.',
    admin_btn_bot_menu: '🏠 Bot Main Menu',
  },

  fa: {
    admin_denied: '⛔ این دستور فقط برای مدیر پلتفرم است.',
    admin_usage: '⚠️ <b>روش استفاده:</b> {usage}',
    admin_toast_owner_only: '⛔ فقط مدیر',
    admin_not_set: '<i>تنظیم نشده</i>',
    admin_not_configured: '<i>هنوز تنظیم نشده است.</i>',
    admin_unknown_error: 'خطای ناشناخته',
    admin_key_deleted_note: '<i>برای امنیت، پیام حاوی کلید محرمانه حذف شد.</i>',

    admin_setkey_unreachable: '⚠️ <b>اتصال به درگاه برای بررسی کلید ممکن نشد</b>\n<code>{err}</code>',
    admin_setkey_rejected: '❌ <b>کلید دسترسی پذیرفته نشد</b>\n<code>{err}</code>\n\nلطفاً کلید را بررسی کرده و دوباره تلاش کنید.',
    admin_setkey_saved: '✅ <b>کلید دسترسی درگاه تأیید و ذخیره شد</b>\n💰 <b>موجودی درگاه:</b> <code>${bal}</code>',
    admin_owner_set: '👑 <b>مدیر پلتفرم تعیین شد:</b> <code>{id}</code> ({name})',

    admin_new_crypto_deposit: '🟡 <b>درخواست واریز جدید بایننس / ارز دیجیتال</b>',
    admin_dep_user_line: '👤 <b>کاربر:</b> {name} (<code>{id}</code>)',
    admin_dep_proof_line: '🧾 <b>رسید / شناسه تراکنش:</b> <code>{proof}</code>',
    admin_toast_dep_not_found: 'درخواست واریز پیدا نشد.',
    admin_toast_dup_tx: '⛔ این شناسه تراکنش قبلاً برای سفارش دیگری واریز شده است.',
    admin_toast_already: 'قبلاً {status} شده است.',
    admin_toast_dep_approved: 'واریز تأیید و به کیف پول اضافه شد',
    admin_toast_dep_rejected: 'واریز رد شد',
    admin_dep_approved_msg:
      '✅ <b>واریز #{id} تأیید شد</b>\n👤 <b>کاربر:</b> <code>{user}</code>\n💵 <b>واریزی:</b> <code>+{amt}</code>\n💰 <b>موجودی جدید کاربر:</b> <code>{bal}</code>',
    admin_dep_rejected_msg:
      '❌ <b>واریز #{id} رد شد</b>\n👤 <b>کاربر:</b> <code>{user}</code>\n💵 <b>مبلغ:</b> <code>{amt}</code>',

    admin_credited: '✅ مبلغ <code>+{amt}</code> به حساب کاربر <code>{id}</code> اضافه شد.\n💰 موجودی جدید: <code>{bal}</code>',
    admin_user_wallet_credited:
      '💳 <b>کیف پول شما شارژ شد</b>\n\n<blockquote>➕ <b>مبلغ:</b> <code>+{amt}</code>\n📝 <b>توضیح:</b> {note}\n💰 <b>موجودی جدید:</b> <code>{bal}</code></blockquote>',
    admin_debit_insufficient: '⚠️ موجودی کاربر <code>{id}</code> فقط <code>{bal}</code> است؛ کسر <code>{amt}</code> ممکن نیست.',
    admin_deducted: '✅ مبلغ <code>-{amt}</code> از حساب کاربر <code>{id}</code> کسر شد.\n💰 موجودی جدید: <code>{bal}</code>',

    admin_setpay_help:
      '⚠️ <b>روش استفاده:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>\n\n<b>روش‌های پشتیبانی‌شده:</b>\n• <code>/setpay binance 1188044071</code>\n• <code>/setpay bep20 0xYourBscWalletAddress</code> (تتر و یواس‌دی‌سی، هر دو روی شبکهٔ بایننس اسمارت‌چین)\n• <code>/setpay usdt_bep20 0x...</code>\n• <code>/setpay usdc_bep20 0x...</code>',
    admin_setpay_saved: '✅ آدرس <b>{method}</b> ذخیره شد:\n<code>{addr}</code>',
    admin_binance_help:
      '⚠️ <b>روش استفاده:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>تأیید خودکار شناسه‌های سفارش بایننس‌پی را فعال می‌کند. پیام شما بلافاصله حذف می‌شود.</i>',
    admin_binance_saved: '✅ <b>اطلاعات دسترسی بایننس‌پی ذخیره شد</b>\nاز این پس شماره‌های سفارش بایننس‌پی خودکار تأیید می‌شوند.',
    admin_sync_done:
      '✅ <b>منو و دستورهای ربات همگام‌سازی شد</b>\n• دکمهٔ منو: فهرست دستورها\n• تعداد دستورها: <code>{n}</code> (انگلیسی، فارسی، عربی، روسی، ترکی)',
    admin_sync_owner_line: '• دستورهای مدیریتی به منوی خصوصی شما اضافه شد.',
    admin_payconfig_title: '⚙️ <b>تنظیمات پرداخت</b>',
    admin_payconfig_stars: '⭐ <b>استارز تلگرام:</b> <code>{rate} استارز = ۱ دلار</code> (تأیید خودکار)',
    admin_mode_auto: '(تأیید خودکار فعال)',
    admin_mode_review: '(بررسی دستی)',
    admin_payinfo_current: '🟡 <b>اطلاعات فعلی واریز بایننس‌پی / ارز دیجیتال:</b>',
    admin_payinfo_hint: 'برای تغییر، این را بفرستید:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
    admin_payinfo_saved: '✅ <b>اطلاعات واریز بایننس‌پی / ارز دیجیتال به‌روزرسانی شد</b>\n\n{info}',

    admin_refund_no_credit: '❌ <b>بازپرداخت انجام نشد:</b> برای این کاربر و شناسه تراکنش، واریزی در کیف پول پیدا نشد.',
    admin_refund_already: '⚠️ این پرداخت استارز قبلاً بازپرداخت شده (یا در حال بازپرداخت است).',
    admin_refund_spent: '❌ <b>بازپرداخت انجام نشد:</b> موجودی کاربر از مبلغ واریزی <code>{amt}</code> کمتر است (خرج شده).',
    admin_refund_done:
      '✅ <b>بازپرداخت استارز تلگرام انجام شد</b>\n👤 کاربر: <code>{id}</code>\n🧾 شناسه تراکنش: <code>{charge}</code>\n💳 کسر از کیف پول: <code>{amt}</code>',
    admin_refund_failed: '❌ <b>بازپرداخت انجام نشد:</b> <code>{err}</code>',

    admin_stars_rate_current:
      '⭐ <b>نرخ فعلی استارز:</b> <code>{rate} استارز = ۱ دلار</code>\n\nبرای تغییر، <code>/setstarsrate &lt;stars_per_usd&gt;</code> را بفرستید.',
    admin_stars_rate_invalid: '⚠️ تعداد معتبری استارز به‌ازای هر ۱ دلار وارد کنید (مثلاً <code>50</code>).',
    admin_stars_rate_saved: '✅ <b>نرخ استارز تلگرام به‌روزرسانی شد:</b> <code>{rate} ⭐ = $1.00</code>',
    admin_prodseller_rejected: '❌ <b>کلید تأمین‌کننده حساب‌های دیجیتال پذیرفته نشد:</b> <code>{err}</code>',
    admin_prodseller_saved: '✅ <b>کلید دسترسی تأمین‌کننده حساب‌های دیجیتال تأیید و ذخیره شد</b>',
    admin_balance_tier_line: '💰 <b>موجودی:</b> <code>${bal}</code> ({tier})',
    admin_live_products_line: '📦 <b>محصولات فعال:</b> <code>{n}</code>',
    admin_prodseller_error: '⚠️ <b>خطای تأمین‌کننده حساب‌های دیجیتال:</b> <code>{err}</code>',
    admin_digital_markup_saved: '✅ سود حساب‌های دیجیتال روی <b>{pct}٪</b> تنظیم شد.',
    admin_prosmm_rejected: '❌ <b>کلید درگاه شبکه‌های اجتماعی پذیرفته نشد:</b> <code>{err}</code>',
    admin_prosmm_saved: '✅ <b>کلید دسترسی درگاه شبکه‌های اجتماعی تأیید و ذخیره شد</b>',
    admin_prosmm_balance_line: '💰 <b>موجودی درگاه شبکه‌های اجتماعی:</b> <code>${bal} {cur}</code>',
    admin_catalog_synced_line: '📦 <b>فهرست خدمات همگام شد:</b> <code>{n}</code> سرویس (انگلیسی و فارسی)',
    admin_prosmm_error: '⚠️ <b>خطای درگاه شبکه‌های اجتماعی:</b> <code>{err}</code>',
    admin_smm_markup_current:
      '📈 <b>سود فعلی شبکه‌های اجتماعی:</b> <code>+{pct}%</code>\n\nروش استفاده: <code>/setsmmmarkup &lt;percent&gt;</code> (مثلاً <code>/setsmmmarkup 25</code>)',
    admin_pct_invalid: '⚠️ درصدی معتبر بین <code>0</code> تا <code>500</code> وارد کنید.',
    admin_smm_markup_saved: '✅ <b>سود شبکه‌های اجتماعی روی +{pct}٪ تنظیم شد</b>',
    admin_sync_smm_progress: '⏳ در حال همگام‌سازی فهرست خدمات شبکه‌های اجتماعی (انگلیسی و فارسی)…',
    admin_sync_smm_done:
      '✅ <b>فهرست خدمات شبکه‌های اجتماعی همگام شد</b>\n• کل سرویس‌ها: <code>{n}</code>\n• ترجمه‌های فارسی: <code>{fa}</code>',
    admin_sync_failed: '❌ <b>همگام‌سازی انجام نشد:</b> <code>{err}</code>',
    admin_afg_current:
      '💱 <b>نرخ فعلی افغانی:</b> <code>۱ دلار = {rate} افغانی</code>\n\nروش استفاده: <code>/setafgrate &lt;afg_per_usd&gt;</code> (مثلاً <code>/setafgrate 70</code>)',
    admin_afg_invalid: '⚠️ نرخ معتبری برای افغانی به‌ازای هر ۱ دلار وارد کنید (مثلاً <code>70</code>).',
    admin_afg_saved: '✅ <b>نرخ افغانی به‌روزرسانی شد:</b> <code>۱ دلار = {rate} افغانی</code>',
    admin_markup_current:
      '📈 <b>سود فعلی شماره‌ها:</b> <code>+{pct}%</code>\n\nبرای تغییر، <code>/setmarkup &lt;percent&gt;</code> را بفرستید (مثلاً <code>/setmarkup 20</code>).',
    admin_markup_saved: '✅ <b>سود روی +{pct}% تنظیم شد</b>',

    admin_refpoints_current: '🎁 <b>پاداش دعوت:</b> <code>{pts} امتیاز</code> برای هر دعوت\n\nروش استفاده: <code>/setrefpoints &lt;points&gt;</code>',
    admin_points_invalid: '⚠️ تعداد امتیاز معتبری وارد کنید (مثلاً <code>{ex}</code>).',
    admin_refpoints_saved: '✅ <b>پاداش دعوت به‌روزرسانی شد:</b> <code>+{pts} امتیاز</code> برای هر دوست جدید',
    admin_refbonus_current:
      '🎁 <b>هدیهٔ خوش‌آمدگویی دوستان دعوت‌شده:</b> <code>{pts} امتیاز</code>\n\nروش استفاده: <code>/setrefbonus &lt;points&gt;</code>',
    admin_refbonus_saved: '✅ <b>هدیهٔ خوش‌آمدگویی به‌روزرسانی شد:</b> <code>+{pts} امتیاز</code>',
    admin_pointsrate_current: '🪙 <b>نرخ امتیاز:</b> <code>{rate} امتیاز = ۱ دلار</code>\n\nروش استفاده: <code>/setpointsrate &lt;points_per_usd&gt;</code>',
    admin_pointsrate_invalid: '⚠️ نرخ معتبری وارد کنید (مثلاً <code>100</code> یعنی ۱۰۰ امتیاز = ۱ دلار).',
    admin_pointsrate_saved: '✅ <b>نرخ امتیاز به‌روزرسانی شد:</b> <code>{rate} امتیاز = ۱ دلار</code>',
    admin_svcpoints_help:
      '<b>روش استفاده:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nمثال: <code>/setservicepoints tg 120</code>',
    admin_svcpoints_cleared: '✅ <b>امتیاز سفارشی</b> برای <b>{label}</b> حذف شد؛ اکنون از نرخ پویای دلار استفاده می‌شود.',
    admin_svcpoints_invalid: '⚠️ یک عدد مثبت برای امتیاز وارد کنید (یا <code>clear</code>).',
    admin_svcpoints_saved: '✅ <b>امتیاز سرویس تنظیم شد:</b> <b>{label}</b> = <code>{pts} امتیاز</code>',
    admin_points_cfg_title: '🪙 <b>تنظیمات امتیاز و دعوت</b>',
    admin_points_cfg_reward: 'پاداش دعوت: <code>+{pts} امتیاز</code>',
    admin_points_cfg_bonus: 'هدیهٔ دوست: <code>+{pts} امتیاز</code>',
    admin_points_cfg_rate: 'نرخ پویا: <code>{rate} امتیاز = ۱ دلار</code>',
    admin_points_overrides_hdr: '<b>قیمت‌های سفارشی سرویس‌ها</b>',
    admin_points_no_overrides: '<i>قیمت سفارشی تعریف نشده؛ همهٔ سرویس‌ها از نرخ پویا استفاده می‌کنند.</i>',
    admin_points_override_line: '• <b>{name}</b> (<code>{code}</code>): <code>{pts} امتیاز</code>',
    admin_points_credited:
      '✅ <b>امتیاز اضافه شد</b>\nکاربر: <code>{id}</code>\nافزوده: <code>+{pts} امتیاز</code>\nموجودی جدید: <code>{bal} امتیاز</code>',
    admin_points_insufficient: '⚠️ امتیاز کافی نیست. کاربر <code>{id}</code> فقط <code>{bal} امتیاز</code> دارد.',
    admin_points_deducted:
      '✅ <b>امتیاز کسر شد</b>\nکاربر: <code>{id}</code>\nکسرشده: <code>-{pts} امتیاز</code>\nموجودی جدید: <code>{bal} امتیاز</code>',

    admin_block_self: '⚠️ شما مدیر پلتفرم هستید و نمی‌توانید خودتان را مسدود کنید.',
    admin_blocked: '🚫 کاربر <code>{id}</code> مسدود شد (<b>{reason}</b>).',
    admin_unblocked: '✅ کاربر <code>{id}</code> از حالت مسدود خارج شد.',
    admin_no_blocked: '✅ در حال حاضر هیچ کاربری مسدود نیست.',
    admin_blocked_title: '🚫 <b>کاربران مسدود</b>',

    admin_order_refunded_notify: '↩️ مبلغ {amount} برای سفارش #{key} به حساب شما بازگردانده شد.',
    admin_btn_bot_menu: '🏠 منوی اصلی ربات',
  },

  ar: {
    admin_denied: '⛔ هذا الأمر متاح لمالك المنصة فقط.',
    admin_usage: '⚠️ <b>الاستخدام:</b> {usage}',
    admin_toast_owner_only: '⛔ للمالك فقط',
    admin_not_set: '<i>غير مُعيَّن</i>',
    admin_not_configured: '<i>لم يتم الإعداد بعد.</i>',
    admin_unknown_error: 'خطأ غير معروف',
    admin_key_deleted_note: '<i>حُذفت رسالتك التي تحتوي على المفتاح السري حفاظًا على الأمان.</i>',

    admin_setkey_unreachable: '⚠️ <b>تعذّر الاتصال بالبوابة للتحقق من المفتاح</b>\n<code>{err}</code>',
    admin_setkey_rejected: '❌ <b>تم رفض مفتاح الوصول</b>\n<code>{err}</code>\n\nيُرجى التحقق من المفتاح والمحاولة مرة أخرى.',
    admin_setkey_saved: '✅ <b>تم التحقق من مفتاح الوصول للبوابة وحفظه</b>\n💰 <b>رصيد البوابة:</b> <code>${bal}</code>',
    admin_owner_set: '👑 <b>تم تعيين مالك المنصة:</b> <code>{id}</code> ({name})',

    admin_new_crypto_deposit: '🟡 <b>طلب إيداع جديد عبر باينانس / العملات الرقمية</b>',
    admin_dep_user_line: '👤 <b>المستخدم:</b> {name} (<code>{id}</code>)',
    admin_dep_proof_line: '🧾 <b>الإثبات / معرّف المعاملة:</b> <code>{proof}</code>',
    admin_toast_dep_not_found: 'طلب الإيداع غير موجود.',
    admin_toast_dup_tx: '⛔ تمت إضافة معرّف المعاملة هذا مسبقًا لطلب آخر.',
    admin_toast_already: 'الحالة مسبقًا: {status}.',
    admin_toast_dep_approved: 'تمت الموافقة على الإيداع وإضافته',
    admin_toast_dep_rejected: 'تم رفض الإيداع',
    admin_dep_approved_msg:
      '✅ <b>تمت الموافقة على الإيداع #{id}</b>\n👤 <b>المستخدم:</b> <code>{user}</code>\n💵 <b>المُضاف:</b> <code>+{amt}</code>\n💰 <b>الرصيد الجديد للمستخدم:</b> <code>{bal}</code>',
    admin_dep_rejected_msg:
      '❌ <b>تم رفض الإيداع #{id}</b>\n👤 <b>المستخدم:</b> <code>{user}</code>\n💵 <b>المبلغ:</b> <code>{amt}</code>',

    admin_credited: '✅ تمت إضافة <code>+{amt}</code> إلى المستخدم <code>{id}</code>.\n💰 الرصيد الجديد: <code>{bal}</code>',
    admin_user_wallet_credited:
      '💳 <b>تم شحن محفظتك</b>\n\n<blockquote>➕ <b>المبلغ:</b> <code>+{amt}</code>\n📝 <b>ملاحظة:</b> {note}\n💰 <b>الرصيد الجديد:</b> <code>{bal}</code></blockquote>',
    admin_debit_insufficient: '⚠️ رصيد المستخدم <code>{id}</code> هو <code>{bal}</code> فقط — لا يمكن خصم <code>{amt}</code>.',
    admin_deducted: '✅ تم خصم <code>-{amt}</code> من المستخدم <code>{id}</code>.\n💰 الرصيد الجديد: <code>{bal}</code>',

    admin_setpay_help:
      '⚠️ <b>الاستخدام:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>\n\n<b>الطرق المدعومة:</b>\n• <code>/setpay binance 1188044071</code>\n• <code>/setpay bep20 0xYourBscWalletAddress</code> (يضبط تيثر ويو إس دي سي معًا على شبكة باينانس الذكية)\n• <code>/setpay usdt_bep20 0x...</code>\n• <code>/setpay usdc_bep20 0x...</code>',
    admin_setpay_saved: '✅ تم حفظ عنوان <b>{method}</b>:\n<code>{addr}</code>',
    admin_binance_help:
      '⚠️ <b>الاستخدام:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>يفعّل التحقق التلقائي من أرقام طلبات باينانس باي. تُحذف رسالتك فورًا.</i>',
    admin_binance_saved: '✅ <b>تم حفظ بيانات الوصول إلى باينانس باي</b>\nسيتم التحقق من أرقام طلبات باينانس باي تلقائيًا من الآن.',
    admin_sync_done:
      '✅ <b>تمت مزامنة قائمة البوت والأوامر</b>\n• زر القائمة: قائمة الأوامر\n• عدد الأوامر: <code>{n}</code> (الإنجليزية، الفارسية، العربية، الروسية، التركية)',
    admin_sync_owner_line: '• تمت إضافة أوامر المالك إلى قائمتك الخاصة.',
    admin_payconfig_title: '⚙️ <b>إعدادات الدفع</b>',
    admin_payconfig_stars: '⭐ <b>نجوم تيليجرام:</b> <code>{rate} نجمة = ١ دولار</code> (تحقق تلقائي)',
    admin_mode_auto: '(التحقق التلقائي مفعّل)',
    admin_mode_review: '(مراجعة يدوية)',
    admin_payinfo_current: '🟡 <b>بيانات الإيداع الحالية عبر باينانس باي / العملات الرقمية:</b>',
    admin_payinfo_hint: 'للتحديث أرسل:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
    admin_payinfo_saved: '✅ <b>تم تحديث بيانات الإيداع عبر باينانس باي / العملات الرقمية</b>\n\n{info}',

    admin_refund_no_credit: '❌ <b>فشل الاسترداد:</b> لم يُعثر على رصيد مُضاف لهذا المستخدم ومعرّف الدفع.',
    admin_refund_already: '⚠️ تم استرداد دفعة النجوم هذه مسبقًا (أو أن الاسترداد قيد التنفيذ).',
    admin_refund_spent: '❌ <b>فشل الاسترداد:</b> رصيد المستخدم أقل من المبلغ المُضاف <code>{amt}</code> (تم إنفاقه).',
    admin_refund_done:
      '✅ <b>تم استرداد نجوم تيليجرام</b>\n👤 المستخدم: <code>{id}</code>\n🧾 معرّف الدفع: <code>{charge}</code>\n💳 المخصوم من المحفظة: <code>{amt}</code>',
    admin_refund_failed: '❌ <b>فشل الاسترداد:</b> <code>{err}</code>',

    admin_stars_rate_current:
      '⭐ <b>سعر النجوم الحالي:</b> <code>{rate} نجمة = ١ دولار</code>\n\nللتغيير أرسل <code>/setstarsrate &lt;stars_per_usd&gt;</code>.',
    admin_stars_rate_invalid: '⚠️ أدخل عددًا صالحًا من النجوم لكل ١ دولار (مثل <code>50</code>).',
    admin_stars_rate_saved: '✅ <b>تم تحديث سعر نجوم تيليجرام:</b> <code>{rate} ⭐ = $1.00</code>',
    admin_prodseller_rejected: '❌ <b>تم رفض مفتاح مزوّد الحسابات الرقمية:</b> <code>{err}</code>',
    admin_prodseller_saved: '✅ <b>تم التحقق من مفتاح الوصول لمزوّد الحسابات الرقمية وحفظه</b>',
    admin_balance_tier_line: '💰 <b>الرصيد:</b> <code>${bal}</code> ({tier})',
    admin_live_products_line: '📦 <b>المنتجات المتاحة:</b> <code>{n}</code>',
    admin_prodseller_error: '⚠️ <b>خطأ من مزوّد الحسابات الرقمية:</b> <code>{err}</code>',
    admin_digital_markup_saved: '✅ تم ضبط هامش الربح للحسابات الرقمية على <b>{pct}٪</b>.',
    admin_prosmm_rejected: '❌ <b>تم رفض مفتاح بوابة الشبكات الاجتماعية:</b> <code>{err}</code>',
    admin_prosmm_saved: '✅ <b>تم التحقق من مفتاح الوصول لبوابة الشبكات الاجتماعية وحفظه</b>',
    admin_prosmm_balance_line: '💰 <b>رصيد بوابة الشبكات الاجتماعية:</b> <code>${bal} {cur}</code>',
    admin_catalog_synced_line: '📦 <b>تمت مزامنة قائمة الخدمات:</b> <code>{n}</code> خدمة (الإنجليزية والفارسية)',
    admin_prosmm_error: '⚠️ <b>خطأ من بوابة الشبكات الاجتماعية:</b> <code>{err}</code>',
    admin_smm_markup_current:
      '📈 <b>هامش ربح الشبكات الاجتماعية الحالي:</b> <code>+{pct}%</code>\n\nالاستخدام: <code>/setsmmmarkup &lt;percent&gt;</code> (مثل <code>/setsmmmarkup 25</code>)',
    admin_pct_invalid: '⚠️ أدخل نسبة صالحة بين <code>0</code> و<code>500</code>.',
    admin_smm_markup_saved: '✅ <b>تم تحديث هامش ربح الشبكات الاجتماعية إلى +{pct}٪</b>',
    admin_sync_smm_progress: '⏳ جارٍ مزامنة قائمة خدمات الشبكات الاجتماعية (الإنجليزية والفارسية)…',
    admin_sync_smm_done:
      '✅ <b>تمت مزامنة قائمة خدمات الشبكات الاجتماعية</b>\n• إجمالي الخدمات: <code>{n}</code>\n• الترجمات الفارسية: <code>{fa}</code>',
    admin_sync_failed: '❌ <b>فشلت المزامنة:</b> <code>{err}</code>',
    admin_afg_current:
      '💱 <b>سعر الأفغاني الحالي:</b> <code>١ دولار = {rate} أفغاني</code>\n\nالاستخدام: <code>/setafgrate &lt;afg_per_usd&gt;</code> (مثل <code>/setafgrate 70</code>)',
    admin_afg_invalid: '⚠️ أدخل سعرًا صالحًا للأفغاني مقابل ١ دولار (مثل <code>70</code>).',
    admin_afg_saved: '✅ <b>تم تحديث سعر صرف الأفغاني:</b> <code>١ دولار = {rate} أفغاني</code>',
    admin_markup_current:
      '📈 <b>هامش ربح الأرقام الحالي:</b> <code>+{pct}%</code>\n\nللتغيير أرسل <code>/setmarkup &lt;percent&gt;</code> (مثل <code>/setmarkup 20</code>).',
    admin_markup_saved: '✅ <b>تم تحديث هامش الربح إلى +{pct}%</b>',

    admin_refpoints_current: '🎁 <b>مكافأة الدعوة:</b> <code>{pts} نقطة</code> لكل دعوة\n\nالاستخدام: <code>/setrefpoints &lt;points&gt;</code>',
    admin_points_invalid: '⚠️ أدخل عدد نقاط صالحًا (مثل <code>{ex}</code>).',
    admin_refpoints_saved: '✅ <b>تم تحديث مكافأة الدعوة:</b> <code>+{pts} نقطة</code> لكل صديق جديد',
    admin_refbonus_current:
      '🎁 <b>هدية الترحيب للأصدقاء المدعوين:</b> <code>{pts} نقطة</code>\n\nالاستخدام: <code>/setrefbonus &lt;points&gt;</code>',
    admin_refbonus_saved: '✅ <b>تم تحديث هدية الترحيب:</b> <code>+{pts} نقطة</code>',
    admin_pointsrate_current: '🪙 <b>سعر النقاط:</b> <code>{rate} نقطة = ١ دولار</code>\n\nالاستخدام: <code>/setpointsrate &lt;points_per_usd&gt;</code>',
    admin_pointsrate_invalid: '⚠️ أدخل سعرًا صالحًا (مثل <code>100</code> أي ١٠٠ نقطة = ١ دولار).',
    admin_pointsrate_saved: '✅ <b>تم تحديث سعر النقاط:</b> <code>{rate} نقطة = ١ دولار</code>',
    admin_svcpoints_help:
      '<b>الاستخدام:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nمثال: <code>/setservicepoints tg 120</code>',
    admin_svcpoints_cleared: '✅ <b>تمت إزالة النقاط المخصصة</b> لـ <b>{label}</b> — يُستخدم الآن السعر الديناميكي بالدولار.',
    admin_svcpoints_invalid: '⚠️ أدخل عددًا موجبًا من النقاط (أو <code>clear</code>).',
    admin_svcpoints_saved: '✅ <b>تم ضبط نقاط الخدمة:</b> <b>{label}</b> = <code>{pts} نقطة</code>',
    admin_points_cfg_title: '🪙 <b>إعدادات النقاط والدعوات</b>',
    admin_points_cfg_reward: 'مكافأة الدعوة: <code>+{pts} نقطة</code>',
    admin_points_cfg_bonus: 'هدية الصديق: <code>+{pts} نقطة</code>',
    admin_points_cfg_rate: 'السعر الديناميكي: <code>{rate} نقطة = ١ دولار</code>',
    admin_points_overrides_hdr: '<b>أسعار مخصصة للخدمات</b>',
    admin_points_no_overrides: '<i>لا توجد أسعار مخصصة — كل الخدمات تستخدم السعر الديناميكي.</i>',
    admin_points_override_line: '• <b>{name}</b> (<code>{code}</code>): <code>{pts} نقطة</code>',
    admin_points_credited:
      '✅ <b>تمت إضافة النقاط</b>\nالمستخدم: <code>{id}</code>\nالمُضاف: <code>+{pts} نقطة</code>\nالرصيد الجديد: <code>{bal} نقطة</code>',
    admin_points_insufficient: '⚠️ النقاط غير كافية. لدى المستخدم <code>{id}</code> فقط <code>{bal} نقطة</code>.',
    admin_points_deducted:
      '✅ <b>تم خصم النقاط</b>\nالمستخدم: <code>{id}</code>\nالمخصوم: <code>-{pts} نقطة</code>\nالرصيد الجديد: <code>{bal} نقطة</code>',

    admin_block_self: '⚠️ لا يمكنك حظر نفسك — أنت مالك المنصة.',
    admin_blocked: '🚫 تم حظر المستخدم <code>{id}</code> (<b>{reason}</b>).',
    admin_unblocked: '✅ تم إلغاء حظر المستخدم <code>{id}</code>.',
    admin_no_blocked: '✅ لا يوجد مستخدمون محظورون حاليًا.',
    admin_blocked_title: '🚫 <b>المستخدمون المحظورون</b>',

    admin_order_refunded_notify: '↩️ تمت إعادة {amount} إلى حسابك عن الطلب #{key}.',
    admin_btn_bot_menu: '🏠 القائمة الرئيسية للبوت',
  },

  ru: {
    admin_denied: '⛔ Эта команда доступна только владельцу платформы.',
    admin_usage: '⚠️ <b>Использование:</b> {usage}',
    admin_toast_owner_only: '⛔ Только для владельца',
    admin_not_set: '<i>Не задано</i>',
    admin_not_configured: '<i>Ещё не настроено.</i>',
    admin_unknown_error: 'Неизвестная ошибка',
    admin_key_deleted_note: '<i>Сообщение с секретным ключом удалено в целях безопасности.</i>',

    admin_setkey_unreachable: '⚠️ <b>Не удалось связаться со шлюзом для проверки ключа</b>\n<code>{err}</code>',
    admin_setkey_rejected: '❌ <b>API-ключ отклонён</b>\n<code>{err}</code>\n\nПроверьте ключ и попробуйте снова.',
    admin_setkey_saved: '✅ <b>API-ключ шлюза проверен и сохранён</b>\n💰 <b>Баланс шлюза:</b> <code>${bal}</code>',
    admin_owner_set: '👑 <b>Владелец платформы назначен:</b> <code>{id}</code> ({name})',

    admin_new_crypto_deposit: '🟡 <b>Новая заявка на пополнение через Binance / крипту</b>',
    admin_dep_user_line: '👤 <b>Пользователь:</b> {name} (<code>{id}</code>)',
    admin_dep_proof_line: '🧾 <b>Подтверждение / TxID:</b> <code>{proof}</code>',
    admin_toast_dep_not_found: 'Заявка на пополнение не найдена.',
    admin_toast_dup_tx: '⛔ Этот TxID уже зачислен по другому заказу.',
    admin_toast_already: 'Уже в статусе {status}.',
    admin_toast_dep_approved: 'Пополнение одобрено и зачислено',
    admin_toast_dep_rejected: 'Пополнение отклонено',
    admin_dep_approved_msg:
      '✅ <b>Пополнение #{id} одобрено</b>\n👤 <b>Пользователь:</b> <code>{user}</code>\n💵 <b>Зачислено:</b> <code>+{amt}</code>\n💰 <b>Новый баланс пользователя:</b> <code>{bal}</code>',
    admin_dep_rejected_msg:
      '❌ <b>Пополнение #{id} отклонено</b>\n👤 <b>Пользователь:</b> <code>{user}</code>\n💵 <b>Сумма:</b> <code>{amt}</code>',

    admin_credited: '✅ Пользователю <code>{id}</code> зачислено <code>+{amt}</code>.\n💰 Новый баланс: <code>{bal}</code>',
    admin_user_wallet_credited:
      '💳 <b>Ваш кошелёк пополнен</b>\n\n<blockquote>➕ <b>Сумма:</b> <code>+{amt}</code>\n📝 <b>Комментарий:</b> {note}\n💰 <b>Новый баланс:</b> <code>{bal}</code></blockquote>',
    admin_debit_insufficient: '⚠️ У пользователя <code>{id}</code> только <code>{bal}</code> — списать <code>{amt}</code> нельзя.',
    admin_deducted: '✅ С пользователя <code>{id}</code> списано <code>-{amt}</code>.\n💰 Новый баланс: <code>{bal}</code>',

    admin_setpay_help:
      '⚠️ <b>Использование:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>\n\n<b>Поддерживаемые методы:</b>\n• <code>/setpay binance 1188044071</code>\n• <code>/setpay bep20 0xYourBscWalletAddress</code> (задаёт сразу USDT и USDC BEP20)\n• <code>/setpay usdt_bep20 0x...</code>\n• <code>/setpay usdc_bep20 0x...</code>',
    admin_setpay_saved: '✅ Адрес <b>{method}</b> сохранён:\n<code>{addr}</code>',
    admin_binance_help:
      '⚠️ <b>Использование:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>Включает автоматическую проверку номеров заказов Binance Pay. Ваше сообщение будет сразу удалено.</i>',
    admin_binance_saved: '✅ <b>Ключи Binance Pay API сохранены</b>\nТеперь номера заказов Binance Pay проверяются автоматически.',
    admin_sync_done:
      '✅ <b>Меню и команды бота синхронизированы</b>\n• Кнопка меню: <code>Commands</code>\n• Команд: <code>{n}</code> (EN, FA, AR, RU, TR)',
    admin_sync_owner_line: '• Команды владельца добавлены в ваше личное меню.',
    admin_payconfig_title: '⚙️ <b>Настройки оплаты</b>',
    admin_payconfig_stars: '⭐ <b>Telegram Stars (XTR):</b> <code>{rate} Stars = $1.00</code> (автопроверка)',
    admin_mode_auto: '(автопроверка включена)',
    admin_mode_review: '(ручная проверка)',
    admin_payinfo_current: '🟡 <b>Текущие реквизиты Binance Pay / крипто:</b>',
    admin_payinfo_hint: 'Чтобы изменить, отправьте:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
    admin_payinfo_saved: '✅ <b>Реквизиты Binance Pay / крипто обновлены</b>\n\n{info}',

    admin_refund_no_credit: '❌ <b>Возврат не выполнен:</b> зачисление для этого пользователя и номера платежа не найдено.',
    admin_refund_already: '⚠️ Этот платёж Stars уже возвращён (или возврат выполняется).',
    admin_refund_spent: '❌ <b>Возврат не выполнен:</b> баланс пользователя меньше зачисленных <code>{amt}</code> (средства потрачены).',
    admin_refund_done:
      '✅ <b>Возврат Telegram Stars выполнен</b>\n👤 Пользователь: <code>{id}</code>\n🧾 Номер платежа: <code>{charge}</code>\n💳 Списано с кошелька: <code>{amt}</code>',
    admin_refund_failed: '❌ <b>Возврат не выполнен:</b> <code>{err}</code>',

    admin_stars_rate_current:
      '⭐ <b>Текущий курс Stars:</b> <code>{rate} Stars = $1.00</code>\n\nЧтобы изменить, отправьте <code>/setstarsrate &lt;stars_per_usd&gt;</code>.',
    admin_stars_rate_invalid: '⚠️ Укажите корректное количество Stars за $1 (например, <code>50</code>).',
    admin_stars_rate_saved: '✅ <b>Курс Telegram Stars обновлён:</b> <code>{rate} ⭐ = $1.00</code>',
    admin_prodseller_rejected: '❌ <b>Ключ ProdSeller отклонён:</b> <code>{err}</code>',
    admin_prodseller_saved: '✅ <b>API-ключ ProdSeller проверен и сохранён</b>',
    admin_balance_tier_line: '💰 <b>Баланс:</b> <code>${bal}</code> ({tier})',
    admin_live_products_line: '📦 <b>Доступно товаров:</b> <code>{n}</code>',
    admin_prodseller_error: '⚠️ <b>Ошибка ProdSeller:</b> <code>{err}</code>',
    admin_digital_markup_saved: '✅ Наценка на цифровые аккаунты: <b>{pct}%</b>.',
    admin_prosmm_rejected: '❌ <b>Ключ ProSMM отклонён:</b> <code>{err}</code>',
    admin_prosmm_saved: '✅ <b>API-ключ ProSMM проверен и сохранён</b>',
    admin_prosmm_balance_line: '💰 <b>Баланс ProSMM:</b> <code>${bal} {cur}</code>',
    admin_catalog_synced_line: '📦 <b>Каталог синхронизирован:</b> <code>{n}</code> услуг (EN + FA)',
    admin_prosmm_error: '⚠️ <b>Ошибка ProSMM:</b> <code>{err}</code>',
    admin_smm_markup_current:
      '📈 <b>Текущая наценка SMM:</b> <code>+{pct}%</code>\n\nИспользование: <code>/setsmmmarkup &lt;percent&gt;</code> (например, <code>/setsmmmarkup 25</code>)',
    admin_pct_invalid: '⚠️ Укажите процент от <code>0</code> до <code>500</code>.',
    admin_smm_markup_saved: '✅ <b>Наценка SMM обновлена: +{pct}%</b>',
    admin_sync_smm_progress: '⏳ Синхронизируем каталог ProSMM (английский и персидский)…',
    admin_sync_smm_done:
      '✅ <b>Каталог ProSMM синхронизирован</b>\n• Всего услуг: <code>{n}</code>\n• Переводов на персидский: <code>{fa}</code>',
    admin_sync_failed: '❌ <b>Ошибка синхронизации:</b> <code>{err}</code>',
    admin_afg_current:
      '💱 <b>Текущий курс AFG:</b> <code>$1.00 = {rate} AFG</code>\n\nИспользование: <code>/setafgrate &lt;afg_per_usd&gt;</code> (например, <code>/setafgrate 70</code>)',
    admin_afg_invalid: '⚠️ Укажите корректный курс AFG за $1 (например, <code>70</code>).',
    admin_afg_saved: '✅ <b>Курс AFG обновлён:</b> <code>$1.00 = {rate} AFG</code>',
    admin_markup_current:
      '📈 <b>Текущая наценка на номера:</b> <code>+{pct}%</code>\n\nЧтобы изменить, отправьте <code>/setmarkup &lt;percent&gt;</code> (например, <code>/setmarkup 20</code>).',
    admin_markup_saved: '✅ <b>Наценка обновлена: +{pct}%</b>',

    admin_refpoints_current: '🎁 <b>Награда за приглашение:</b> <code>{pts} балл.</code>\n\nИспользование: <code>/setrefpoints &lt;points&gt;</code>',
    admin_points_invalid: '⚠️ Укажите корректное количество баллов (например, <code>{ex}</code>).',
    admin_refpoints_saved: '✅ <b>Награда за приглашение обновлена:</b> <code>+{pts} балл.</code> за нового друга',
    admin_refbonus_current:
      '🎁 <b>Приветственный бонус приглашённым:</b> <code>{pts} балл.</code>\n\nИспользование: <code>/setrefbonus &lt;points&gt;</code>',
    admin_refbonus_saved: '✅ <b>Приветственный бонус обновлён:</b> <code>+{pts} балл.</code>',
    admin_pointsrate_current: '🪙 <b>Курс баллов:</b> <code>{rate} балл. = $1.00</code>\n\nИспользование: <code>/setpointsrate &lt;points_per_usd&gt;</code>',
    admin_pointsrate_invalid: '⚠️ Укажите корректный курс (например, <code>100</code> — это 100 баллов = $1.00).',
    admin_pointsrate_saved: '✅ <b>Курс баллов обновлён:</b> <code>{rate} балл. = $1.00</code>',
    admin_svcpoints_help:
      '<b>Использование:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nПример: <code>/setservicepoints tg 120</code>',
    admin_svcpoints_cleared: '✅ <b>Индивидуальная цена в баллах удалена</b> для <b>{label}</b> — теперь действует динамический курс USD.',
    admin_svcpoints_invalid: '⚠️ Укажите положительное число баллов (или <code>clear</code>).',
    admin_svcpoints_saved: '✅ <b>Цена в баллах задана:</b> <b>{label}</b> = <code>{pts} балл.</code>',
    admin_points_cfg_title: '🪙 <b>Настройки баллов и рефералов</b>',
    admin_points_cfg_reward: 'Награда за приглашение: <code>+{pts} балл.</code>',
    admin_points_cfg_bonus: 'Бонус другу: <code>+{pts} балл.</code>',
    admin_points_cfg_rate: 'Динамический курс: <code>{rate} балл. = $1.00</code>',
    admin_points_overrides_hdr: '<b>Индивидуальные цены сервисов</b>',
    admin_points_no_overrides: '<i>Индивидуальных цен нет — все сервисы используют динамический курс.</i>',
    admin_points_override_line: '• <b>{name}</b> (<code>{code}</code>): <code>{pts} балл.</code>',
    admin_points_credited:
      '✅ <b>Баллы начислены</b>\nПользователь: <code>{id}</code>\nНачислено: <code>+{pts} балл.</code>\nНовый баланс: <code>{bal} балл.</code>',
    admin_points_insufficient: '⚠️ Недостаточно баллов. У пользователя <code>{id}</code> только <code>{bal} балл.</code>',
    admin_points_deducted:
      '✅ <b>Баллы списаны</b>\nПользователь: <code>{id}</code>\nСписано: <code>-{pts} балл.</code>\nНовый баланс: <code>{bal} балл.</code>',

    admin_block_self: '⚠️ Нельзя заблокировать себя — вы владелец платформы.',
    admin_blocked: '🚫 Пользователь <code>{id}</code> заблокирован (<b>{reason}</b>).',
    admin_unblocked: '✅ Пользователь <code>{id}</code> разблокирован.',
    admin_no_blocked: '✅ Сейчас нет заблокированных пользователей.',
    admin_blocked_title: '🚫 <b>Заблокированные пользователи</b>',

    admin_order_refunded_notify: '↩️ На ваш счёт возвращено {amount} по заказу #{key}.',
    admin_btn_bot_menu: '🏠 Главное меню бота',
  },

  tr: {
    admin_denied: '⛔ Bu komut yalnızca platform sahibine açıktır.',
    admin_usage: '⚠️ <b>Kullanım:</b> {usage}',
    admin_toast_owner_only: '⛔ Yalnızca sahip',
    admin_not_set: '<i>Ayarlanmadı</i>',
    admin_not_configured: '<i>Henüz yapılandırılmadı.</i>',
    admin_unknown_error: 'Bilinmeyen hata',
    admin_key_deleted_note: '<i>Gizli anahtarı içeren mesajınız güvenlik için silindi.</i>',

    admin_setkey_unreachable: '⚠️ <b>Anahtarı doğrulamak için ağ geçidine ulaşılamadı</b>\n<code>{err}</code>',
    admin_setkey_rejected: '❌ <b>API anahtarı reddedildi</b>\n<code>{err}</code>\n\nLütfen anahtarı kontrol edip tekrar deneyin.',
    admin_setkey_saved: '✅ <b>Ağ geçidi API anahtarı doğrulandı ve kaydedildi</b>\n💰 <b>Ağ geçidi bakiyesi:</b> <code>${bal}</code>',
    admin_owner_set: '👑 <b>Platform sahibi belirlendi:</b> <code>{id}</code> ({name})',

    admin_new_crypto_deposit: '🟡 <b>Yeni Binance / kripto yükleme talebi</b>',
    admin_dep_user_line: '👤 <b>Kullanıcı:</b> {name} (<code>{id}</code>)',
    admin_dep_proof_line: '🧾 <b>Kanıt / TxID:</b> <code>{proof}</code>',
    admin_toast_dep_not_found: 'Yükleme talebi bulunamadı.',
    admin_toast_dup_tx: '⛔ Bu TxID başka bir siparişte zaten yüklendi.',
    admin_toast_already: 'Zaten {status}.',
    admin_toast_dep_approved: 'Yükleme onaylandı ve hesaba geçti',
    admin_toast_dep_rejected: 'Yükleme reddedildi',
    admin_dep_approved_msg:
      '✅ <b>Yükleme #{id} onaylandı</b>\n👤 <b>Kullanıcı:</b> <code>{user}</code>\n💵 <b>Yüklenen:</b> <code>+{amt}</code>\n💰 <b>Kullanıcının yeni bakiyesi:</b> <code>{bal}</code>',
    admin_dep_rejected_msg:
      '❌ <b>Yükleme #{id} reddedildi</b>\n👤 <b>Kullanıcı:</b> <code>{user}</code>\n💵 <b>Tutar:</b> <code>{amt}</code>',

    admin_credited: '✅ <code>{id}</code> kullanıcısına <code>+{amt}</code> yüklendi.\n💰 Yeni bakiye: <code>{bal}</code>',
    admin_user_wallet_credited:
      '💳 <b>Cüzdanınıza bakiye yüklendi</b>\n\n<blockquote>➕ <b>Tutar:</b> <code>+{amt}</code>\n📝 <b>Not:</b> {note}\n💰 <b>Yeni bakiye:</b> <code>{bal}</code></blockquote>',
    admin_debit_insufficient: '⚠️ <code>{id}</code> kullanıcısının yalnızca <code>{bal}</code> bakiyesi var — <code>{amt}</code> düşülemez.',
    admin_deducted: '✅ <code>{id}</code> kullanıcısından <code>-{amt}</code> düşüldü.\n💰 Yeni bakiye: <code>{bal}</code>',

    admin_setpay_help:
      '⚠️ <b>Kullanım:</b> <code>/setpay &lt;method&gt; &lt;address_or_uid&gt;</code>\n\n<b>Desteklenen yöntemler:</b>\n• <code>/setpay binance 1188044071</code>\n• <code>/setpay bep20 0xYourBscWalletAddress</code> (USDT ve USDC BEP20’yi birlikte ayarlar)\n• <code>/setpay usdt_bep20 0x...</code>\n• <code>/setpay usdc_bep20 0x...</code>',
    admin_setpay_saved: '✅ <b>{method}</b> adresi kaydedildi:\n<code>{addr}</code>',
    admin_binance_help:
      '⚠️ <b>Kullanım:</b> <code>/setbinanceapi &lt;api_key&gt; &lt;api_secret&gt;</code>\n<i>Binance Pay sipariş numaralarının otomatik doğrulanmasını etkinleştirir. Mesajınız hemen silinir.</i>',
    admin_binance_saved: '✅ <b>Binance Pay API bilgileri kaydedildi</b>\nBinance Pay sipariş numaraları artık otomatik doğrulanacak.',
    admin_sync_done:
      '✅ <b>Bot menüsü ve komutlar senkronize edildi</b>\n• Menü düğmesi: <code>Commands</code>\n• Komut sayısı: <code>{n}</code> (EN, FA, AR, RU, TR)',
    admin_sync_owner_line: '• Sahip komutları özel menünüze eklendi.',
    admin_payconfig_title: '⚙️ <b>Ödeme ayarları</b>',
    admin_payconfig_stars: '⭐ <b>Telegram Stars (XTR):</b> <code>{rate} Stars = $1.00</code> (otomatik doğrulama)',
    admin_mode_auto: '(otomatik doğrulama açık)',
    admin_mode_review: '(manuel inceleme)',
    admin_payinfo_current: '🟡 <b>Mevcut Binance Pay / kripto yükleme bilgileri:</b>',
    admin_payinfo_hint: 'Güncellemek için şunu gönderin:\n<code>/setpayinfo Binance Pay ID: 123456789 | USDT (TRC20): T...</code>',
    admin_payinfo_saved: '✅ <b>Binance Pay / kripto yükleme bilgileri güncellendi</b>\n\n{info}',

    admin_refund_no_credit: '❌ <b>İade başarısız:</b> bu kullanıcı ve ödeme numarası için cüzdan yüklemesi bulunamadı.',
    admin_refund_already: '⚠️ Bu Stars ödemesi zaten iade edildi (veya iade sürüyor).',
    admin_refund_spent: '❌ <b>İade başarısız:</b> kullanıcının bakiyesi yüklenen <code>{amt}</code> tutarından az (harcanmış).',
    admin_refund_done:
      '✅ <b>Telegram Stars iadesi yapıldı</b>\n👤 Kullanıcı: <code>{id}</code>\n🧾 Ödeme no: <code>{charge}</code>\n💳 Cüzdandan düşülen: <code>{amt}</code>',
    admin_refund_failed: '❌ <b>İade başarısız:</b> <code>{err}</code>',

    admin_stars_rate_current:
      '⭐ <b>Mevcut Stars kuru:</b> <code>{rate} Stars = $1.00</code>\n\nDeğiştirmek için <code>/setstarsrate &lt;stars_per_usd&gt;</code> gönderin.',
    admin_stars_rate_invalid: '⚠️ $1 başına geçerli bir Stars sayısı girin (ör. <code>50</code>).',
    admin_stars_rate_saved: '✅ <b>Telegram Stars kuru güncellendi:</b> <code>{rate} ⭐ = $1.00</code>',
    admin_prodseller_rejected: '❌ <b>ProdSeller anahtarı reddedildi:</b> <code>{err}</code>',
    admin_prodseller_saved: '✅ <b>ProdSeller API anahtarı doğrulandı ve kaydedildi</b>',
    admin_balance_tier_line: '💰 <b>Bakiye:</b> <code>${bal}</code> ({tier})',
    admin_live_products_line: '📦 <b>Aktif ürünler:</b> <code>{n}</code>',
    admin_prodseller_error: '⚠️ <b>ProdSeller hatası:</b> <code>{err}</code>',
    admin_digital_markup_saved: '✅ Dijital hesap kâr marjı <b>%{pct}</b> olarak ayarlandı.',
    admin_prosmm_rejected: '❌ <b>ProSMM anahtarı reddedildi:</b> <code>{err}</code>',
    admin_prosmm_saved: '✅ <b>ProSMM API anahtarı doğrulandı ve kaydedildi</b>',
    admin_prosmm_balance_line: '💰 <b>ProSMM bakiyesi:</b> <code>${bal} {cur}</code>',
    admin_catalog_synced_line: '📦 <b>Katalog senkronize edildi:</b> <code>{n}</code> hizmet (EN + FA)',
    admin_prosmm_error: '⚠️ <b>ProSMM hatası:</b> <code>{err}</code>',
    admin_smm_markup_current:
      '📈 <b>Mevcut SMM kâr marjı:</b> <code>+%{pct}</code>\n\nKullanım: <code>/setsmmmarkup &lt;percent&gt;</code> (ör. <code>/setsmmmarkup 25</code>)',
    admin_pct_invalid: '⚠️ <code>0</code> ile <code>500</code> arasında geçerli bir yüzde girin.',
    admin_smm_markup_saved: '✅ <b>SMM kâr marjı +%{pct} olarak güncellendi</b>',
    admin_sync_smm_progress: '⏳ ProSMM kataloğu senkronize ediliyor (İngilizce ve Farsça)…',
    admin_sync_smm_done:
      '✅ <b>ProSMM kataloğu senkronize edildi</b>\n• Toplam hizmet: <code>{n}</code>\n• Farsça çeviriler: <code>{fa}</code>',
    admin_sync_failed: '❌ <b>Senkronizasyon başarısız:</b> <code>{err}</code>',
    admin_afg_current:
      '💱 <b>Mevcut AFG kuru:</b> <code>$1.00 = {rate} AFG</code>\n\nKullanım: <code>/setafgrate &lt;afg_per_usd&gt;</code> (ör. <code>/setafgrate 70</code>)',
    admin_afg_invalid: '⚠️ $1 başına geçerli bir AFG kuru girin (ör. <code>70</code>).',
    admin_afg_saved: '✅ <b>AFG kuru güncellendi:</b> <code>$1.00 = {rate} AFG</code>',
    admin_markup_current:
      '📈 <b>Numaralar için mevcut kâr marjı:</b> <code>+%{pct}</code>\n\nDeğiştirmek için <code>/setmarkup &lt;percent&gt;</code> gönderin (ör. <code>/setmarkup 20</code>).',
    admin_markup_saved: '✅ <b>Kâr marjı +%{pct} olarak güncellendi</b>',

    admin_refpoints_current: '🎁 <b>Davet ödülü:</b> davet başına <code>{pts} puan</code>\n\nKullanım: <code>/setrefpoints &lt;points&gt;</code>',
    admin_points_invalid: '⚠️ Geçerli bir puan sayısı girin (ör. <code>{ex}</code>).',
    admin_refpoints_saved: '✅ <b>Davet ödülü güncellendi:</b> yeni arkadaş başına <code>+{pts} puan</code>',
    admin_refbonus_current:
      '🎁 <b>Davet edilen arkadaşlara hoş geldin bonusu:</b> <code>{pts} puan</code>\n\nKullanım: <code>/setrefbonus &lt;points&gt;</code>',
    admin_refbonus_saved: '✅ <b>Hoş geldin bonusu güncellendi:</b> <code>+{pts} puan</code>',
    admin_pointsrate_current: '🪙 <b>Puan kuru:</b> <code>{rate} puan = $1.00</code>\n\nKullanım: <code>/setpointsrate &lt;points_per_usd&gt;</code>',
    admin_pointsrate_invalid: '⚠️ Geçerli bir kur girin (ör. 100 puan = $1.00 için <code>100</code>).',
    admin_pointsrate_saved: '✅ <b>Puan kuru güncellendi:</b> <code>{rate} puan = $1.00</code>',
    admin_svcpoints_help:
      '<b>Kullanım:</b>\n<code>/setservicepoints &lt;service_code&gt; &lt;points&gt;</code>\n<code>/setservicepoints &lt;service_code&gt; clear</code>\n\nÖrnek: <code>/setservicepoints tg 120</code>',
    admin_svcpoints_cleared: '✅ <b>{label}</b> için <b>özel puan fiyatı kaldırıldı</b> — artık dinamik USD kuru kullanılıyor.',
    admin_svcpoints_invalid: '⚠️ Pozitif bir puan sayısı girin (veya <code>clear</code>).',
    admin_svcpoints_saved: '✅ <b>Hizmet puanı ayarlandı:</b> <b>{label}</b> = <code>{pts} puan</code>',
    admin_points_cfg_title: '🪙 <b>Puan ve davet ayarları</b>',
    admin_points_cfg_reward: 'Davet ödülü: <code>+{pts} puan</code>',
    admin_points_cfg_bonus: 'Arkadaş bonusu: <code>+{pts} puan</code>',
    admin_points_cfg_rate: 'Dinamik kur: <code>{rate} puan = $1.00</code>',
    admin_points_overrides_hdr: '<b>Özel hizmet fiyatları</b>',
    admin_points_no_overrides: '<i>Özel fiyat yok — tüm hizmetler dinamik kuru kullanıyor.</i>',
    admin_points_override_line: '• <b>{name}</b> (<code>{code}</code>): <code>{pts} puan</code>',
    admin_points_credited:
      '✅ <b>Puan eklendi</b>\nKullanıcı: <code>{id}</code>\nEklenen: <code>+{pts} puan</code>\nYeni bakiye: <code>{bal} puan</code>',
    admin_points_insufficient: '⚠️ Yetersiz puan. <code>{id}</code> kullanıcısının yalnızca <code>{bal} puan</code> bakiyesi var.',
    admin_points_deducted:
      '✅ <b>Puan düşüldü</b>\nKullanıcı: <code>{id}</code>\nDüşülen: <code>-{pts} puan</code>\nYeni bakiye: <code>{bal} puan</code>',

    admin_block_self: '⚠️ Kendinizi engelleyemezsiniz — platform sahibisiniz.',
    admin_blocked: '🚫 <code>{id}</code> kullanıcısı engellendi (<b>{reason}</b>).',
    admin_unblocked: '✅ <code>{id}</code> kullanıcısının engeli kaldırıldı.',
    admin_no_blocked: '✅ Şu anda engellenmiş kullanıcı yok.',
    admin_blocked_title: '🚫 <b>Engellenen kullanıcılar</b>',

    admin_order_refunded_notify: '↩️ #{key} numaralı sipariş için {amount} hesabınıza iade edildi.',
    admin_btn_bot_menu: '🏠 Bot Ana Menüsü',
  },
};
