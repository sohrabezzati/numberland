-- Written product copy (tagline + description + highlights in fa and en) makes each item's output
-- several times larger; smaller batches keep Gemini responses well-formed.
UPDATE settings SET value = '6', updated_at = unixepoch() WHERE key = 'ai_batch_size' AND value IN ('20', '');
