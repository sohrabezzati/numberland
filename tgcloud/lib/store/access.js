/**
 * Short-lived per-user locks (and the legacy owner id, used only to clear the old owner command scope).
 * Blocking/access is enforced by the main server (403 RESTRICTED).
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, sql } from 'sdk/db';
import { settings } from '../../schema.js';
import { getSetting, setSetting, deleteSetting } from './settings.js';

/**
 * Short-lived per-user mutex (stored in settings) that rejects duplicate concurrent actions,
 * e.g. a double-tapped "Buy" button. Expired locks are taken over atomically.
 */
export async function acquireUserLock(userId, name, ttlMs = 30000) {
  const key = `lock:${name}:${Number(userId)}`;
  const now = Date.now();
  const until = String(now + ttlMs);
  const inserted = await db
    .insert(settings)
    .values({ key, value: until, updatedAt: new Date() })
    .onConflictDoNothing({ target: settings.key })
    .returning()
    .run();
  if (Array.isArray(inserted) && inserted.length > 0) return true;
  const res = await db.run(
    sql`UPDATE settings SET value = ${until}, updated_at = unixepoch()
        WHERE key = ${key} AND CAST(value AS INTEGER) < ${now}`
  );
  return Boolean(res && res.rowsAffected > 0);
}

export async function releaseUserLock(userId, name) {
  await deleteSetting(`lock:${name}:${Number(userId)}`);
}

/**
 * Runs `fn` while holding the per-user lock `name`; returns `onBusy()` if it is already held.
 */
export async function withUserLock(userId, name, fn, onBusy) {
  const got = await acquireUserLock(userId, name);
  if (!got) return onBusy ? await onBusy() : undefined;
  try {
    return await fn();
  } finally {
    try {
      await releaseUserLock(userId, name);
    } catch (err) {
      console.warn('releaseUserLock failed', err && err.message);
    }
  }
}

export async function getOwnerId() {
  const val = await getSetting('owner_id');
  return val ? Number(val) : null;
}
