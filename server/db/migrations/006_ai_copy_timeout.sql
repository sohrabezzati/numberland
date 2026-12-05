-- Longer bilingual product copy needs more generation time per batch.
UPDATE settings SET value = '150', updated_at = unixepoch() WHERE key = 'ai_timeout_sec' AND value IN ('60', '');
