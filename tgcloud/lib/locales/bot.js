/**
 * Bot copy for the "bot" domain, merged into MESSAGES by lib/i18n.js.
 * Every key must exist in both languages with identical {placeholders}
 * (enforced by scripts/check-i18n.ts). Prefix keys with "bot_" to avoid collisions.
 */
export default {
  en: {
    bot_id_info: '🆔 <b>Your Telegram ID:</b> <code>{id}</code>\n💬 <b>Chat ID:</b> <code>{chat}</code>',
    bot_pending: 'pending',

    // Payments & top-up
    bot_stars_paid_title: '✅ <b>Telegram Stars payment received</b>',
    bot_stars_paid_line: '⭐ <b>Paid:</b> <code>{stars} Stars</code>',
    bot_credited_line: '💳 <b>Credited:</b> <code>+{amt}</code>',
    bot_balance_line: '💰 <b>Wallet balance:</b> <code>{bal}</code>',
    bot_order_id_line: '📄 <b>Order ID:</b> <code>#{id}</code>',
    bot_request_id_line: '🆔 <b>Request ID:</b> <code>#{id}</code>',
    bot_amount_line: '💵 <b>Amount:</b> <code>{amt}</code>',
    bot_topup_prompt:
      '➕ <b>Top up your wallet</b>\n\nChoose an amount below or type any amount in USD (e.g. <code>10</code> or <code>25.50</code>):',
    bot_topup_invalid_amount:
      '⚠️ Please enter an amount between <code>$1.00</code> and <code>$10,000.00</code> — for example <code>10</code> or <code>15.50</code>.',
    bot_paymethod_title: '➕ <b>Choose a payment method</b>',
    bot_topup_amount_line: '💰 <b>Top-up amount:</b> <code>{amt}</code>',
    bot_paymethod_hint: 'Pick a payment method to get your payment details:',
    bot_verifying: '⏳ <b>Checking your payment automatically…</b>',
    bot_pay_auto_verified: '✅ <b>Payment confirmed automatically</b>',
    bot_pay_not_verified: '⚠️ <b>Not confirmed yet — please try again</b>',
    bot_pay_review_title: '🟡 <b>Payment sent to support for review</b>',
    bot_pay_process_failed: 'We couldn’t process this payment.',
    bot_crypto_need_amount:
      '⚠️ Please send the <b>amount in USD</b> together with your <b>TxID / Binance Pay order ID</b>.\nExample: <code>10 TXID: 0xabc123...</code>',
    bot_crypto_amount_range: '⚠️ The deposit amount must be between <code>$1.00</code> and <code>$10,000.00</code>.',
    bot_too_many_deposits: '⚠️ You already have several open deposit requests. Please wait until they’re reviewed.',
    bot_deposit_submitted_title: '✅ <b>Deposit request submitted</b>',
    bot_deposit_submitted_note:
      '<i>Our team has been notified. Your wallet will be credited as soon as the payment is verified.</i>',
    bot_hesab_verified:
      '✅ <b>HesabPay deposit confirmed</b>\n\n<blockquote>💰 Credited: <b>${usd}</b>\n👛 New balance: <b>${bal}</b></blockquote>\n🧾 Transaction ID: <code>{tx}</code>',
    bot_hesab_error: '⚠️ <b>HesabPay verification failed</b>\n{err}',
    bot_hesab_error_default: 'The payment could not be verified.',
    bot_pay_order_cancelled: '❌ Payment order cancelled.',
    bot_gateway_not_configured: '⚠️ This service isn’t available yet. Please try again later.',
    bot_out_of_stock: '⚠️ This service is out of stock for the selected country right now.',

    // Currency
    bot_currency_title: '💱 <b>Display currency</b>\n\nCurrent: <b>{current}</b>\nRate: <code>$1.00 = {rate} AFG</code>',
    bot_cur_afn: 'Afghani (AFG)',
    bot_cur_usd: 'US Dollar (USD)',

    // Support & terms
    bot_paysupport:
      '🛟 <b>Gelim payment support</b>\n\n• <b>Telegram Stars (XTR)</b> payments are added to your wallet instantly.\n• If a virtual number doesn’t receive an SMS, cancel the order — the amount is refunded to your wallet automatically.\n• For a payment issue or a Stars refund, send the admin your user ID (<code>/id</code>) and the payment charge ID.',
    bot_terms:
      '📜 <b>Gelim terms of service</b>\n\n1. Virtual numbers are provided only for lawful, one-time SMS/OTP verification.\n2. In-app payments are processed with <b>Telegram Stars (XTR)</b> under Telegram’s Bot Payment Terms.\n3. If an activated number receives no SMS, cancelling it refunds the amount to your Gelim wallet.\n4. For payment help or refund requests, use /paysupport.',

    // Search & catalog
    bot_no_countries_found:
      '🔎 <b>No countries found for</b> <code>{q}</code>\n\nTry another name or pick one of the popular countries below.',
    bot_countries_matching: '🌍 <b>Countries matching</b> <code>{q}</code>\nTap a country to see live services and prices:',
    bot_no_services_found:
      '🔎 <b>No services found for</b> <code>{q}</code>\n\nTry another keyword (e.g. <code>telegram</code>, <code>whatsapp</code>, <code>openai</code>) or browse the services below.',
    bot_service_results:
      '🔎 <b>Results for</b> <code>{q}</code>\nFound <b>{n}</b> matching services. Tap one to see live prices by country:',
    bot_search_usage:
      '🔎 <b>Search services &amp; countries</b>\n\nSend <code>/search &lt;name&gt;</code> (e.g. <code>/search telegram</code> or <code>/search usa</code>) — or just type a service name.',
    bot_search_none: '🔎 Nothing matched <code>{q}</code>.',
    bot_search_results: '🔎 <b>Results for</b> <code>{q}</code>',
    bot_search_countries_hdr: '<b>Countries</b>',
    bot_search_services_hdr: '<b>Services</b> — tap one to see live prices and stock:',
    bot_services_matching: '🔎 <b>Services matching</b> <code>{q}</code> ({n})',
    bot_all_services_title: '📚 <b>All services ({n})</b>',
    bot_all_services_hint: 'Browse below or send <code>/search &lt;name&gt;</code> to filter.',
    bot_countries_matching_n: '🌍 <b>Countries matching</b> <code>{q}</code> ({n})',
    bot_countries_supported: '🌍 <b>Supported countries</b> — first 25 of {total}',
    bot_countries_hint:
      '<i>Send <code>/countries &lt;name&gt;</code> to filter, or use /buy to see live prices by country.</i>',
    bot_prices_usage:
      '💵 <b>Live prices &amp; stock</b>\n\nUsage: <code>/prices &lt;service_code&gt; [country_id]</code>\nExamples: <code>/prices tg</code> · <code>/prices wa 187</code>',
    bot_usage: '⚠️ <b>Usage:</b> <code>{usage}</code>',

    // Menus
    bot_vn_title:
      '<b>📱 Virtual Numbers</b>\nInstant SMS/OTP verification in 198 countries for 600+ apps.\n\nHow would you like to browse?',
    bot_all_orders_title: '<b>📦 My Orders</b>\nChoose a category:',
    bot_smm_search_prompt:
      '<b>🔎 Search social media services</b>\n\nType a service name, category or ID (e.g. <code>Telegram Members</code>, <code>Instagram</code> or <code>4905</code>):',
    bot_invalid_email: '⚠️ Please send a valid email address (e.g. <code>name@gmail.com</code>).',
    bot_invalid_link: '⚠️ Please send a valid link or username.',
    bot_points_amount: '{n} pts',

    // Buttons
    bot_btn_open_panel: '🚀 Open Gelim',
    bot_btn_home: '🏠 Main Menu',
    bot_btn_back: '‹ Back',
    bot_btn_back_country: '‹ Back to Country',
    bot_btn_buy_by_service: '⚡ Browse by Service',
    bot_btn_digital_orders: '💻 My Digital Accounts',

    // Toasts (answerCallbackQuery, max 200 chars)
    bot_toast_session_expired_svc: 'Session expired. Please choose the service again.',
    bot_toast_session_expired: 'Session expired. Please start again.',
    bot_toast_placing_order: 'Placing your order…',
    bot_toast_status: 'Status: {status}',
    bot_toast_error: 'Something went wrong',
    bot_toast_smm_unavailable: 'Social media services are temporarily unavailable',
    bot_toast_refill: '♻️ Refill #{id} requested',
    bot_toast_refill_failed: 'Refill failed',
    bot_toast_cancel_requested: 'Cancellation requested',
    bot_toast_cancel_failed: 'Cancellation failed',
    bot_toast_creating_order: 'Creating your payment order…',
    bot_toast_checking_price: 'Checking live price…',
    bot_toast_order_cancelled: 'Payment order cancelled',
    bot_toast_sending_invoice: 'Sending Telegram Stars invoice…',
  },

  fa: {
    bot_id_info: '🆔 <b>شناسه تلگرام شما:</b> <code>{id}</code>\n💬 <b>شناسه گفتگو:</b> <code>{chat}</code>',
    bot_pending: 'در انتظار',

    bot_stars_paid_title: '✅ <b>پرداخت با استارز تلگرام انجام شد</b>',
    bot_stars_paid_line: '⭐ <b>پرداختی:</b> <code>{stars} استارز</code>',
    bot_credited_line: '💳 <b>واریز به کیف پول:</b> <code>+{amt}</code>',
    bot_balance_line: '💰 <b>موجودی کیف پول:</b> <code>{bal}</code>',
    bot_order_id_line: '📄 <b>شناسه سفارش:</b> <code>#{id}</code>',
    bot_request_id_line: '🆔 <b>شناسه درخواست:</b> <code>#{id}</code>',
    bot_amount_line: '💵 <b>مبلغ:</b> <code>{amt}</code>',
    bot_topup_prompt:
      '➕ <b>شارژ کیف پول</b>\n\nیکی از مبالغ زیر را انتخاب کنید یا مبلغ دلخواه را به دلار بنویسید (مثلاً <code>10</code> یا <code>25.50</code>):',
    bot_topup_invalid_amount:
      '⚠️ لطفاً مبلغی بین <code>۱ دلار</code> تا <code>۱۰٬۰۰۰ دلار</code> وارد کنید؛ مثلاً <code>10</code> یا <code>15.50</code>.',
    bot_paymethod_title: '➕ <b>انتخاب روش پرداخت</b>',
    bot_topup_amount_line: '💰 <b>مبلغ شارژ:</b> <code>{amt}</code>',
    bot_paymethod_hint: 'روش پرداخت را انتخاب کنید تا اطلاعات پرداخت برایتان ارسال شود:',
    bot_verifying: '⏳ <b>در حال بررسی خودکار پرداخت شما…</b>',
    bot_pay_auto_verified: '✅ <b>پرداخت به‌صورت خودکار تأیید شد</b>',
    bot_pay_not_verified: '⚠️ <b>هنوز تأیید نشده — لطفاً دوباره تلاش کنید</b>',
    bot_pay_review_title: '🟡 <b>پرداخت برای بررسی به پشتیبانی ارسال شد</b>',
    bot_pay_process_failed: 'پردازش این پرداخت ممکن نشد.',
    bot_crypto_need_amount:
      '⚠️ لطفاً <b>مبلغ به دلار</b> را همراه با <b>شناسه تراکنش (هش) یا شماره سفارش بایننس‌پی</b> بفرستید.\nمثال: <code>10 TXID: 0xabc123...</code>',
    bot_crypto_amount_range: '⚠️ مبلغ واریز باید بین <code>۱ دلار</code> تا <code>۱۰٬۰۰۰ دلار</code> باشد.',
    bot_too_many_deposits: '⚠️ چند درخواست واریز باز دارید. لطفاً تا بررسی آن‌ها صبر کنید.',
    bot_deposit_submitted_title: '✅ <b>درخواست واریز ثبت شد</b>',
    bot_deposit_submitted_note:
      '<i>به تیم پشتیبانی اطلاع داده شد. پس از تأیید پرداخت، کیف پول شما شارژ می‌شود.</i>',
    bot_hesab_verified:
      '✅ <b>واریز حساب‌پی تأیید شد</b>\n\n<blockquote>💰 مبلغ واریزی: <b>${usd}</b>\n👛 موجودی جدید: <b>${bal}</b></blockquote>\n🧾 شناسه تراکنش: <code>{tx}</code>',
    bot_hesab_error: '⚠️ <b>تأیید واریز حساب‌پی انجام نشد</b>\n{err}',
    bot_hesab_error_default: 'پرداخت تأیید نشد.',
    bot_pay_order_cancelled: '❌ سفارش پرداخت لغو شد.',
    bot_gateway_not_configured: '⚠️ این سرویس هنوز فعال نشده است. لطفاً بعداً دوباره تلاش کنید.',
    bot_out_of_stock: '⚠️ این سرویس در حال حاضر برای کشور انتخاب‌شده موجود نیست.',

    bot_currency_title: '💱 <b>ارز نمایش قیمت‌ها</b>\n\nارز فعلی: <b>{current}</b>\nنرخ: <code>۱ دلار = {rate} افغانی</code>',
    bot_cur_afn: 'افغانی',
    bot_cur_usd: 'دلار آمریکا',

    bot_paysupport:
      '🛟 <b>پشتیبانی پرداخت گلیم</b>\n\n• پرداخت با <b>استارز تلگرام</b> بلافاصله به کیف پول شما اضافه می‌شود.\n• اگر شماره مجازی پیامکی دریافت نکرد، سفارش را لغو کنید؛ مبلغ به‌طور خودکار به کیف پول شما برمی‌گردد.\n• برای پیگیری مشکل پرداخت یا بازگشت استارز، شناسه کاربری خود (<code>/id</code>) و شناسه تراکنش را برای مدیر بفرستید.',
    bot_terms:
      '📜 <b>قوانین و شرایط استفاده از گلیم</b>\n\n۱. شماره‌های مجازی فقط برای دریافت کد تأیید یک‌بارمصرف پیامکی و استفادهٔ قانونی ارائه می‌شوند.\n۲. پرداخت‌های درون‌برنامه‌ای با <b>استارز تلگرام</b> و مطابق قوانین پرداخت ربات‌های تلگرام انجام می‌شود.\n۳. اگر شمارهٔ فعال‌شده پیامکی دریافت نکند، با لغو سفارش مبلغ به کیف پول گلیم شما برمی‌گردد.\n۴. برای راهنمایی دربارهٔ پرداخت یا درخواست بازگشت وجه از /paysupport استفاده کنید.',

    bot_no_countries_found:
      '🔎 <b>کشوری برای</b> <code>{q}</code> <b>پیدا نشد</b>\n\nنام دیگری را امتحان کنید یا از کشورهای محبوب زیر انتخاب کنید.',
    bot_countries_matching: '🌍 <b>کشورهای مطابق با</b> <code>{q}</code>\nبرای دیدن سرویس‌ها و قیمت‌های لحظه‌ای، یک کشور را انتخاب کنید:',
    bot_no_services_found:
      '🔎 <b>سرویسی برای</b> <code>{q}</code> <b>پیدا نشد</b>\n\nکلمهٔ دیگری را امتحان کنید (مثلاً <code>telegram</code>، <code>whatsapp</code> یا <code>openai</code>) یا از فهرست زیر انتخاب کنید.',
    bot_service_results:
      '🔎 <b>نتایج جستجو برای</b> <code>{q}</code>\n<b>{n}</b> سرویس پیدا شد. برای دیدن قیمت لحظه‌ای کشورها روی یکی بزنید:',
    bot_search_usage:
      '🔎 <b>جستجوی سرویس و کشور</b>\n\n<code>/search &lt;نام&gt;</code> را بفرستید (مثلاً <code>/search telegram</code> یا <code>/search usa</code>) یا فقط نام سرویس را بنویسید.',
    bot_search_none: '🔎 نتیجه‌ای برای <code>{q}</code> پیدا نشد.',
    bot_search_results: '🔎 <b>نتایج جستجو برای</b> <code>{q}</code>',
    bot_search_countries_hdr: '<b>کشورها</b>',
    bot_search_services_hdr: '<b>سرویس‌ها</b> — برای دیدن قیمت و موجودی لحظه‌ای روی یکی بزنید:',
    bot_services_matching: '🔎 <b>سرویس‌های مطابق با</b> <code>{q}</code> ({n})',
    bot_all_services_title: '📚 <b>همهٔ سرویس‌ها ({n})</b>',
    bot_all_services_hint: 'از فهرست زیر انتخاب کنید یا برای فیلتر <code>/search &lt;نام&gt;</code> را بفرستید.',
    bot_countries_matching_n: '🌍 <b>کشورهای مطابق با</b> <code>{q}</code> ({n})',
    bot_countries_supported: '🌍 <b>کشورهای پشتیبانی‌شده</b> — ۲۵ کشور اول از {total}',
    bot_countries_hint:
      '<i>برای فیلتر <code>/countries &lt;نام&gt;</code> را بفرستید یا با /buy قیمت لحظه‌ای هر کشور را ببینید.</i>',
    bot_prices_usage:
      '💵 <b>قیمت و موجودی لحظه‌ای</b>\n\nروش استفاده: <code>/prices &lt;کد_سرویس&gt; [شناسه_کشور]</code>\nمثال: <code>/prices tg</code> · <code>/prices wa 187</code>',
    bot_usage: '⚠️ <b>روش استفاده:</b> <code>{usage}</code>',

    bot_vn_title:
      '<b>📱 شماره‌های مجازی</b>\nدریافت فوری کد تأیید پیامکی در ۱۹۸ کشور برای بیش از ۶۰۰ برنامه.\n\nچطور می‌خواهید انتخاب کنید؟',
    bot_all_orders_title: '<b>📦 سفارش‌های من</b>\nیک بخش را انتخاب کنید:',
    bot_smm_search_prompt:
      '<b>🔎 جستجوی سرویس‌های شبکه‌های اجتماعی</b>\n\nنام سرویس، دسته‌بندی یا شمارهٔ سرویس را بنویسید (مثلاً <code>تلگرام</code>، <code>اینستاگرام</code> یا <code>4905</code>):',
    bot_invalid_email: '⚠️ لطفاً یک آدرس ایمیل معتبر بفرستید (مثلاً <code>name@gmail.com</code>).',
    bot_invalid_link: '⚠️ لطفاً یک لینک یا نام کاربری معتبر بفرستید.',
    bot_points_amount: '{n} امتیاز',

    bot_btn_open_panel: '🚀 باز کردن گلیم',
    bot_btn_home: '🏠 منوی اصلی',
    bot_btn_back: '‹ بازگشت',
    bot_btn_back_country: '‹ بازگشت به کشور',
    bot_btn_buy_by_service: '⚡ انتخاب بر اساس سرویس',
    bot_btn_digital_orders: '💻 حساب‌های دیجیتال من',

    bot_toast_session_expired_svc: 'زمان جلسه تمام شد. لطفاً دوباره سرویس را انتخاب کنید.',
    bot_toast_session_expired: 'زمان جلسه تمام شد. لطفاً از اول شروع کنید.',
    bot_toast_placing_order: 'در حال ثبت سفارش…',
    bot_toast_status: 'وضعیت: {status}',
    bot_toast_error: 'مشکلی پیش آمد',
    bot_toast_smm_unavailable: 'سرویس‌های شبکه‌های اجتماعی موقتاً در دسترس نیستند',
    bot_toast_refill: '♻️ درخواست جبران ریزش #{id} ثبت شد',
    bot_toast_refill_failed: 'جبران ریزش انجام نشد',
    bot_toast_cancel_requested: 'درخواست لغو ثبت شد',
    bot_toast_cancel_failed: 'لغو انجام نشد',
    bot_toast_creating_order: 'در حال ساخت سفارش پرداخت…',
    bot_toast_checking_price: 'در حال بررسی قیمت لحظه‌ای…',
    bot_toast_order_cancelled: 'سفارش پرداخت لغو شد',
    bot_toast_sending_invoice: 'در حال ارسال صورت‌حساب استارز…',
  },
};
