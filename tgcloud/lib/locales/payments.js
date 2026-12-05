/**
 * Bot copy for the "payments" domain, merged into MESSAGES by lib/i18n.js.
 * Every key must exist in both languages with identical {placeholders}
 * (enforced by scripts/check-i18n.ts). Prefix keys with "pay_" to avoid collisions.
 * Strings used as processPaymentProof() reasons (pay_err_*) are plain text: callers escape them.
 */
export default {
  en: {
    pay_invoice_title_number: 'Gelim Number ({svc} · {amt})',
    pay_invoice_title_topup: 'Gelim Wallet Top-Up ({amt})',
    pay_invoice_desc_number: 'Instant payment of {amt} to activate your virtual number automatically.',
    pay_invoice_desc_topup: 'Instant credit of {amt} to your Gelim wallet.',
    // Payment-method keyboard
    pay_btn_wallet: '💳 Pay from Wallet · ${usd}',
    pay_btn_wallet_short: '💳 Wallet · ${usd} short',
    pay_btn_points: '🎁 Pay with Points · {pts} pts',
    pay_btn_points_earn: '🎁 Points {have}/{need} · Earn More',
    pay_btn_stars: '⭐ Telegram Stars · {stars}',
    pay_btn_back: '‹ Back',
    pay_btn_wallet_back: '‹ Wallet',
    pay_btn_main_menu: '‹ Main Menu',
    pay_btn_cancel_order: '✖️ Cancel Payment',
    // Payment order message
    pay_order_id: '📄 <b>Order ID:</b> <code>#{id}</code>',
    pay_amount: '💰 <b>Amount:</b> <code>{amount} {cur}</code>',
    pay_service_line: '📦 <b>Service:</b> {service} ({country})',
    pay_binance_send_to: 'Send the payment to this <b>Binance Pay ID (UID)</b>:',
    pay_binance_steps:
      '<blockquote>1. In Binance, open <b>Pay → Send</b> and enter the UID above.\n2. Send exactly <code>{amount} USD</code>.\n3. Paste your <b>Binance Pay Order ID</b> here — it’s verified automatically.</blockquote>',
    pay_deadline: '⏱ <b>Pay within {min} minutes</b> — before <b>{time}</b> (Kabul time).',
    pay_crypto_send_to: 'Send <b>{cur}</b> on <b>{network}</b> to this address:',
    pay_crypto_scan: '<i>Scan the QR code above, or tap the address to copy it.</i>',
    pay_crypto_steps:
      '<blockquote>1. Send the <b>exact amount</b>, including every decimal digit — it’s reserved for this order.\n2. Use only <b>{cur}</b> on the <b>{network}</b> network.\n3. Paste the <b>transaction ID (TxID)</b> here — it’s verified automatically.</blockquote>',
    pay_crypto_late:
      '⚠️ Don’t send anything after the deadline. If you already sent it, submit the TxID anyway — late transfers are reviewed by support.',
    // Order creation
    pay_unsupported: '⚠️ This payment method isn’t supported.',
    pay_too_many_open: '⚠️ You have too many open payment orders. Complete or cancel one first.',
    pay_method_not_set: '⚠️ <b>{method}</b> isn’t available right now. Please choose another payment method.',
    pay_create_failed: '⚠️ Could not create the payment order. Please try again.',
    // processPaymentProof reasons (plain text)
    pay_err_not_found: 'Payment order not found.',
    pay_err_completed: 'This payment order has already been completed.',
    pay_err_inactive: 'This payment order is no longer active.',
    pay_err_invalid_binance: 'Please paste a valid Binance Pay Order ID.',
    pay_err_invalid_txid: 'Please paste a valid transaction hash (TxID).',
    pay_err_txid_reused: '⛔ This TxID / Order ID has already been submitted on another order.',
    pay_err_txid_used: '⛔ This TxID / Order ID has already been used.',
    pay_err_processed: 'This payment order has already been processed.',
    // Service checkout
    pay_checkout_title: '🛒 <b>Checkout</b>',
    pay_lbl_service: 'Service',
    pay_lbl_country: 'Country',
    pay_lbl_stock: 'In stock',
    pay_lbl_price: 'Price',
    pay_lbl_balance: 'Wallet balance',
    pay_choose_method: 'Choose how you’d like to pay:',
    pay_choose_direct: 'Pay directly below, or invite friends to earn points:',
    // Deposit notifications
    pay_deposit_approved: '✅ <b>Top-Up Approved</b>\n\n🆔 Order <code>#{id}</code>\n💳 <code>+{amount}</code> added to your wallet',
    pay_deposit_rejected:
      '❌ <b>Top-Up #{id} Rejected</b>\nAmount: <code>{amount}</code>\n\n<i>If you believe this is a mistake, please contact support.</i>',
  },
  fa: {
    pay_invoice_title_number: 'شماره یک\u200cتپ ({svc} · {amt})',
    pay_invoice_title_topup: 'افزایش موجودی یک\u200cتپ ({amt})',
    pay_invoice_desc_number: 'پرداخت فوری {amt} برای فعال‌سازی خودکار شماره مجازی شما.',
    pay_invoice_desc_topup: 'افزودن فوری {amt} به کیف پول گلیم شما.',
    pay_btn_wallet: '💳 پرداخت از کیف پول · ${usd}',
    pay_btn_wallet_short: '💳 کیف پول · کسری ${usd}',
    pay_btn_points: '🎁 پرداخت با امتیاز · {pts} امتیاز',
    pay_btn_points_earn: '🎁 امتیاز {have}/{need} · کسب امتیاز',
    pay_btn_stars: '⭐ استارز تلگرام · {stars}',
    pay_btn_back: '‹ بازگشت',
    pay_btn_wallet_back: '‹ کیف پول',
    pay_btn_main_menu: '‹ منوی اصلی',
    pay_btn_cancel_order: '✖️ لغو پرداخت',
    pay_order_id: '📄 <b>شماره سفارش:</b> <code>#{id}</code>',
    pay_amount: '💰 <b>مبلغ:</b> <code>{amount} {cur}</code>',
    pay_service_line: '📦 <b>سرویس:</b> {service} ({country})',
    pay_binance_send_to: 'مبلغ را به این <b>شناسه بایننس‌پی</b> بفرستید:',
    pay_binance_steps:
      '<blockquote>۱. در برنامه بایننس، بخش <b>Pay → Send</b> را باز کنید و شناسه بالا را وارد کنید.\n۲. دقیقاً <code>{amount}</code> دلار بفرستید.\n۳. <b>شماره سفارش بایننس‌پی</b> را همین‌جا بفرستید — به‌صورت خودکار تأیید می‌شود.</blockquote>',
    pay_deadline: '⏱ <b>مهلت پرداخت: {min} دقیقه</b> — تا ساعت <b>{time}</b> (به وقت کابل).',
    pay_crypto_send_to: '<b>{cur}</b> را روی شبکه <b>{network}</b> به این آدرس بفرستید:',
    pay_crypto_scan: '<i>کیوآرکد بالا را اسکن کنید یا روی آدرس بزنید تا کپی شود.</i>',
    pay_crypto_steps:
      '<blockquote>۱. <b>دقیقاً همین مبلغ</b> را با تمام ارقام اعشار بفرستید — این مبلغ برای سفارش شما رزرو شده است.\n۲. فقط <b>{cur}</b> روی شبکه <b>{network}</b> بفرستید.\n۳. <b>شناسه تراکنش (هش)</b> را همین‌جا بفرستید — به‌صورت خودکار تأیید می‌شود.</blockquote>',
    pay_crypto_late:
      '⚠️ پس از پایان مهلت چیزی نفرستید. اگر قبلاً فرستاده‌اید، شناسه تراکنش را بفرستید تا پشتیبانی آن را بررسی کند.',
    pay_unsupported: '⚠️ این روش پرداخت پشتیبانی نمی‌شود.',
    pay_too_many_open: '⚠️ تعداد سفارش‌های پرداخت باز شما زیاد است. ابتدا یکی را تکمیل یا لغو کنید.',
    pay_method_not_set: '⚠️ <b>{method}</b> فعلاً در دسترس نیست. لطفاً روش پرداخت دیگری انتخاب کنید.',
    pay_create_failed: '⚠️ ایجاد سفارش پرداخت ممکن نشد. لطفاً دوباره تلاش کنید.',
    pay_err_not_found: 'سفارش پرداخت پیدا نشد.',
    pay_err_completed: 'این سفارش پرداخت قبلاً تکمیل شده است.',
    pay_err_inactive: 'این سفارش پرداخت دیگر فعال نیست.',
    pay_err_invalid_binance: 'لطفاً یک شماره سفارش معتبر بایننس‌پی بفرستید.',
    pay_err_invalid_txid: 'لطفاً یک شناسه تراکنش (هش) معتبر بفرستید.',
    pay_err_txid_reused: '⛔ این شناسه تراکنش یا شماره سفارش قبلاً برای سفارش دیگری ثبت شده است.',
    pay_err_txid_used: '⛔ این شناسه تراکنش یا شماره سفارش قبلاً استفاده شده است.',
    pay_err_processed: 'این سفارش پرداخت قبلاً پردازش شده است.',
    pay_checkout_title: '🛒 <b>تأیید خرید شماره</b>',
    pay_lbl_service: 'سرویس',
    pay_lbl_country: 'کشور',
    pay_lbl_stock: 'موجودی',
    pay_lbl_price: 'قیمت',
    pay_lbl_balance: 'موجودی کیف پول',
    pay_choose_method: 'روش پرداخت را انتخاب کنید:',
    pay_choose_direct: 'مستقیم پرداخت کنید یا با دعوت دوستان امتیاز بگیرید:',
    pay_deposit_approved: '✅ <b>شارژ تأیید شد</b>\n\n🆔 سفارش <code>#{id}</code>\n💳 <code>+{amount}</code> به کیف پول شما اضافه شد',
    pay_deposit_rejected:
      '❌ <b>شارژ #{id} رد شد</b>\nمبلغ: <code>{amount}</code>\n\n<i>اگر فکر می‌کنید اشتباهی رخ داده، با پشتیبانی تماس بگیرید.</i>',
  },
};
