import { db } from 'sdk';

/**
 * READ-ONLY export of the legacy bot data for the one-time move into the main Gelim database.
 * Driven page by page from scripts/migrate-from-tgcloud.ts:
 *   npx tgcloud run lib/migration_export '{ table: "wallets", after: "", limit: 500 }'
 *   npx tgcloud run lib/migration_export '{ table: "totals" }'     // reconciliation totals
 * Returns { table, rows, next } where `next` is the cursor for the following page (null = done).
 * Never writes anything.
 */
const TABLES = {
  wallets: { key: 'user_id', numeric: true },
  transactions: { key: 'id', numeric: true },
  point_transactions: { key: 'id', numeric: true },
  referrals: { key: 'referred_user_id', numeric: true },
  deposit_requests: { key: 'id', numeric: true },
  payment_receipts: { key: 'receipt_key', numeric: false },
  orders: { key: 'id', numeric: true },
  smm_orders: { key: 'id', numeric: true },
  digital_orders: { key: 'id', numeric: true },
  allowed_users: { key: 'tg_id', numeric: true },
  // Per-user prefs and promo use counters kept in settings.
  user_settings: { key: 'key', numeric: false, from: 'settings', where: "(key LIKE 'user_lang:%' OR key LIKE 'user_currency:%' OR key LIKE 'promo_uses:%' OR key = 'tg_promo_codes')" },
};

export default async function (input = {}) {
  const name = String(input?.table || '');
  if (name === 'totals') return totals();
  const spec = TABLES[name];
  if (!spec) throw new Error(`Unknown table "${name}". One of: totals, ${Object.keys(TABLES).join(', ')}`);
  const limit = Math.max(1, Math.min(1000, Number(input?.limit) || 500));
  const from = spec.from || name;
  const after = input?.after === undefined || input?.after === null || input?.after === '' ? null : input.after;
  const cond = [spec.where, after === null ? null : `${spec.key} > :after`].filter(Boolean).join(' AND ');
  const query = `SELECT * FROM ${from}${cond ? ` WHERE ${cond}` : ''} ORDER BY ${spec.key} LIMIT ${limit}`;
  const params = after === null ? {} : { ':after': spec.numeric ? Number(after) : String(after) };
  const rows = await db.all(query, params);
  const last = rows.length ? rows[rows.length - 1][spec.key] : null;
  return { table: name, rows, next: rows.length === limit ? last : null };
}

async function totals() {
  const one = async (q) => (await db.get(q)) || {};
  const w = await one('SELECT COUNT(*) AS users, COALESCE(SUM(balance_cents),0) AS cents, COALESCE(SUM(points_balance),0) AS points FROM wallets');
  const o = await one('SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN refunded THEN retail_cents ELSE 0 END),0) AS refunded FROM orders');
  const s = await one('SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN refunded THEN retail_cents ELSE 0 END),0) AS refunded FROM smm_orders');
  const d = await one('SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN refunded THEN retail_cents ELSE 0 END),0) AS refunded FROM digital_orders');
  const dep = await one('SELECT COUNT(*) AS n FROM deposit_requests');
  const rec = await one('SELECT COUNT(*) AS n FROM payment_receipts');
  const ref = await one('SELECT COUNT(*) AS n FROM referrals');
  return {
    users: Number(w.users || 0),
    walletCents: Number(w.cents || 0),
    points: Number(w.points || 0),
    orders: Number(o.n || 0),
    ordersRefundedCents: Number(o.refunded || 0),
    smmOrders: Number(s.n || 0),
    smmRefundedCents: Number(s.refunded || 0),
    digitalOrders: Number(d.n || 0),
    digitalRefundedCents: Number(d.refunded || 0),
    deposits: Number(dep.n || 0),
    receipts: Number(rec.n || 0),
    referrals: Number(ref.n || 0),
  };
}
