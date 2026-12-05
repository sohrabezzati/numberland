-- Hero-SMS replaces SecondNumber as the only virtual-number provider, and the platform becomes
-- Persian + English only.

-- ---------- Orders: provider-aware, rentals, every OTP, extensions ----------
ALTER TABLE orders ADD COLUMN provider TEXT NOT NULL DEFAULT 'herosms';
ALTER TABLE orders ADD COLUMN operator TEXT;
-- 'activation' (one-time code) | 'rent' (number kept for duration_hours)
ALTER TABLE orders ADD COLUMN order_type TEXT NOT NULL DEFAULT 'activation';
ALTER TABLE orders ADD COLUMN duration_hours INTEGER;
ALTER TABLE orders ADD COLUMN expires_at INTEGER;
-- Every OTP received: [{id, code, text, from, receivedAt}]
ALTER TABLE orders ADD COLUMN otps_json TEXT NOT NULL DEFAULT '[]';
-- Swap / reactivation chain: the activation this one came from.
ALTER TABLE orders ADD COLUMN parent_activation_id TEXT;
-- Sum of paid extensions (prolong) on this activation, in cents.
ALTER TABLE orders ADD COLUMN extra_retail_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN updated_at INTEGER;
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at);
UPDATE orders SET provider = 'secondnumber';

-- Paid add-ons on an existing activation (prolong). One row per charge; refunded at most once.
CREATE TABLE IF NOT EXISTS order_charges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activation_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('prolong')),
  hours REAL,
  wholesale_cents INTEGER NOT NULL DEFAULT 0,
  retail_cents INTEGER NOT NULL DEFAULT 0,
  refunded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_order_charges_activation ON order_charges(activation_id);

-- ---------- Vendor swap ----------
DELETE FROM number_offers WHERE vendor_id = 'secondnumber';
DELETE FROM vendors WHERE id = 'secondnumber';
INSERT OR IGNORE INTO vendors (id, kind, adapter, name, config_json, sort_order) VALUES
  ('herosms', 'numbers', 'herosms', 'Hero-SMS', '{"apiKeySetting":"provider_api_key","baseUrlSetting":"provider_base_url"}', 3);
-- The stored key/URL belonged to SecondNumber and do not work with Hero-SMS: enter a new key in Admin.
DELETE FROM settings WHERE key IN ('provider_api_key', 'provider_base_url');

INSERT OR IGNORE INTO glossary_terms (term, kind, locale_forms_json, note) VALUES
  ('Hero-SMS', 'strip', '{}', 'supplier'),
  ('HeroSMS', 'strip', '{}', 'supplier'),
  ('hero-sms.com', 'strip', '{}', 'supplier');

-- ---------- Persian + English only ----------
INSERT INTO settings (key, value, updated_at) VALUES ('platform_locales', 'fa,en', unixepoch())
  ON CONFLICT(key) DO UPDATE SET value = 'fa,en', updated_at = unixepoch();
UPDATE users SET lang = 'en' WHERE lang IS NULL OR lang NOT IN ('fa', 'en');
DELETE FROM catalog_translations WHERE locale NOT IN ('fa', 'en');
DELETE FROM translation_memory WHERE locale NOT IN ('fa', 'en');
