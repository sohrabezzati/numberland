import { db } from '../db/index.js';

/**
 * Queues a translation for an entity's current source text. Idempotent per (entity, source_hash):
 * re-queuing the same text is a no-op, and any older unfinished job for the entity is superseded
 * (its text no longer exists). Returns true when a new job was created.
 */
export function enqueueTranslation(entityType: string, entityId: string, sourceHash: string, priority = 0, modelOverride: string | null = null): boolean {
  db.prepare(
    `DELETE FROM translation_jobs
     WHERE entity_type = ? AND entity_id = ? AND source_hash <> ? AND status IN ('pending', 'failed')`,
  ).run(entityType, entityId, sourceHash);
  const existing = db
    .prepare('SELECT id, status FROM translation_jobs WHERE entity_type = ? AND entity_id = ? AND source_hash = ?')
    .get(entityType, entityId, sourceHash) as { id: number; status: string } | undefined;
  if (existing) {
    if (priority > 0 || modelOverride) {
      db.prepare(
        `UPDATE translation_jobs SET priority = MAX(priority, ?), model_override = COALESCE(?, model_override),
           status = CASE WHEN status = 'failed' THEN 'pending' ELSE status END, updated_at = unixepoch() WHERE id = ?`,
      ).run(priority, modelOverride, existing.id);
    }
    return false;
  }
  db.prepare('INSERT INTO translation_jobs (entity_type, entity_id, source_hash, priority, model_override) VALUES (?, ?, ?, ?, ?)').run(
    entityType,
    entityId,
    sourceHash,
    priority,
    modelOverride,
  );
  return true;
}

/** Forces a fresh translation (admin "retranslate"): resets the job even if it completed. */
export function requeueTranslation(entityType: string, entityId: string, sourceHash: string, modelOverride: string | null = null) {
  db.prepare(
    `INSERT INTO translation_jobs (entity_type, entity_id, source_hash, priority, model_override)
     VALUES (?, ?, ?, 10, ?)
     ON CONFLICT(entity_type, entity_id, source_hash) DO UPDATE SET
       status = 'pending', attempts = 0, next_attempt_at = 0, last_error = NULL, claimed_at = NULL,
       priority = 10, model_override = excluded.model_override, updated_at = unixepoch()`,
  ).run(entityType, entityId, sourceHash, modelOverride);
}
