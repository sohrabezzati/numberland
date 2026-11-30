/**
 * Bot copy for the "bot" domain, merged into MESSAGES by lib/i18n.js.
 * Every key must exist in all five languages with identical {placeholders}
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
      '🛟 <b>YekTap payment support</b>\n\n• <b>Telegram Stars (XTR)</b> payments are added to your wallet instantly.\n• If a virtual number doesn’t receive an SMS, cancel the order — the amount is refunded to your wallet automatically.\n• For a payment issue or a Stars refund, send the admin your user ID (<code>/id</code>) and the payment charge ID.',
    bot_paysupport_admin: '👤 <b>Support ID:</b> <code>{id}</code>',
    bot_terms:
      '📜 <b>YekTap terms of service</b>\n\n1. Virtual numbers are provided only for lawful, one-time SMS/OTP verification.\n2. In-app payments are processed with <b>Telegram Stars (XTR)</b> under Telegram’s Bot Payment Terms.\n3. If an activated number receives no SMS, cancelling it refunds the amount to your YekTap wallet.\n4. For payment help or refund requests, use /paysupport.',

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
    bot_btn_open_panel: '🚀 Open YekTap',
    bot_btn_home: '🏠 Main Menu',
    bot_btn_back: '‹ Back',
    bot_btn_back_country: '‹ Back to Country',
    bot_btn_buy_by_service: '⚡ Browse by Service',
    bot_btn_digital_orders: '💻 My Digital Accounts',

    // Toasts (answerCallbackQuery, max 200 chars)
    bot_toast_restricted: '⛔ Access restricted',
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
      '🛟 <b>پشتیبانی پرداخت یک‌تپ</b>\n\n• پرداخت با <b>استارز تلگرام</b> بلافاصله به کیف پول شما اضافه می‌شود.\n• اگر شماره مجازی پیامکی دریافت نکرد، سفارش را لغو کنید؛ مبلغ به‌طور خودکار به کیف پول شما برمی‌گردد.\n• برای پیگیری مشکل پرداخت یا بازگشت استارز، شناسه کاربری خود (<code>/id</code>) و شناسه تراکنش را برای مدیر بفرستید.',
    bot_paysupport_admin: '👤 <b>شناسه پشتیبانی:</b> <code>{id}</code>',
    bot_terms:
      '📜 <b>قوانین و شرایط استفاده از یک‌تپ</b>\n\n۱. شماره‌های مجازی فقط برای دریافت کد تأیید یک‌بارمصرف پیامکی و استفادهٔ قانونی ارائه می‌شوند.\n۲. پرداخت‌های درون‌برنامه‌ای با <b>استارز تلگرام</b> و مطابق قوانین پرداخت ربات‌های تلگرام انجام می‌شود.\n۳. اگر شمارهٔ فعال‌شده پیامکی دریافت نکند، با لغو سفارش مبلغ به کیف پول یک‌تپ شما برمی‌گردد.\n۴. برای راهنمایی دربارهٔ پرداخت یا درخواست بازگشت وجه از /paysupport استفاده کنید.',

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

    bot_btn_open_panel: '🚀 باز کردن یک‌تپ',
    bot_btn_home: '🏠 منوی اصلی',
    bot_btn_back: '‹ بازگشت',
    bot_btn_back_country: '‹ بازگشت به کشور',
    bot_btn_buy_by_service: '⚡ انتخاب بر اساس سرویس',
    bot_btn_digital_orders: '💻 حساب‌های دیجیتال من',

    bot_toast_restricted: '⛔ دسترسی شما محدود است',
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

  ar: {
    bot_id_info: '🆔 <b>معرّف تيليجرام الخاص بك:</b> <code>{id}</code>\n💬 <b>معرّف المحادثة:</b> <code>{chat}</code>',
    bot_pending: 'قيد الانتظار',

    bot_stars_paid_title: '✅ <b>تم استلام الدفع بنجوم تيليجرام</b>',
    bot_stars_paid_line: '⭐ <b>المدفوع:</b> <code>{stars} نجمة</code>',
    bot_credited_line: '💳 <b>المُضاف إلى المحفظة:</b> <code>+{amt}</code>',
    bot_balance_line: '💰 <b>رصيد المحفظة:</b> <code>{bal}</code>',
    bot_order_id_line: '📄 <b>رقم الطلب:</b> <code>#{id}</code>',
    bot_request_id_line: '🆔 <b>رقم الطلب:</b> <code>#{id}</code>',
    bot_amount_line: '💵 <b>المبلغ:</b> <code>{amt}</code>',
    bot_topup_prompt:
      '➕ <b>شحن المحفظة</b>\n\nاختر مبلغًا من الأسفل أو اكتب أي مبلغ بالدولار (مثل <code>10</code> أو <code>25.50</code>):',
    bot_topup_invalid_amount:
      '⚠️ يُرجى إدخال مبلغ بين <code>١ دولار</code> و<code>١٠٬٠٠٠ دولار</code>، مثل <code>10</code> أو <code>15.50</code>.',
    bot_paymethod_title: '➕ <b>اختر طريقة الدفع</b>',
    bot_topup_amount_line: '💰 <b>مبلغ الشحن:</b> <code>{amt}</code>',
    bot_paymethod_hint: 'اختر طريقة الدفع لتصلك تفاصيل الدفع:',
    bot_verifying: '⏳ <b>جارٍ التحقق من دفعتك تلقائيًا…</b>',
    bot_pay_auto_verified: '✅ <b>تم تأكيد الدفع تلقائيًا</b>',
    bot_pay_not_verified: '⚠️ <b>لم يتم التأكيد بعد — يُرجى المحاولة مرة أخرى</b>',
    bot_pay_review_title: '🟡 <b>أُرسلت الدفعة إلى الدعم للمراجعة</b>',
    bot_pay_process_failed: 'تعذّرت معالجة هذه الدفعة.',
    bot_crypto_need_amount:
      '⚠️ يُرجى إرسال <b>المبلغ بالدولار</b> مع <b>معرّف المعاملة (الهاش) أو رقم طلب باينانس باي</b>.\nمثال: <code>10 TXID: 0xabc123...</code>',
    bot_crypto_amount_range: '⚠️ يجب أن يكون مبلغ الإيداع بين <code>١ دولار</code> و<code>١٠٬٠٠٠ دولار</code>.',
    bot_too_many_deposits: '⚠️ لديك عدة طلبات إيداع مفتوحة. يُرجى الانتظار حتى تتم مراجعتها.',
    bot_deposit_submitted_title: '✅ <b>تم تقديم طلب الإيداع</b>',
    bot_deposit_submitted_note: '<i>تم إشعار فريقنا. ستُشحن محفظتك فور التحقق من الدفعة.</i>',
    bot_hesab_verified:
      '✅ <b>تم تأكيد الإيداع عبر حساب باي</b>\n\n<blockquote>💰 المبلغ المُضاف: <b>${usd}</b>\n👛 الرصيد الجديد: <b>${bal}</b></blockquote>\n🧾 معرّف المعاملة: <code>{tx}</code>',
    bot_hesab_error: '⚠️ <b>تعذّر التحقق من الإيداع عبر حساب باي</b>\n{err}',
    bot_hesab_error_default: 'تعذّر التحقق من الدفعة.',
    bot_pay_order_cancelled: '❌ تم إلغاء طلب الدفع.',
    bot_gateway_not_configured: '⚠️ هذه الخدمة غير متاحة بعد. يُرجى المحاولة لاحقًا.',
    bot_out_of_stock: '⚠️ هذه الخدمة غير متوفرة حاليًا للدولة المختارة.',

    bot_currency_title: '💱 <b>عملة العرض</b>\n\nالحالية: <b>{current}</b>\nسعر الصرف: <code>١ دولار = {rate} أفغاني</code>',
    bot_cur_afn: 'أفغاني',
    bot_cur_usd: 'دولار أمريكي',

    bot_paysupport:
      '🛟 <b>دعم المدفوعات في YekTap</b>\n\n• تُضاف مدفوعات <b>نجوم تيليجرام</b> إلى محفظتك فورًا.\n• إذا لم يستقبل الرقم الافتراضي رسالة نصية، ألغِ الطلب وسيُعاد المبلغ إلى محفظتك تلقائيًا.\n• لأي مشكلة في الدفع أو لاسترداد النجوم، أرسل إلى المسؤول معرّفك (<code>/id</code>) ومعرّف عملية الدفع.',
    bot_paysupport_admin: '👤 <b>معرّف الدعم:</b> <code>{id}</code>',
    bot_terms:
      '📜 <b>شروط استخدام YekTap</b>\n\n١. تُقدَّم الأرقام الافتراضية فقط للتحقق القانوني لمرة واحدة برمز يصل في رسالة نصية.\n٢. تتم المدفوعات داخل التطبيق عبر <b>نجوم تيليجرام</b> وفق شروط مدفوعات بوتات تيليجرام.\n٣. إذا لم يستقبل الرقم المفعَّل أي رسالة، فإن إلغاءه يعيد المبلغ إلى محفظتك في YekTap.\n٤. للمساعدة في الدفع أو طلبات الاسترداد استخدم /paysupport.',

    bot_no_countries_found:
      '🔎 <b>لم يتم العثور على دول تطابق</b> <code>{q}</code>\n\nجرّب اسمًا آخر أو اختر من الدول الشائعة أدناه.',
    bot_countries_matching: '🌍 <b>الدول المطابقة لـ</b> <code>{q}</code>\nاختر دولة لعرض الخدمات والأسعار المباشرة:',
    bot_no_services_found:
      '🔎 <b>لم يتم العثور على خدمات تطابق</b> <code>{q}</code>\n\nجرّب كلمة أخرى (مثل <code>telegram</code> أو <code>whatsapp</code> أو <code>openai</code>) أو تصفّح الخدمات أدناه.',
    bot_service_results:
      '🔎 <b>نتائج البحث عن</b> <code>{q}</code>\nعُثر على <b>{n}</b> خدمة مطابقة. اضغط على إحداها لعرض الأسعار المباشرة حسب الدولة:',
    bot_search_usage:
      '🔎 <b>البحث عن الخدمات والدول</b>\n\nأرسل <code>/search &lt;الاسم&gt;</code> (مثل <code>/search telegram</code> أو <code>/search usa</code>) أو اكتب اسم الخدمة مباشرةً.',
    bot_search_none: '🔎 لا توجد نتائج مطابقة لـ <code>{q}</code>.',
    bot_search_results: '🔎 <b>نتائج البحث عن</b> <code>{q}</code>',
    bot_search_countries_hdr: '<b>الدول</b>',
    bot_search_services_hdr: '<b>الخدمات</b> — اضغط على خدمة لعرض الأسعار والتوفر مباشرةً:',
    bot_services_matching: '🔎 <b>الخدمات المطابقة لـ</b> <code>{q}</code> ({n})',
    bot_all_services_title: '📚 <b>جميع الخدمات ({n})</b>',
    bot_all_services_hint: 'تصفّح القائمة أدناه أو أرسل <code>/search &lt;الاسم&gt;</code> للتصفية.',
    bot_countries_matching_n: '🌍 <b>الدول المطابقة لـ</b> <code>{q}</code> ({n})',
    bot_countries_supported: '🌍 <b>الدول المدعومة</b> — أول ٢٥ من {total}',
    bot_countries_hint:
      '<i>أرسل <code>/countries &lt;الاسم&gt;</code> للتصفية، أو استخدم /buy لعرض الأسعار المباشرة حسب الدولة.</i>',
    bot_prices_usage:
      '💵 <b>الأسعار والتوفر المباشر</b>\n\nالاستخدام: <code>/prices &lt;رمز_الخدمة&gt; [معرّف_الدولة]</code>\nأمثلة: <code>/prices tg</code> · <code>/prices wa 187</code>',
    bot_usage: '⚠️ <b>الاستخدام:</b> <code>{usage}</code>',

    bot_vn_title:
      '<b>📱 الأرقام الافتراضية</b>\nرمز تحقق فوري برسالة نصية في ١٩٨ دولة لأكثر من ٦٠٠ تطبيق.\n\nكيف تودّ التصفح؟',
    bot_all_orders_title: '<b>📦 طلباتي</b>\nاختر القسم:',
    bot_smm_search_prompt:
      '<b>🔎 البحث في خدمات التواصل الاجتماعي</b>\n\nاكتب اسم الخدمة أو الفئة أو رقمها (مثل <code>Telegram Members</code> أو <code>Instagram</code> أو <code>4905</code>):',
    bot_invalid_email: '⚠️ يُرجى إرسال بريد إلكتروني صالح (مثل <code>name@gmail.com</code>).',
    bot_invalid_link: '⚠️ يُرجى إرسال رابط أو اسم مستخدم صالح.',
    bot_points_amount: '{n} نقطة',

    bot_btn_open_panel: '🚀 فتح YekTap',
    bot_btn_home: '🏠 القائمة الرئيسية',
    bot_btn_back: '‹ رجوع',
    bot_btn_back_country: '‹ العودة إلى الدولة',
    bot_btn_buy_by_service: '⚡ التصفح حسب الخدمة',
    bot_btn_digital_orders: '💻 حساباتي الرقمية',

    bot_toast_restricted: '⛔ الوصول مقيّد',
    bot_toast_session_expired_svc: 'انتهت الجلسة. يُرجى اختيار الخدمة من جديد.',
    bot_toast_session_expired: 'انتهت الجلسة. يُرجى البدء من جديد.',
    bot_toast_placing_order: 'جارٍ تسجيل طلبك…',
    bot_toast_status: 'الحالة: {status}',
    bot_toast_error: 'حدث خطأ ما',
    bot_toast_smm_unavailable: 'خدمات التواصل الاجتماعي غير متاحة مؤقتًا',
    bot_toast_refill: '♻️ تم طلب إعادة التعبئة #{id}',
    bot_toast_refill_failed: 'فشلت إعادة التعبئة',
    bot_toast_cancel_requested: 'تم طلب الإلغاء',
    bot_toast_cancel_failed: 'فشل الإلغاء',
    bot_toast_creating_order: 'جارٍ إنشاء طلب الدفع…',
    bot_toast_checking_price: 'جارٍ التحقق من السعر المباشر…',
    bot_toast_order_cancelled: 'تم إلغاء طلب الدفع',
    bot_toast_sending_invoice: 'جارٍ إرسال فاتورة نجوم تيليجرام…',
  },

  ru: {
    bot_id_info: '🆔 <b>Ваш идентификатор в Telegram:</b> <code>{id}</code>\n💬 <b>Идентификатор чата:</b> <code>{chat}</code>',
    bot_pending: 'в обработке',

    bot_stars_paid_title: '✅ <b>Оплата Telegram Stars получена</b>',
    bot_stars_paid_line: '⭐ <b>Оплачено:</b> <code>{stars} звёзд</code>',
    bot_credited_line: '💳 <b>Зачислено:</b> <code>+{amt}</code>',
    bot_balance_line: '💰 <b>Баланс кошелька:</b> <code>{bal}</code>',
    bot_order_id_line: '📄 <b>Номер заказа:</b> <code>#{id}</code>',
    bot_request_id_line: '🆔 <b>Номер заявки:</b> <code>#{id}</code>',
    bot_amount_line: '💵 <b>Сумма:</b> <code>{amt}</code>',
    bot_topup_prompt:
      '➕ <b>Пополнение кошелька</b>\n\nВыберите сумму ниже или введите любую сумму в USD (например, <code>10</code> или <code>25.50</code>):',
    bot_topup_invalid_amount:
      '⚠️ Введите сумму от <code>$1.00</code> до <code>$10,000.00</code> — например, <code>10</code> или <code>15.50</code>.',
    bot_paymethod_title: '➕ <b>Выберите способ оплаты</b>',
    bot_topup_amount_line: '💰 <b>Сумма пополнения:</b> <code>{amt}</code>',
    bot_paymethod_hint: 'Выберите способ оплаты, чтобы получить реквизиты:',
    bot_verifying: '⏳ <b>Автоматически проверяем ваш платёж…</b>',
    bot_pay_auto_verified: '✅ <b>Платёж подтверждён автоматически</b>',
    bot_pay_not_verified: '⚠️ <b>Пока не подтверждено — попробуйте ещё раз</b>',
    bot_pay_review_title: '🟡 <b>Платёж передан в поддержку на проверку</b>',
    bot_pay_process_failed: 'Не удалось обработать этот платёж.',
    bot_crypto_need_amount:
      '⚠️ Отправьте <b>сумму в долларах</b> вместе с <b>TxID / номером заказа Binance Pay</b>.\nПример: <code>10 TXID: 0xabc123...</code>',
    bot_crypto_amount_range: '⚠️ Сумма пополнения должна быть от <code>$1.00</code> до <code>$10,000.00</code>.',
    bot_too_many_deposits: '⚠️ У вас уже есть несколько открытых заявок на пополнение. Дождитесь их проверки.',
    bot_deposit_submitted_title: '✅ <b>Заявка на пополнение отправлена</b>',
    bot_deposit_submitted_note: '<i>Мы получили уведомление. Средства поступят на кошелёк сразу после проверки платежа.</i>',
    bot_hesab_verified:
      '✅ <b>Пополнение через HesabPay подтверждено</b>\n\n<blockquote>💰 Зачислено: <b>${usd}</b>\n👛 Новый баланс: <b>${bal}</b></blockquote>\n🧾 Номер транзакции: <code>{tx}</code>',
    bot_hesab_error: '⚠️ <b>Не удалось подтвердить платёж HesabPay</b>\n{err}',
    bot_hesab_error_default: 'Платёж не удалось подтвердить.',
    bot_pay_order_cancelled: '❌ Заказ на оплату отменён.',
    bot_gateway_not_configured: '⚠️ Сервис пока недоступен. Попробуйте позже.',
    bot_out_of_stock: '⚠️ Сейчас этот сервис недоступен для выбранной страны.',

    bot_currency_title: '💱 <b>Валюта отображения</b>\n\nТекущая: <b>{current}</b>\nКурс: <code>$1.00 = {rate} AFG</code>',
    bot_cur_afn: 'Афгани (AFG)',
    bot_cur_usd: 'Доллар США (USD)',

    bot_paysupport:
      '🛟 <b>Поддержка по оплате YekTap</b>\n\n• Платежи в <b>Telegram Stars (XTR)</b> зачисляются на кошелёк мгновенно.\n• Если на виртуальный номер не пришло СМС, отмените заказ — сумма автоматически вернётся на кошелёк.\n• По вопросам оплаты или возврата Stars отправьте администратору свой идентификатор (<code>/id</code>) и номер платежа.',
    bot_paysupport_admin: '👤 <b>Контакт поддержки:</b> <code>{id}</code>',
    bot_terms:
      '📜 <b>Условия использования YekTap</b>\n\n1. Виртуальные номера предоставляются только для законной одноразовой верификации по СМС.\n2. Платежи внутри бота проводятся в <b>Telegram Stars (XTR)</b> в соответствии с условиями платежей ботов Telegram.\n3. Если на активированный номер не пришло СМС, при отмене сумма возвращается на ваш кошелёк YekTap.\n4. По вопросам оплаты и возвратов используйте /paysupport.',

    bot_no_countries_found:
      '🔎 <b>Страны по запросу</b> <code>{q}</code> <b>не найдены</b>\n\nПопробуйте другое название или выберите популярную страну ниже.',
    bot_countries_matching: '🌍 <b>Страны по запросу</b> <code>{q}</code>\nВыберите страну, чтобы увидеть сервисы и актуальные цены:',
    bot_no_services_found:
      '🔎 <b>Сервисы по запросу</b> <code>{q}</code> <b>не найдены</b>\n\nПопробуйте другое слово (например, <code>telegram</code>, <code>whatsapp</code>, <code>openai</code>) или выберите из списка ниже.',
    bot_service_results:
      '🔎 <b>Результаты по запросу</b> <code>{q}</code>\nНайдено сервисов: <b>{n}</b>. Нажмите на сервис, чтобы увидеть цены по странам:',
    bot_search_usage:
      '🔎 <b>Поиск сервисов и стран</b>\n\nОтправьте <code>/search &lt;название&gt;</code> (например, <code>/search telegram</code> или <code>/search usa</code>) или просто напишите название сервиса.',
    bot_search_none: '🔎 По запросу <code>{q}</code> ничего не найдено.',
    bot_search_results: '🔎 <b>Результаты по запросу</b> <code>{q}</code>',
    bot_search_countries_hdr: '<b>Страны</b>',
    bot_search_services_hdr: '<b>Сервисы</b> — нажмите, чтобы увидеть актуальные цены и наличие:',
    bot_services_matching: '🔎 <b>Сервисы по запросу</b> <code>{q}</code> ({n})',
    bot_all_services_title: '📚 <b>Все сервисы ({n})</b>',
    bot_all_services_hint: 'Выберите из списка ниже или отправьте <code>/search &lt;название&gt;</code> для фильтра.',
    bot_countries_matching_n: '🌍 <b>Страны по запросу</b> <code>{q}</code> ({n})',
    bot_countries_supported: '🌍 <b>Доступные страны</b> — первые 25 из {total}',
    bot_countries_hint:
      '<i>Отправьте <code>/countries &lt;название&gt;</code> для фильтра или используйте /buy, чтобы увидеть цены по странам.</i>',
    bot_prices_usage:
      '💵 <b>Актуальные цены и наличие</b>\n\nИспользование: <code>/prices &lt;код_сервиса&gt; [id_страны]</code>\nПримеры: <code>/prices tg</code> · <code>/prices wa 187</code>',
    bot_usage: '⚠️ <b>Использование:</b> <code>{usage}</code>',

    bot_vn_title:
      '<b>📱 Виртуальные номера</b>\nМгновенная верификация по СМС в 198 странах для 600+ приложений.\n\nКак будем выбирать?',
    bot_all_orders_title: '<b>📦 Мои заказы</b>\nВыберите раздел:',
    bot_smm_search_prompt:
      '<b>🔎 Поиск услуг для соцсетей</b>\n\nВведите название услуги, категорию или номер (например, <code>Telegram Members</code>, <code>Instagram</code> или <code>4905</code>):',
    bot_invalid_email: '⚠️ Отправьте корректный адрес эл. почты (например, <code>name@gmail.com</code>).',
    bot_invalid_link: '⚠️ Отправьте корректную ссылку или имя пользователя.',
    bot_points_amount: '{n} балл.',

    bot_btn_open_panel: '🚀 Открыть YekTap',
    bot_btn_home: '🏠 Главное меню',
    bot_btn_back: '‹ Назад',
    bot_btn_back_country: '‹ Назад к стране',
    bot_btn_buy_by_service: '⚡ По сервису',
    bot_btn_digital_orders: '💻 Мои цифровые аккаунты',

    bot_toast_restricted: '⛔ Доступ ограничен',
    bot_toast_session_expired_svc: 'Сессия истекла. Выберите сервис заново.',
    bot_toast_session_expired: 'Сессия истекла. Начните заново.',
    bot_toast_placing_order: 'Оформляем заказ…',
    bot_toast_status: 'Статус: {status}',
    bot_toast_error: 'Что-то пошло не так',
    bot_toast_smm_unavailable: 'Услуги для соцсетей временно недоступны',
    bot_toast_refill: '♻️ Запрошено восполнение #{id}',
    bot_toast_refill_failed: 'Не удалось запросить восполнение',
    bot_toast_cancel_requested: 'Запрос на отмену отправлен',
    bot_toast_cancel_failed: 'Не удалось отменить',
    bot_toast_creating_order: 'Создаём заказ на оплату…',
    bot_toast_checking_price: 'Проверяем актуальную цену…',
    bot_toast_order_cancelled: 'Заказ на оплату отменён',
    bot_toast_sending_invoice: 'Отправляем счёт в Telegram Stars…',
  },

  tr: {
    bot_id_info: '🆔 <b>Telegram kimliğiniz:</b> <code>{id}</code>\n💬 <b>Sohbet kimliği:</b> <code>{chat}</code>',
    bot_pending: 'beklemede',

    bot_stars_paid_title: '✅ <b>Telegram Stars ödemesi alındı</b>',
    bot_stars_paid_line: '⭐ <b>Ödenen:</b> <code>{stars} Yıldız</code>',
    bot_credited_line: '💳 <b>Yüklenen:</b> <code>+{amt}</code>',
    bot_balance_line: '💰 <b>Cüzdan bakiyesi:</b> <code>{bal}</code>',
    bot_order_id_line: '📄 <b>Sipariş no:</b> <code>#{id}</code>',
    bot_request_id_line: '🆔 <b>Talep no:</b> <code>#{id}</code>',
    bot_amount_line: '💵 <b>Tutar:</b> <code>{amt}</code>',
    bot_topup_prompt:
      '➕ <b>Cüzdana bakiye yükle</b>\n\nAşağıdan bir tutar seçin veya USD cinsinden istediğiniz tutarı yazın (ör. <code>10</code> veya <code>25.50</code>):',
    bot_topup_invalid_amount:
      '⚠️ Lütfen <code>$1.00</code> ile <code>$10,000.00</code> arasında bir tutar girin — ör. <code>10</code> veya <code>15.50</code>.',
    bot_paymethod_title: '➕ <b>Ödeme yöntemi seçin</b>',
    bot_topup_amount_line: '💰 <b>Yükleme tutarı:</b> <code>{amt}</code>',
    bot_paymethod_hint: 'Ödeme bilgilerini almak için bir ödeme yöntemi seçin:',
    bot_verifying: '⏳ <b>Ödemeniz otomatik olarak kontrol ediliyor…</b>',
    bot_pay_auto_verified: '✅ <b>Ödeme otomatik olarak onaylandı</b>',
    bot_pay_not_verified: '⚠️ <b>Henüz onaylanmadı — lütfen tekrar deneyin</b>',
    bot_pay_review_title: '🟡 <b>Ödeme inceleme için desteğe gönderildi</b>',
    bot_pay_process_failed: 'Bu ödeme işlenemedi.',
    bot_crypto_need_amount:
      '⚠️ Lütfen <b>USD tutarını</b> ve <b>TxID / Binance Pay sipariş numaranızı</b> birlikte gönderin.\nÖrnek: <code>10 TXID: 0xabc123...</code>',
    bot_crypto_amount_range: '⚠️ Yükleme tutarı <code>$1.00</code> ile <code>$10,000.00</code> arasında olmalıdır.',
    bot_too_many_deposits: '⚠️ Zaten birkaç açık yükleme talebiniz var. Lütfen incelenmelerini bekleyin.',
    bot_deposit_submitted_title: '✅ <b>Yükleme talebi gönderildi</b>',
    bot_deposit_submitted_note: '<i>Ekibimize bildirildi. Ödeme doğrulanır doğrulanmaz cüzdanınıza yüklenecek.</i>',
    bot_hesab_verified:
      '✅ <b>HesabPay yüklemesi onaylandı</b>\n\n<blockquote>💰 Yüklenen: <b>${usd}</b>\n👛 Yeni bakiye: <b>${bal}</b></blockquote>\n🧾 İşlem no: <code>{tx}</code>',
    bot_hesab_error: '⚠️ <b>HesabPay doğrulaması başarısız</b>\n{err}',
    bot_hesab_error_default: 'Ödeme doğrulanamadı.',
    bot_pay_order_cancelled: '❌ Ödeme siparişi iptal edildi.',
    bot_gateway_not_configured: '⚠️ Bu hizmet henüz kullanılamıyor. Lütfen daha sonra tekrar deneyin.',
    bot_out_of_stock: '⚠️ Bu hizmet seçilen ülke için şu anda stokta yok.',

    bot_currency_title: '💱 <b>Görüntüleme para birimi</b>\n\nMevcut: <b>{current}</b>\nKur: <code>$1.00 = {rate} AFG</code>',
    bot_cur_afn: 'Afgani (AFG)',
    bot_cur_usd: 'ABD Doları (USD)',

    bot_paysupport:
      '🛟 <b>YekTap ödeme desteği</b>\n\n• <b>Telegram Stars (XTR)</b> ödemeleri cüzdanınıza anında yüklenir.\n• Sanal numaraya SMS gelmezse siparişi iptal edin — tutar otomatik olarak cüzdanınıza iade edilir.\n• Ödeme sorunu veya Stars iadesi için yöneticiye kullanıcı kimliğinizi (<code>/id</code>) ve ödeme işlem numarasını gönderin.',
    bot_paysupport_admin: '👤 <b>Destek kimliği:</b> <code>{id}</code>',
    bot_terms:
      '📜 <b>YekTap kullanım koşulları</b>\n\n1. Sanal numaralar yalnızca yasal, tek seferlik SMS/OTP doğrulaması için sağlanır.\n2. Uygulama içi ödemeler, Telegram Bot Ödeme Koşulları uyarınca <b>Telegram Stars (XTR)</b> ile işlenir.\n3. Etkinleştirilen numaraya SMS gelmezse, iptal ettiğinizde tutar YekTap cüzdanınıza iade edilir.\n4. Ödeme yardımı veya iade talepleri için /paysupport komutunu kullanın.',

    bot_no_countries_found:
      '🔎 <code>{q}</code> <b>için ülke bulunamadı</b>\n\nBaşka bir ad deneyin veya aşağıdaki popüler ülkelerden birini seçin.',
    bot_countries_matching: '🌍 <code>{q}</code> <b>ile eşleşen ülkeler</b>\nCanlı hizmetleri ve fiyatları görmek için bir ülke seçin:',
    bot_no_services_found:
      '🔎 <code>{q}</code> <b>için hizmet bulunamadı</b>\n\nBaşka bir kelime deneyin (ör. <code>telegram</code>, <code>whatsapp</code>, <code>openai</code>) veya aşağıdaki hizmetlere göz atın.',
    bot_service_results:
      '🔎 <code>{q}</code> <b>için sonuçlar</b>\n<b>{n}</b> eşleşen hizmet bulundu. Ülkelere göre canlı fiyatları görmek için birine dokunun:',
    bot_search_usage:
      '🔎 <b>Hizmet ve ülke arama</b>\n\n<code>/search &lt;ad&gt;</code> gönderin (ör. <code>/search telegram</code> veya <code>/search usa</code>) ya da doğrudan hizmet adını yazın.',
    bot_search_none: '🔎 <code>{q}</code> ile eşleşen sonuç yok.',
    bot_search_results: '🔎 <code>{q}</code> <b>için sonuçlar</b>',
    bot_search_countries_hdr: '<b>Ülkeler</b>',
    bot_search_services_hdr: '<b>Hizmetler</b> — canlı fiyat ve stok için birine dokunun:',
    bot_services_matching: '🔎 <code>{q}</code> <b>ile eşleşen hizmetler</b> ({n})',
    bot_all_services_title: '📚 <b>Tüm hizmetler ({n})</b>',
    bot_all_services_hint: 'Aşağıdan göz atın veya filtrelemek için <code>/search &lt;ad&gt;</code> gönderin.',
    bot_countries_matching_n: '🌍 <code>{q}</code> <b>ile eşleşen ülkeler</b> ({n})',
    bot_countries_supported: '🌍 <b>Desteklenen ülkeler</b> — {total} ülkeden ilk 25’i',
    bot_countries_hint:
      '<i>Filtrelemek için <code>/countries &lt;ad&gt;</code> gönderin veya ülkelere göre canlı fiyatlar için /buy komutunu kullanın.</i>',
    bot_prices_usage:
      '💵 <b>Canlı fiyatlar ve stok</b>\n\nKullanım: <code>/prices &lt;hizmet_kodu&gt; [ülke_id]</code>\nÖrnekler: <code>/prices tg</code> · <code>/prices wa 187</code>',
    bot_usage: '⚠️ <b>Kullanım:</b> <code>{usage}</code>',

    bot_vn_title:
      '<b>📱 Sanal Numaralar</b>\n198 ülkede 600+ uygulama için anında SMS/OTP doğrulaması.\n\nNasıl göz atmak istersiniz?',
    bot_all_orders_title: '<b>📦 Siparişlerim</b>\nBir kategori seçin:',
    bot_smm_search_prompt:
      '<b>🔎 Sosyal medya hizmeti ara</b>\n\nHizmet adı, kategori veya hizmet numarası yazın (ör. <code>Telegram Members</code>, <code>Instagram</code> veya <code>4905</code>):',
    bot_invalid_email: '⚠️ Lütfen geçerli bir e-posta adresi gönderin (ör. <code>name@gmail.com</code>).',
    bot_invalid_link: '⚠️ Lütfen geçerli bir bağlantı veya kullanıcı adı gönderin.',
    bot_points_amount: '{n} puan',

    bot_btn_open_panel: '🚀 YekTap’ı aç',
    bot_btn_home: '🏠 Ana Menü',
    bot_btn_back: '‹ Geri',
    bot_btn_back_country: '‹ Ülkeye dön',
    bot_btn_buy_by_service: '⚡ Hizmete göre',
    bot_btn_digital_orders: '💻 Dijital Hesaplarım',

    bot_toast_restricted: '⛔ Erişim kısıtlandı',
    bot_toast_session_expired_svc: 'Oturum sona erdi. Lütfen hizmeti yeniden seçin.',
    bot_toast_session_expired: 'Oturum sona erdi. Lütfen yeniden başlayın.',
    bot_toast_placing_order: 'Siparişiniz oluşturuluyor…',
    bot_toast_status: 'Durum: {status}',
    bot_toast_error: 'Bir şeyler ters gitti',
    bot_toast_smm_unavailable: 'Sosyal medya hizmetleri geçici olarak kullanılamıyor',
    bot_toast_refill: '♻️ Yeniden doldurma #{id} talep edildi',
    bot_toast_refill_failed: 'Yeniden doldurma başarısız',
    bot_toast_cancel_requested: 'İptal talep edildi',
    bot_toast_cancel_failed: 'İptal başarısız',
    bot_toast_creating_order: 'Ödeme siparişiniz oluşturuluyor…',
    bot_toast_checking_price: 'Canlı fiyat kontrol ediliyor…',
    bot_toast_order_cancelled: 'Ödeme siparişi iptal edildi',
    bot_toast_sending_invoice: 'Telegram Stars faturası gönderiliyor…',
  },
};
