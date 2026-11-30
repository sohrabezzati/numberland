import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(process.env.DATABASE_PATH || './data/yektap.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schemaSql);

// Additive migrations for databases created before a column existed.
function addColumnIfMissing(table: string, column: string, ddl: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}
addColumnIfMissing('users', 'google_sub', 'google_sub TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub)');

export function runInTx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedSettingIfMissing(key: string, value: string) {
  db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

seedSettingIfMissing('markup_percent', '20');
seedSettingIfMissing('smm_markup_percent', '25');
seedSettingIfMissing('digital_markup_percent', '25');
seedSettingIfMissing('afn_per_usd', '70');
seedSettingIfMissing('points_per_usd', '100');
seedSettingIfMissing('referral_reward_points', '10');
seedSettingIfMissing('referral_welcome_points', '5');
seedSettingIfMissing('stars_per_usd', '50');

if (process.env.PROSMM_API_KEY) {
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch()) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()'
  ).run('prosmm_api_key', process.env.PROSMM_API_KEY.trim());
}
if (process.env.SECONDNUMBER_API_KEY) {
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch()) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()'
  ).run('provider_api_key', process.env.SECONDNUMBER_API_KEY.trim());
}
if (process.env.PRODSELLER_API_KEY) {
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch()) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()'
  ).run('prodseller_api_key', process.env.PRODSELLER_API_KEY.trim());
}
if (process.env.HESABPAY_API_KEY) {
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch()) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()'
  ).run('hesabpay_api_key', process.env.HESABPAY_API_KEY.trim());
}

// Optional owner bootstrap from .env
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD?.trim();
if (adminEmail && adminPassword && adminPassword.length >= 6) {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail) as { id: number } | undefined;
  if (!existing) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(adminPassword, salt, 64).toString('hex');
    const refCode = 'YK' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const res = db
      .prepare(
        `INSERT INTO users (email, name, password_hash, role, referral_code, lang, currency)
         VALUES (?, ?, ?, 'owner', ?, 'fa', 'AFN')`
      )
      .run(adminEmail, process.env.ADMIN_NAME?.trim() || 'Owner', `${salt}:${hash}`, refCode);
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(Number(res.lastInsertRowid));
  }
}

