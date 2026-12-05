/**
 * Copy for the main-server integration (API errors, maintenance, Stars results), merged into
 * MESSAGES by lib/i18n.js. Every key exists in both languages with identical {placeholders}.
 */
export default {
  en: {
    bot_maintenance: '🛠 <b>Gelim is updating</b>\nWe’ll be back in a few minutes. Your balance and orders are safe.',
    api_err_insufficient_balance: 'Not enough wallet balance. Top up your wallet and try again.',
    api_err_insufficient_points: 'Not enough points for this purchase.',
    api_err_restricted: 'Your account is restricted. Please contact support.',
    api_err_network: 'Gelim is temporarily unreachable. Please try again in a moment.',
    bot_paysupport_contact: '👤 <b>Support:</b> @{user}',
    bot_stars_paid_pending:
      '⏳ <b>Stars payment received</b>\nWe couldn’t confirm it right now — it will be credited automatically, or support will check it.\nCharge ID: <code>{id}</code>',
    bot_stars_number_ready: '✅ <b>Your number is ready</b>',
    bot_stars_number_failed:
      '⚠️ <b>The number couldn’t be activated</b>\n{err}\n\nYour payment is in your wallet — you can buy again any time.',
  },
  fa: {
    bot_maintenance: '🛠 <b>گلیم در حال به‌روزرسانی است</b>\nتا چند دقیقه دیگر برمی‌گردیم. موجودی و سفارش‌های شما امن است.',
    api_err_insufficient_balance: 'موجودی کیف پول کافی نیست. کیف پول را شارژ کنید و دوباره امتحان کنید.',
    api_err_insufficient_points: 'امتیاز شما برای این خرید کافی نیست.',
    api_err_restricted: 'حساب شما محدود شده است. لطفاً با پشتیبانی تماس بگیرید.',
    api_err_network: 'دسترسی به گلیم موقتاً ممکن نیست. لطفاً چند لحظه دیگر دوباره امتحان کنید.',
    bot_paysupport_contact: '👤 <b>پشتیبانی:</b> @{user}',
    bot_stars_paid_pending:
      '⏳ <b>پرداخت استارز دریافت شد</b>\nالان امکان تأیید نبود — به‌صورت خودکار به کیف پول اضافه می‌شود یا پشتیبانی بررسی می‌کند.\nشناسه پرداخت: <code>{id}</code>',
    bot_stars_number_ready: '✅ <b>شماره شما آماده است</b>',
    bot_stars_number_failed:
      '⚠️ <b>فعال‌سازی شماره ممکن نشد</b>\n{err}\n\nمبلغ پرداختی در کیف پول شماست — هر زمان می‌توانید دوباره خرید کنید.',
  },
};
