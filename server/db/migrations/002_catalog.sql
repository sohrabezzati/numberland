-- Unified multi-vendor catalog, translations, translation queue, sync history.

CREATE TABLE IF NOT EXISTS vendors (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('smm', 'digital', 'numbers')),
  adapter TEXT NOT NULL,
  name TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  base_url TEXT,
  api_key_enc TEXT,
  config_json TEXT NOT NULL DEFAULT '{}',
  markup_percent REAL,
  publish_mode TEXT NOT NULL DEFAULT 'auto' CHECK (publish_mode IN ('auto', 'review')),
  sync_interval_sec INTEGER,
  last_sync_at INTEGER,
  last_status TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  service_type TEXT NOT NULL CHECK (service_type IN ('smm', 'digital', 'numbers')),
  parent_id INTEGER,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  origin TEXT NOT NULL DEFAULT 'rule' CHECK (origin IN ('rule', 'ai', 'admin')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS catalog_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  vendor_item_id TEXT NOT NULL,
  service_type TEXT NOT NULL CHECK (service_type IN ('smm', 'digital')),
  category_id INTEGER,
  category_origin TEXT NOT NULL DEFAULT 'rule',
  source_group TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'out_of_stock', 'archived')),
  published_at INTEGER,
  source_title TEXT NOT NULL,
  source_description TEXT,
  source_instructions TEXT,
  source_json TEXT,
  source_hash TEXT NOT NULL,
  price_hash TEXT NOT NULL,
  -- USD × 1e6. SMM: wholesale rate per 1,000; digital: unit price.
  wholesale_micros INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  min_qty INTEGER,
  max_qty INTEGER,
  stock INTEGER,
  attrs_json TEXT NOT NULL DEFAULT '{}',
  retail_override_micros INTEGER,
  markup_override_percent REAL,
  featured INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  locked_fields_json TEXT NOT NULL DEFAULT '[]',
  translation_state TEXT NOT NULL DEFAULT 'pending' CHECK (translation_state IN ('pending', 'partial', 'complete', 'failed')),
  price_alert TEXT,
  first_seen_at INTEGER NOT NULL DEFAULT (unixepoch()),
  last_seen_at INTEGER NOT NULL DEFAULT (unixepoch()),
  missing_since INTEGER,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (vendor_id, vendor_item_id)
);
CREATE INDEX IF NOT EXISTS idx_items_browse ON catalog_items(service_type, status, category_id);
CREATE INDEX IF NOT EXISTS idx_items_vendor_seen ON catalog_items(vendor_id, last_seen_at);
CREATE INDEX IF NOT EXISTS idx_items_source_hash ON catalog_items(source_hash);
CREATE INDEX IF NOT EXISTS idx_items_group ON catalog_items(service_type, source_group);
CREATE INDEX IF NOT EXISTS idx_items_updated ON catalog_items(updated_at);

-- Localized text for any entity (item / category / number_service). New locales need no schema change.
CREATE TABLE IF NOT EXISTS catalog_translations (
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  locale TEXT NOT NULL,
  field TEXT NOT NULL,
  text TEXT NOT NULL,
  source_hash TEXT,
  origin TEXT NOT NULL DEFAULT 'ai' CHECK (origin IN ('ai', 'admin', 'vendor', 'seed')),
  locked INTEGER NOT NULL DEFAULT 0,
  model TEXT,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (entity_type, entity_id, locale, field)
);

CREATE TABLE IF NOT EXISTS translation_memory (
  text_hash TEXT NOT NULL,
  locale TEXT NOT NULL,
  field TEXT NOT NULL,
  text TEXT NOT NULL,
  model TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (text_hash, locale, field)
);

CREATE TABLE IF NOT EXISTS translation_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'manual_locked')),
  priority INTEGER NOT NULL DEFAULT 0,
  model_override TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  claimed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (entity_type, entity_id, source_hash)
);
CREATE INDEX IF NOT EXISTS idx_jobs_claim ON translation_jobs(status, next_attempt_at, priority DESC);

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vendor_id TEXT NOT NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('schedule', 'manual', 'boot')),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'ok', 'partial', 'failed', 'skipped')),
  started_at INTEGER NOT NULL DEFAULT (unixepoch()),
  finished_at INTEGER,
  duration_ms INTEGER,
  fetched INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  unchanged INTEGER NOT NULL DEFAULT 0,
  deactivated INTEGER NOT NULL DEFAULT 0,
  reactivated INTEGER NOT NULL DEFAULT 0,
  queued INTEGER NOT NULL DEFAULT 0,
  alerts INTEGER NOT NULL DEFAULT 0,
  error_summary TEXT,
  error_detail TEXT
);
CREATE INDEX IF NOT EXISTS idx_sync_runs_vendor ON sync_runs(vendor_id, started_at DESC);

CREATE TABLE IF NOT EXISTS number_offers (
  vendor_id TEXT NOT NULL,
  service_code TEXT NOT NULL,
  country_id TEXT NOT NULL,
  wholesale_micros INTEGER NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (vendor_id, service_code, country_id)
);
CREATE INDEX IF NOT EXISTS idx_offers_service ON number_offers(service_code, updated_at);

CREATE TABLE IF NOT EXISTS glossary_terms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  term TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('protect', 'strip')),
  locale_forms_json TEXT NOT NULL DEFAULT '{}',
  case_sensitive INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (term, kind)
);

-- Orders keep a purchase-time snapshot of the item's text in every locale.
ALTER TABLE smm_orders ADD COLUMN catalog_item_id INTEGER;
ALTER TABLE smm_orders ADD COLUMN title_i18n_json TEXT;
ALTER TABLE smm_orders ADD COLUMN vendor_id TEXT;
ALTER TABLE digital_orders ADD COLUMN catalog_item_id INTEGER;
ALTER TABLE digital_orders ADD COLUMN title_i18n_json TEXT;

-- ---------- Seeds ----------
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('platform_locales', 'fa,en,ar,ru,tr'),
  ('sync_interval_sec', '300'),
  ('sync_paused', '0'),
  ('archive_after_days', '7'),
  ('digital_price_tolerance_percent', '3'),
  ('ai_model', 'gemini-3.8-flash'),
  ('ai_batch_size', '20'),
  ('ai_rpm', '30'),
  ('ai_concurrency', '2'),
  ('ai_temperature', '0.2'),
  ('ai_timeout_sec', '60'),
  ('ai_daily_request_cap', '2000'),
  ('ai_enabled', '1');

INSERT OR IGNORE INTO vendors (id, kind, adapter, name, config_json, sort_order) VALUES
  ('prosmm', 'smm', 'prosmm', 'ProSMM', '{"apiKeySetting":"prosmm_api_key","scrapeFa":true}', 1),
  ('prodseller', 'digital', 'prodseller', 'ProdSeller', '{"apiKeySetting":"prodseller_api_key"}', 2),
  ('secondnumber', 'numbers', 'secondnumber', 'SecondNumber', '{"apiKeySetting":"provider_api_key","baseUrlSetting":"provider_base_url"}', 3);

INSERT OR IGNORE INTO categories (slug, service_type, icon, sort_order, origin) VALUES
  ('smm-telegram', 'smm', 'telegram', 1, 'rule'),
  ('smm-instagram', 'smm', 'instagram', 2, 'rule'),
  ('smm-tiktok', 'smm', 'tiktok', 3, 'rule'),
  ('smm-youtube', 'smm', 'youtube', 4, 'rule'),
  ('smm-twitter', 'smm', 'twitter', 5, 'rule'),
  ('smm-facebook', 'smm', 'facebook', 6, 'rule'),
  ('smm-other', 'smm', 'other', 99, 'rule'),
  ('digital-ai', 'digital', 'ai', 1, 'rule'),
  ('digital-vpn', 'digital', 'vpn', 2, 'rule'),
  ('digital-design', 'digital', 'design', 3, 'rule'),
  ('digital-streaming', 'digital', 'streaming', 4, 'rule'),
  ('digital-productivity', 'digital', 'productivity', 5, 'rule'),
  ('digital-dev', 'digital', 'dev', 6, 'rule'),
  ('digital-other', 'digital', 'other', 99, 'rule');

-- Category names, hand-translated (seed origin, unlocked so admins can edit).
INSERT OR IGNORE INTO catalog_translations (entity_type, entity_id, locale, field, text, origin)
SELECT 'category', CAST(c.id AS TEXT), t.locale, 'name', t.text, 'seed'
FROM categories c JOIN (
  SELECT 'smm-telegram' slug, 'fa' locale, 'تلگرام' text UNION ALL SELECT 'smm-telegram','en','Telegram' UNION ALL SELECT 'smm-telegram','ar','تيليجرام' UNION ALL SELECT 'smm-telegram','ru','Telegram' UNION ALL SELECT 'smm-telegram','tr','Telegram'
  UNION ALL SELECT 'smm-instagram','fa','اینستاگرام' UNION ALL SELECT 'smm-instagram','en','Instagram' UNION ALL SELECT 'smm-instagram','ar','إنستغرام' UNION ALL SELECT 'smm-instagram','ru','Instagram' UNION ALL SELECT 'smm-instagram','tr','Instagram'
  UNION ALL SELECT 'smm-tiktok','fa','تیک‌تاک' UNION ALL SELECT 'smm-tiktok','en','TikTok' UNION ALL SELECT 'smm-tiktok','ar','تيك توك' UNION ALL SELECT 'smm-tiktok','ru','TikTok' UNION ALL SELECT 'smm-tiktok','tr','TikTok'
  UNION ALL SELECT 'smm-youtube','fa','یوتیوب' UNION ALL SELECT 'smm-youtube','en','YouTube' UNION ALL SELECT 'smm-youtube','ar','يوتيوب' UNION ALL SELECT 'smm-youtube','ru','YouTube' UNION ALL SELECT 'smm-youtube','tr','YouTube'
  UNION ALL SELECT 'smm-twitter','fa','ایکس (توییتر)' UNION ALL SELECT 'smm-twitter','en','X (Twitter)' UNION ALL SELECT 'smm-twitter','ar','إكس (تويتر)' UNION ALL SELECT 'smm-twitter','ru','X (Twitter)' UNION ALL SELECT 'smm-twitter','tr','X (Twitter)'
  UNION ALL SELECT 'smm-facebook','fa','فیسبوک' UNION ALL SELECT 'smm-facebook','en','Facebook' UNION ALL SELECT 'smm-facebook','ar','فيسبوك' UNION ALL SELECT 'smm-facebook','ru','Facebook' UNION ALL SELECT 'smm-facebook','tr','Facebook'
  UNION ALL SELECT 'smm-other','fa','سایر شبکه‌ها' UNION ALL SELECT 'smm-other','en','More platforms' UNION ALL SELECT 'smm-other','ar','منصات أخرى' UNION ALL SELECT 'smm-other','ru','Другие платформы' UNION ALL SELECT 'smm-other','tr','Diğer platformlar'
  UNION ALL SELECT 'digital-ai','fa','هوش مصنوعی' UNION ALL SELECT 'digital-ai','en','AI & APIs' UNION ALL SELECT 'digital-ai','ar','الذكاء الاصطناعي' UNION ALL SELECT 'digital-ai','ru','ИИ и API' UNION ALL SELECT 'digital-ai','tr','Yapay zekâ ve API'
  UNION ALL SELECT 'digital-vpn','fa','وی‌پی‌ان و پروکسی' UNION ALL SELECT 'digital-vpn','en','VPN & Proxy' UNION ALL SELECT 'digital-vpn','ar','في بي إن وبروكسي' UNION ALL SELECT 'digital-vpn','ru','VPN и прокси' UNION ALL SELECT 'digital-vpn','tr','VPN ve proxy'
  UNION ALL SELECT 'digital-design','fa','طراحی و ویدیو' UNION ALL SELECT 'digital-design','en','Design & Video' UNION ALL SELECT 'digital-design','ar','التصميم والفيديو' UNION ALL SELECT 'digital-design','ru','Дизайн и видео' UNION ALL SELECT 'digital-design','tr','Tasarım ve video'
  UNION ALL SELECT 'digital-streaming','fa','فیلم و موسیقی' UNION ALL SELECT 'digital-streaming','en','Streaming' UNION ALL SELECT 'digital-streaming','ar','البث والترفيه' UNION ALL SELECT 'digital-streaming','ru','Стриминг' UNION ALL SELECT 'digital-streaming','tr','Yayın ve müzik'
  UNION ALL SELECT 'digital-productivity','fa','اداری و ایمیل' UNION ALL SELECT 'digital-productivity','en','Productivity' UNION ALL SELECT 'digital-productivity','ar','الإنتاجية والبريد' UNION ALL SELECT 'digital-productivity','ru','Работа и почта' UNION ALL SELECT 'digital-productivity','tr','Verimlilik ve e-posta'
  UNION ALL SELECT 'digital-dev','fa','برنامه‌نویسی و ابری' UNION ALL SELECT 'digital-dev','en','Dev & Cloud' UNION ALL SELECT 'digital-dev','ar','البرمجة والسحابة' UNION ALL SELECT 'digital-dev','ru','Разработка и облако' UNION ALL SELECT 'digital-dev','tr','Geliştirme ve bulut'
  UNION ALL SELECT 'digital-other','fa','سایر محصولات' UNION ALL SELECT 'digital-other','en','More products' UNION ALL SELECT 'digital-other','ar','منتجات أخرى' UNION ALL SELECT 'digital-other','ru','Другие товары' UNION ALL SELECT 'digital-other','tr','Diğer ürünler'
) t ON t.slug = c.slug;

-- Glossary: supplier names are always stripped; platform names render natively per locale
-- (the storefront never mixes scripts in fa/ar).
INSERT OR IGNORE INTO glossary_terms (term, kind, locale_forms_json, note) VALUES
  ('ProSMM', 'strip', '{}', 'supplier'),
  ('prosmm.io', 'strip', '{}', 'supplier'),
  ('ProdSeller', 'strip', '{}', 'supplier'),
  ('prodseller.com', 'strip', '{}', 'supplier'),
  ('SecondNumber', 'strip', '{}', 'supplier'),
  ('secondnumber.io', 'strip', '{}', 'supplier'),
  ('Telegram', 'protect', '{"fa":"تلگرام","ar":"تيليجرام"}', 'platform'),
  ('Instagram', 'protect', '{"fa":"اینستاگرام","ar":"إنستغرام"}', 'platform'),
  ('TikTok', 'protect', '{"fa":"تیک‌تاک","ar":"تيك توك"}', 'platform'),
  ('YouTube', 'protect', '{"fa":"یوتیوب","ar":"يوتيوب"}', 'platform'),
  ('Facebook', 'protect', '{"fa":"فیسبوک","ar":"فيسبوك"}', 'platform'),
  ('WhatsApp', 'protect', '{"fa":"واتساپ","ar":"واتساب"}', 'platform'),
  ('ChatGPT Plus', 'protect', '{"fa":"چت‌جی‌پی‌تی پلاس","ar":"تشات جي بي تي بلس"}', 'product'),
  ('Spotify', 'protect', '{"fa":"اسپاتیفای","ar":"سبوتيفاي"}', 'product'),
  ('Netflix', 'protect', '{"fa":"نتفلیکس","ar":"نتفليكس"}', 'product'),
  ('VPN', 'protect', '{"fa":"وی‌پی‌ان","ar":"في بي إن"}', 'term'),
  ('eSIM', 'protect', '{}', 'term');
