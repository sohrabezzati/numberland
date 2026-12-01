-- Telegram identity, shared payment receipts, Telegram push outbox, bot-data import map.

ALTER TABLE users ADD COLUMN telegram_id INTEGER;
ALTER TABLE users ADD COLUMN telegram_username TEXT;
ALTER TABLE users ADD COLUMN telegram_photo_url TEXT;
ALTER TABLE users ADD COLUMN auth_kind TEXT NOT NULL DEFAULT 'password';
-- A merged (absorbed) account is blocked and points at the account that absorbed it.
ALTER TABLE users ADD COLUMN merged_into INTEGER;
ALTER TABLE users ADD COLUMN tg_bot_blocked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN tg_notify INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_telegram_id ON users(telegram_id);
UPDATE users SET auth_kind = 'google' WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, key)
);

-- One row per external payment (Stars charge, tx hash, HesabPay tx, Binance order): credit at most once.
CREATE TABLE IF NOT EXISTS payment_receipts (
  key TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  external_id TEXT NOT NULL,
  user_id INTEGER,
  amount_cents INTEGER,
  status TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'credited', 'refunded')),
  meta_json TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_receipts_user ON payment_receipts(user_id);

CREATE TABLE IF NOT EXISTS telegram_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  chat_id INTEGER NOT NULL,
  text_html TEXT NOT NULL,
  buttons_json TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  sent_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_outbox_due ON telegram_outbox(status, next_attempt_at);

CREATE TABLE IF NOT EXISTS migration_map (
  source TEXT NOT NULL,
  source_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (source, source_id)
);

-- Where an order/deposit came from (web, Mini App, bot chat) — shown in the admin.
ALTER TABLE orders ADD COLUMN source TEXT;
ALTER TABLE smm_orders ADD COLUMN source TEXT;
ALTER TABLE digital_orders ADD COLUMN source TEXT;
ALTER TABLE deposit_requests ADD COLUMN source TEXT;

INSERT OR IGNORE INTO settings (key, value) VALUES ('stars_per_usd', '50');
