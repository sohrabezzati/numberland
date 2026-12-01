import crypto from 'node:crypto';
import { db } from '../db/index.js';

/** Identifies this process; a lease held by a crashed process simply expires. */
export const PROCESS_ID = `${process.pid}-${crypto.randomBytes(4).toString('hex')}`;

/**
 * Single-flight lease. Returns true if this process now holds `name` until `ttlSec` from now.
 * Acquisition is one atomic statement, so two runs can never both win; an expired lease is
 * taken over. Always pair with releaseLock in a finally block.
 */
export function acquireLock(name: string, ttlSec: number, owner = PROCESS_ID): boolean {
  const now = Math.floor(Date.now() / 1000);
  const res = db
    .prepare(
      `INSERT INTO job_locks (name, owner, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET owner = excluded.owner, expires_at = excluded.expires_at
       WHERE job_locks.expires_at < ? OR job_locks.owner = excluded.owner`,
    )
    .run(name, owner, now + ttlSec, now);
  return Number(res.changes) > 0;
}

/** Extends a held lease (long runs). Returns false if the lease was lost. */
export function renewLock(name: string, ttlSec: number, owner = PROCESS_ID): boolean {
  const now = Math.floor(Date.now() / 1000);
  const res = db.prepare('UPDATE job_locks SET expires_at = ? WHERE name = ? AND owner = ?').run(now + ttlSec, name, owner);
  return Number(res.changes) > 0;
}

export function releaseLock(name: string, owner = PROCESS_ID) {
  db.prepare('DELETE FROM job_locks WHERE name = ? AND owner = ?').run(name, owner);
}

/** Drop every lease this process holds (graceful shutdown). */
export function releaseAllLocks(owner = PROCESS_ID) {
  db.prepare('DELETE FROM job_locks WHERE owner = ?').run(owner);
}

export function isLocked(name: string): boolean {
  const now = Math.floor(Date.now() / 1000);
  return !!db.prepare('SELECT 1 FROM job_locks WHERE name = ? AND expires_at >= ?').get(name, now);
}
