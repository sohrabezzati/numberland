import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Secrets at rest: AES-256-GCM. Values are stored as `enc:v1:<iv>:<tag>:<ciphertext>` (base64url).
 * Key source, in order:
 *   1. SECRETS_KEY env (32 bytes as base64/base64url or 64 hex chars) — use this in production.
 *   2. A key file generated next to the database (`.secrets_key`, mode 0600), so dev and
 *      single-box installs keep working. It lives in the data volume: back it up with the DB.
 */
const PREFIX = 'enc:v1:';

/** Settings keys that must never be stored or returned in plaintext. */
export const SECRET_SETTING_KEYS = new Set([
  'provider_api_key',
  'prosmm_api_key',
  'prodseller_api_key',
  'hesabpay_api_key',
  'binance_api_key',
  'binance_api_secret',
  'gemini_api_key',
  'catalog_export_token',
  'telegram_bot_token',
  'bot_api_token',
]);

let cachedKey: Buffer | null = null;

function parseKey(raw: string): Buffer | null {
  const v = raw.trim();
  if (/^[0-9a-f]{64}$/i.test(v)) return Buffer.from(v, 'hex');
  try {
    const b = Buffer.from(v.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    return b.length === 32 ? b : null;
  } catch {
    return null;
  }
}

function loadKey(): Buffer {
  if (cachedKey) return cachedKey;
  const fromEnv = process.env.SECRETS_KEY ? parseKey(process.env.SECRETS_KEY) : null;
  if (process.env.SECRETS_KEY && !fromEnv) {
    throw new Error('SECRETS_KEY must be 32 bytes (64 hex chars or base64). Generate one with: openssl rand -base64 32');
  }
  if (fromEnv) return (cachedKey = fromEnv);

  const dbPath = path.resolve(process.env.DATABASE_PATH || './data/yektap.db');
  const keyFile = path.join(path.dirname(dbPath), '.secrets_key');
  if (fs.existsSync(keyFile)) {
    const k = parseKey(fs.readFileSync(keyFile, 'utf8'));
    if (!k) throw new Error(`Corrupt secrets key file: ${keyFile}`);
    return (cachedKey = k);
  }
  const k = crypto.randomBytes(32);
  fs.mkdirSync(path.dirname(keyFile), { recursive: true });
  fs.writeFileSync(keyFile, k.toString('base64'), { mode: 0o600 });
  console.warn(`[secrets] SECRETS_KEY not set — generated ${keyFile}. Set SECRETS_KEY in production and back up the key.`);
  return (cachedKey = k);
}

export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', loadKey(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + [iv, tag, ct].map((b) => b.toString('base64url')).join(':');
}

export function decryptSecret(stored: string): string {
  if (!isEncrypted(stored)) return stored;
  const [ivB, tagB, ctB] = stored.slice(PREFIX.length).split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', loadKey(), Buffer.from(ivB, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagB, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(ctB, 'base64url')), decipher.final()]).toString('utf8');
}

/** `••••a1b2` — enough to recognise which key is stored, never enough to use it. */
export function maskSecret(plain: string | null | undefined): string {
  const v = String(plain || '');
  if (!v) return '';
  return '••••' + (v.length > 8 ? v.slice(-4) : '');
}
