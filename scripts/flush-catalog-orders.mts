/**
 * Flush the catalog and order history so everything re-syncs from the vendors and is re-written by
 * the AI copywriter (Persian + English). Run with the server STOPPED:
 *
 *   npm run db:flush -- --yes
 *
 * 1. Takes a consistent backup first: data/backups/<db>-<timestamp>.db (VACUUM INTO).
 * 2. Applies pending migrations (importing the db module does that).
 * 3. Deletes catalog items, offers, item translations, translation memory/jobs, sync history, and
 *    every order / deposit request / notification.
 *
 * KEPT: users, wallets (balances), the wallet & points ledgers, payment_receipts (idempotency for
 * external payments — deleting them could allow a payment to be credited twice), promo codes,
 * referrals, settings and encrypted API keys, admins, categories and their names, audit log.
 */
import fs from 'node:fs';
import path from 'node:path';

if (!process.argv.includes('--yes')) {
  console.error('Refusing to run without --yes. This deletes the catalog and all order history (a backup is taken first).');
  process.exit(1);
}

const dbPath = path.resolve(process.env.DATABASE_PATH || './data/yektap.db');
if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const { DatabaseSync } = await import('node:sqlite');
const backupDir = path.join(path.dirname(dbPath), 'backups');
fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupPath = path.join(backupDir, `${path.basename(dbPath, '.db')}-${stamp}.db`);
{
  const raw = new DatabaseSync(dbPath);
  raw.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
  raw.close();
}
console.log(`[flush] backup written: ${backupPath} (${(fs.statSync(backupPath).size / 1e6).toFixed(1)} MB)`);

// Importing the db module applies schema.sql + pending migrations.
const { db, runInTx } = await import('../server/db/index.js');

const count = (t: string) => Number((db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n);
const has = (t: string) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t));

const plan: Array<[string, string]> = [
  // Catalog
  ['catalog_items', 'DELETE FROM catalog_items'],
  ['catalog_translations', "DELETE FROM catalog_translations WHERE entity_type <> 'category'"],
  ['translation_memory', 'DELETE FROM translation_memory'],
  ['translation_jobs', 'DELETE FROM translation_jobs'],
  ['number_offers', 'DELETE FROM number_offers'],
  ['sync_runs', 'DELETE FROM sync_runs'],
  ['smm_services', 'DELETE FROM smm_services'],
  // Orders & history
  ['orders', 'DELETE FROM orders'],
  ['order_charges', 'DELETE FROM order_charges'],
  ['smm_orders', 'DELETE FROM smm_orders'],
  ['digital_orders', 'DELETE FROM digital_orders'],
  ['deposit_requests', 'DELETE FROM deposit_requests'],
  ['notifications', 'DELETE FROM notifications'],
  ['telegram_outbox', 'DELETE FROM telegram_outbox'],
];

const before: Record<string, number> = {};
for (const [t] of plan) if (has(t)) before[t] = count(t);

runInTx(() => {
  for (const [t, sql] of plan) if (has(t)) db.exec(sql);
  // Category names: drop non fa/en leftovers; keep the fa/en seeds.
  db.exec("DELETE FROM catalog_translations WHERE entity_type = 'category' AND locale NOT IN ('fa','en')");
  // Re-sync every vendor on the next scheduler tick; never re-import the legacy SMM table.
  db.exec('UPDATE vendors SET last_sync_at = NULL, last_status = NULL');
  db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES ('catalog_backfill_smm', '1', unixepoch()) ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = unixepoch()",
  ).run();
});
db.exec('VACUUM');

for (const [t, n] of Object.entries(before)) console.log(`[flush] ${t.padEnd(22)} ${String(n).padStart(7)} → ${count(t)}`);
console.log('[flush] done. Start the server: the catalog re-syncs and Gemini writes fa/en copy automatically.');
