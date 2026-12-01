import { db } from '../db/index.js';
import { SECRET_SETTING_KEYS, maskSecret } from './secrets.js';

const SECRET_FIELD = /(api_?key|secret|token|password|totp)/i;

/** Deep-copies a value with anything secret-looking masked, so the audit log never stores keys. */
function redact(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redact);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SECRET_SETTING_KEYS.has(k) || SECRET_FIELD.test(k) ? (typeof v === 'string' && v ? maskSecret(v) : v ? '••••' : v) : redact(v);
  }
  return out;
}

/** Records a privileged action. Never throws: auditing must not break the action it records. */
export function audit(entry: {
  actorUserId: number | null;
  action: string;
  targetType?: string;
  targetId?: string | number;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
}) {
  try {
    db.prepare(
      `INSERT INTO audit_log (actor_user_id, action, target_type, target_id, before_json, after_json, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      entry.actorUserId,
      entry.action,
      entry.targetType ?? null,
      entry.targetId === undefined ? null : String(entry.targetId),
      entry.before === undefined ? null : JSON.stringify(redact(entry.before)),
      entry.after === undefined ? null : JSON.stringify(redact(entry.after)),
      entry.ip ?? null,
    );
  } catch (err) {
    console.error('[audit] failed to record', entry.action, err);
  }
}
