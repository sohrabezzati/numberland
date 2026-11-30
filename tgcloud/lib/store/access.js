/**
 * Access control (owner, blocklist) and short-lived per-user locks.
 * Part of lib/store (re-exported from lib/store.js — import from there).
 */
import { db } from 'sdk';
import { eq, sql } from 'sdk/db';
import { settings, allowedUsers } from '../../schema.js';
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

export async function setOwner(tgId, label) {
  await setSetting('owner_id', String(tgId));
  await db
    .insert(allowedUsers)
    .values({ tgId: Number(tgId), role: 'owner', label: label || 'Owner' })
    .onConflictDoUpdate({
      target: allowedUsers.tgId,
      set: { role: 'owner', label: label || 'Owner' },
    })
    .run();
}

export async function blockUser(tgId, reason) {
  await db
    .insert(allowedUsers)
    .values({ tgId: Number(tgId), role: 'blocked', label: reason || 'Blocked' })
    .onConflictDoUpdate({
      target: allowedUsers.tgId,
      set: { role: 'blocked', label: reason || 'Blocked' },
    })
    .run();
}

export async function unblockUser(tgId) {
  await db.delete(allowedUsers).where(eq(allowedUsers.tgId, Number(tgId))).run();
}

export async function listBlockedUsers() {
  return await db
    .select()
    .from(allowedUsers)
    .where(eq(allowedUsers.role, 'blocked'))
    .all();
}

/**
 * Open-access model: every user is authorized unless explicitly blocked by the owner.
 * Returns { authorized, isOwner, isBlocked, hasOwner }
 */
export async function checkAccess(tgId) {
  const ownerId = await getOwnerId();
  if (!ownerId) {
    return { authorized: false, isOwner: false, isBlocked: false, hasOwner: false };
  }
  if (Number(tgId) === ownerId) {
    return { authorized: true, isOwner: true, isBlocked: false, hasOwner: true };
  }
  const record = await db
    .select()
    .from(allowedUsers)
    .where(eq(allowedUsers.tgId, Number(tgId)))
    .get();
  const isBlocked = Boolean(record && record.role === 'blocked');
  return { authorized: !isBlocked, isOwner: false, isBlocked, hasOwner: true };
}
