/**
 * Copy for the main-server integration (API errors, maintenance, Stars results), merged into
 * MESSAGES by lib/i18n.js. Every key exists in all five languages with identical {placeholders}.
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
  ar: {
    bot_maintenance: '🛠 <b>گلیم قيد التحديث</b>\nسنعود خلال دقائق. رصيدك وطلباتك في أمان.',
    api_err_insufficient_balance: 'رصيد المحفظة غير كافٍ. اشحن محفظتك وحاول مرة أخرى.',
    api_err_insufficient_points: 'نقاطك غير كافية لهذا الشراء.',
    api_err_restricted: 'حسابك مقيّد. يرجى التواصل مع الدعم.',
    api_err_network: 'تعذّر الوصول إلى گلیم مؤقتًا. حاول مرة أخرى بعد قليل.',
    bot_paysupport_contact: '👤 <b>الدعم:</b> @{user}',
    bot_stars_paid_pending:
      '⏳ <b>تم استلام دفعة النجوم</b>\nتعذّر تأكيدها الآن — ستُضاف تلقائيًا أو سيراجعها الدعم.\nمعرّف الدفع: <code>{id}</code>',
    bot_stars_number_ready: '✅ <b>رقمك جاهز</b>',
    bot_stars_number_failed:
      '⚠️ <b>تعذّر تفعيل الرقم</b>\n{err}\n\nالمبلغ موجود في محفظتك — يمكنك الشراء مجددًا في أي وقت.',
  },
  ru: {
    bot_maintenance: '🛠 <b>Gelim обновляется</b>\nВернёмся через несколько минут. Ваш баланс и заказы в безопасности.',
    api_err_insufficient_balance: 'Недостаточно средств в кошельке. Пополните кошелёк и попробуйте снова.',
    api_err_insufficient_points: 'Недостаточно баллов для этой покупки.',
    api_err_restricted: 'Ваш аккаунт ограничен. Обратитесь в поддержку.',
    api_err_network: 'Gelim временно недоступен. Попробуйте ещё раз чуть позже.',
    bot_paysupport_contact: '👤 <b>Поддержка:</b> @{user}',
    bot_stars_paid_pending:
      '⏳ <b>Оплата Stars получена</b>\nСейчас не удалось её подтвердить — она зачислится автоматически или её проверит поддержка.\nID платежа: <code>{id}</code>',
    bot_stars_number_ready: '✅ <b>Ваш номер готов</b>',
    bot_stars_number_failed:
      '⚠️ <b>Не удалось активировать номер</b>\n{err}\n\nОплата зачислена на ваш кошелёк — можно купить снова в любое время.',
  },
  tr: {
    bot_maintenance: '🛠 <b>Gelim güncelleniyor</b>\nBirkaç dakika içinde döneceğiz. Bakiyen ve siparişlerin güvende.',
    api_err_insufficient_balance: 'Cüzdan bakiyesi yetersiz. Cüzdanına bakiye yükleyip tekrar dene.',
    api_err_insufficient_points: 'Bu satın alma için puanın yetersiz.',
    api_err_restricted: 'Hesabın kısıtlandı. Lütfen destekle iletişime geç.',
    api_err_network: 'Gelim’e şu anda ulaşılamıyor. Lütfen biraz sonra tekrar dene.',
    bot_paysupport_contact: '👤 <b>Destek:</b> @{user}',
    bot_stars_paid_pending:
      '⏳ <b>Stars ödemesi alındı</b>\nŞu anda onaylanamadı — otomatik olarak eklenecek ya da destek kontrol edecek.\nÖdeme kimliği: <code>{id}</code>',
    bot_stars_number_ready: '✅ <b>Numaran hazır</b>',
    bot_stars_number_failed:
      '⚠️ <b>Numara etkinleştirilemedi</b>\n{err}\n\nÖdemen cüzdanında — istediğin zaman yeniden satın alabilirsin.',
  },
};
