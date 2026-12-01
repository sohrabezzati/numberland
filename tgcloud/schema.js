import { table, integer, text, real, boolean, index, check, sql } from 'sdk/db';

/**
 * Key-value bot settings (e.g. provider_api_key, owner_id, markup_percent, pay_info, stars_rate, referral/points settings).
 */
export const settings = table('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

/**
 * User access control records (owner & blocked users).
 */
export const allowedUsers = table('allowed_users', {
  tgId: integer('tg_id').primaryKey(),
  role: text('role').notNull().default('admin'), // 'owner' | 'admin' | 'blocked'
  label: text('label'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

/**
 * Per-user USD wallets (cents) and Referral Points balances.
 */
export const wallets = table(
  'wallets',
  {
    userId: integer('user_id').primaryKey(),
    balanceCents: integer('balance_cents').notNull().default(0),
    totalDepositedCents: integer('total_deposited_cents').notNull().default(0),
    totalSpentCents: integer('total_spent_cents').notNull().default(0),
    pointsBalance: integer('points_balance').notNull().default(0),
    totalPointsEarned: integer('total_points_earned').notNull().default(0),
    totalPointsSpent: integer('total_points_spent').notNull().default(0),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    nonNegativeBalance: check('chk_wallets_balance_non_negative', sql`${t.balanceCents} >= 0`),
  })
);

/**
 * Immutable USD wallet ledger for deposits, purchases, refunds, and admin adjustments.
 */
export const transactions = table(
  'transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    type: text('type').notNull(), // 'deposit' | 'purchase' | 'refund' | 'admin_credit' | 'admin_debit'
    amountCents: integer('amount_cents').notNull(), // positive for credit, negative for debit
    balanceAfterCents: integer('balance_after_cents').notNull(),
    referenceId: text('reference_id'),
    note: text('note'),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userCreatedIdx: index('idx_transactions_user_created').on(t.userId, t.createdAt),
  })
);

/**
 * Referral attribution records (strictly 1 referral per unique Telegram user ID).
 */
export const referrals = table(
  'referrals',
  {
    referredUserId: integer('referred_user_id').primaryKey(),
    referrerUserId: integer('referrer_user_id').notNull(),
    pointsAwarded: integer('points_awarded').notNull().default(0),
    welcomeBonusPoints: integer('welcome_bonus_points').notNull().default(0),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    referrerCreatedIdx: index('idx_referrals_referrer_created').on(t.referrerUserId, t.createdAt),
  })
);

/**
 * Immutable points ledger for referral rewards, welcome bonuses, points purchases, refunds, and admin adjustments.
 */
export const pointTransactions = table(
  'point_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    type: text('type').notNull(), // 'referral_reward' | 'referral_welcome' | 'purchase' | 'refund' | 'admin_credit' | 'admin_debit'
    amountPoints: integer('amount_points').notNull(), // positive for credit, negative for debit
    balanceAfterPoints: integer('balance_after_points').notNull(),
    referenceId: text('reference_id'),
    note: text('note'),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userCreatedIdx: index('idx_point_tx_user_created').on(t.userId, t.createdAt),
  })
);

/**
 * Payment & deposit orders (Binance Pay, USDT/USDC BEP20, USDT TON, Stars)
 * supporting both wallet top-ups and direct single-service checkout.
 */
export const depositRequests = table(
  'deposit_requests',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    chatId: integer('chat_id').notNull(),
    amountCents: integer('amount_cents').notNull(),
    method: text('method').notNull().default('crypto'), // 'binance' | 'usdt_bep20' | 'usdc_bep20' | 'usdt_ton' | 'stars'
    proofText: text('proof_text'),
    txId: text('tx_id'),
    targetService: text('target_service'),
    targetCountry: text('target_country'),
    autoVerified: boolean('auto_verified').default(false),
    // Amount quoted to an external gateway in its own currency (e.g. AFN for HesabPay), frozen at creation.
    quoteAmount: real('quote_amount'),
    expiresAt: integer('expires_at', { mode: 'timestamp' }),
    status: text('status').notNull().default('pending'), // 'pending' | 'review' | 'approved' | 'rejected' | 'expired'
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    statusIdx: index('idx_deposit_requests_status').on(t.status, t.createdAt),
    txIdx: index('idx_deposit_requests_tx').on(t.txId),
  })
);

/**
 * Idempotency ledger for external payments. The primary key `<provider>:<external id>`
 * (Stars charge id, BEP20 tx hash, Binance Pay order id, HesabPay transaction id) guarantees
 * that one external payment can credit a wallet at most once, even under concurrent requests.
 */
export const paymentReceipts = table(
  'payment_receipts',
  {
    receiptKey: text('receipt_key').primaryKey(),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id').notNull(),
    depositId: integer('deposit_id'),
    amountCents: integer('amount_cents').notNull().default(0),
    status: text('status').notNull().default('claimed'), // 'claimed' | 'credited'
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userIdx: index('idx_payment_receipts_user').on(t.userId, t.createdAt),
  })
);

/**
 * History of rented/activated virtual numbers with wholesale, retail, commission, and points tracking.
 */
export const orders = table(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    activationId: text('activation_id').unique().notNull(),
    phoneNumber: text('phone_number').notNull(),
    serviceCode: text('service_code').notNull(),
    countryId: text('country_id').notNull(),
    userId: integer('user_id').notNull(),
    chatId: integer('chat_id').notNull(),
    status: text('status').notNull().default('WAIT_CODE'),
    smsCode: text('sms_code'),
    wholesaleCents: integer('wholesale_cents').default(0),
    retailCents: integer('retail_cents').default(0),
    commissionCents: integer('commission_cents').default(0),
    paymentMethod: text('payment_method').notNull().default('wallet'), // 'wallet' | 'points'
    pointsSpent: integer('points_spent').notNull().default(0),
    refunded: boolean('refunded').default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userCreatedIdx: index('idx_orders_user_created').on(t.userId, t.createdAt),
  })
);

/**
 * Cached ProSMM services catalog with both English and Persian names & categories.
 */
export const smmServices = table(
  'smm_services',
  {
    serviceId: integer('service_id').primaryKey(),
    categoryId: text('category_id'),
    platform: text('platform').notNull().default('other'), // 'telegram' | 'instagram' | 'tiktok' | 'youtube' | 'twitter' | 'facebook' | 'other'
    categoryEn: text('category_en').notNull(),
    categoryFa: text('category_fa'),
    nameEn: text('name_en').notNull(),
    nameFa: text('name_fa'),
    type: text('type').notNull().default('Default'),
    rateUsd: text('rate_usd').notNull(), // Wholesale USD price per 1,000
    minQty: integer('min_qty').notNull().default(10),
    maxQty: integer('max_qty').notNull().default(100000),
    refill: boolean('refill').default(false),
    cancel: boolean('cancel').default(false),
    active: boolean('active').default(true),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    platformIdx: index('idx_smm_services_platform').on(t.platform, t.active),
  })
);

/**
 * ProSMM orders placed by users with USD wallet or Referral Points.
 */
export const smmOrders = table(
  'smm_orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    providerOrderId: text('provider_order_id').unique().notNull(),
    serviceId: integer('service_id').notNull(),
    serviceNameEn: text('service_name_en').notNull(),
    serviceNameFa: text('service_name_fa'),
    categoryEn: text('category_en'),
    categoryFa: text('category_fa'),
    link: text('link').notNull(),
    quantity: integer('quantity').notNull(),
    userId: integer('user_id').notNull(),
    chatId: integer('chat_id').notNull(),
    status: text('status').notNull().default('Pending'),
    startCount: text('start_count'),
    remains: text('remains'),
    wholesaleCents: integer('wholesale_cents').default(0),
    retailCents: integer('retail_cents').default(0),
    commissionCents: integer('commission_cents').default(0),
    paymentMethod: text('payment_method').notNull().default('wallet'), // 'wallet' | 'points'
    pointsSpent: integer('points_spent').notNull().default(0),
    refunded: boolean('refunded').default(false),
    refillAllowed: boolean('refill_allowed').default(false),
    cancelAllowed: boolean('cancel_allowed').default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userCreatedIdx: index('idx_smm_orders_user_created').on(t.userId, t.createdAt),
  })
);

/**
 * ProdSeller Digital Accounts orders placed by users with USD wallet or Referral Points.
 */
export const digitalOrders = table(
  'digital_orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    providerOrderId: text('provider_order_id').unique().notNull(),
    productId: text('product_id').notNull(),
    productName: text('product_name').notNull(),
    productImage: text('product_image'),
    quantity: integer('quantity').notNull().default(1),
    userId: integer('user_id').notNull(),
    chatId: integer('chat_id').notNull(),
    status: text('status').notNull().default('pending'),
    deliveryType: text('delivery_type').notNull().default('instant'),
    requiresEmailActivation: boolean('requires_email_activation').default(false),
    activationEmails: text('activation_emails'),
    deliveredKeys: text('delivered_keys'),
    activationInstructions: text('activation_instructions'),
    wholesaleCents: integer('wholesale_cents').default(0),
    retailCents: integer('retail_cents').default(0),
    commissionCents: integer('commission_cents').default(0),
    paymentMethod: text('payment_method').notNull().default('wallet'),
    pointsSpent: integer('points_spent').notNull().default(0),
    refunded: boolean('refunded').default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userCreatedIdx: index('idx_digital_orders_user_created').on(t.userId, t.createdAt),
  })
);

/**
 * Read-only snapshot of the unified catalog, pulled from the self-hosted server
 * (GET /api/catalog/export) by the removed lib/catalog_pull.js — UNUSED since the bot moved to the main API. The server is the source of
 * truth: never edit these rows by hand. Prices are retail (markup already applied server-side).
 */
export const catalogSnapshot = table(
  'catalog_snapshot',
  {
    id: integer('id').primaryKey(),
    vendorId: text('vendor_id').notNull(),
    vendorItemId: text('vendor_item_id').notNull(),
    serviceType: text('service_type').notNull(),
    categorySlug: text('category_slug'),
    status: text('status').notNull(),
    retailMicros: integer('retail_micros').notNull(),
    wholesaleMicros: integer('wholesale_micros').notNull().default(0),
    minQty: integer('min_qty'),
    maxQty: integer('max_qty'),
    attrsJson: text('attrs_json').notNull().default('{}'),
    i18nJson: text('i18n_json').notNull().default('{}'),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => ({
    browseIdx: index('idx_snapshot_browse').on(t.serviceType, t.status, t.categorySlug),
    vendorIdx: index('idx_snapshot_vendor_item').on(t.vendorId, t.vendorItemId),
  })
);

export const catalogCategories = table('catalog_categories', {
  slug: text('slug').primaryKey(),
  serviceType: text('service_type').notNull(),
  icon: text('icon'),
  sortOrder: integer('sort_order').notNull().default(0),
  i18nJson: text('i18n_json').notNull().default('{}'),
});
