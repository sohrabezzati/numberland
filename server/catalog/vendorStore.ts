import { db } from '../db/index.js';
import { getSetting } from '../lib/store.js';
import { decryptSecret, encryptSecret } from '../lib/secrets.js';
import type { VendorRow } from './types.js';

function parseJson<T>(raw: unknown, fallback: T): T {
  try {
    return raw ? (JSON.parse(String(raw)) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mapVendor(r: Record<string, unknown>): VendorRow {
  const config = parseJson<Record<string, unknown>>(r.config_json, {});
  return {
    id: String(r.id),
    kind: String(r.kind) as VendorRow['kind'],
    adapter: String(r.adapter),
    name: String(r.name),
    enabled: Boolean(r.enabled),
    baseUrl: r.base_url ? String(r.base_url) : null,
    config,
    markupPercent: r.markup_percent === null || r.markup_percent === undefined ? null : Number(r.markup_percent),
    publishMode: r.publish_mode === 'review' ? 'review' : 'auto',
    syncIntervalSec: r.sync_interval_sec ? Number(r.sync_interval_sec) : null,
    lastSyncAt: r.last_sync_at ? Number(r.last_sync_at) : null,
    lastStatus: r.last_status ? String(r.last_status) : null,
    hasApiKey: Boolean(resolveApiKey(r, config)),
  };
}

/** Built-in vendors reuse the existing settings keys (shared with purchase routes); custom ones store their own. */
function resolveApiKey(r: Record<string, unknown>, config: Record<string, unknown>): string {
  if (r.api_key_enc) {
    try {
      return decryptSecret(String(r.api_key_enc));
    } catch {
      return '';
    }
  }
  const settingKey = typeof config.apiKeySetting === 'string' ? config.apiKeySetting : '';
  return settingKey ? getSetting(settingKey) || '' : '';
}

export function listVendors(): VendorRow[] {
  return (db.prepare('SELECT * FROM vendors ORDER BY sort_order, id').all() as Record<string, unknown>[]).map(mapVendor);
}

export function getVendor(id: string): VendorRow | null {
  const r = db.prepare('SELECT * FROM vendors WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return r ? mapVendor(r) : null;
}

export function getVendorSecrets(id: string): { apiKey: string; baseUrl: string | null } {
  const r = db.prepare('SELECT * FROM vendors WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!r) return { apiKey: '', baseUrl: null };
  const config = parseJson<Record<string, unknown>>(r.config_json, {});
  const baseFromSetting = typeof config.baseUrlSetting === 'string' ? getSetting(config.baseUrlSetting) : null;
  return { apiKey: resolveApiKey(r, config), baseUrl: (r.base_url ? String(r.base_url) : null) || baseFromSetting || null };
}

/** Stores a custom vendor's key encrypted. Built-in vendors keep using their settings key. */
export function setVendorApiKey(id: string, apiKey: string) {
  const v = getVendor(id);
  if (!v) return;
  const settingKey = typeof v.config.apiKeySetting === 'string' ? v.config.apiKeySetting : '';
  if (settingKey) {
    // Route through settings so purchase code sees the same key.
    db.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, unixepoch())
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = unixepoch()`,
    ).run(settingKey, encryptSecret(apiKey));
    return;
  }
  db.prepare('UPDATE vendors SET api_key_enc = ?, updated_at = unixepoch() WHERE id = ?').run(apiKey ? encryptSecret(apiKey) : null, id);
}

export function markVendorSync(id: string, status: string) {
  db.prepare('UPDATE vendors SET last_sync_at = unixepoch(), last_status = ?, updated_at = unixepoch() WHERE id = ?').run(status, id);
}
