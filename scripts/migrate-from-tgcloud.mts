/**
 * One-time import of the legacy Telegram bot data (tgcloud DB) into the main Gelim database.
 *
 *   # 1) pull everything from tgcloud into a folder (read-only on the bot side)
 *   npx tsx scripts/migrate-from-tgcloud.mts export --dir migration/tg-export
 *   # 2) import into the main DB (idempotent: safe to re-run; prints a reconciliation report)
 *   DATABASE_PATH=./data/yektap.db npx tsx scripts/migrate-from-tgcloud.mts import --dir migration/tg-export [--dry-run]
 *
 * Rules: users are matched by telegram_id (created as Telegram accounts otherwise); balances and
 * points arrive as ONE `migration_in` ledger line each (= the bot balance); old ledger rows are kept
 * as `legacy_*` history; orders/deposits/receipts/referrals keep their status and provider ids;
 * a provider id that already belongs to another main-DB user aborts the import. Every imported row
 * is recorded in migration_map, so a re-run imports nothing twice.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const TABLES = ['allowed_users', 'user_settings', 'wallets', 'transactions', 'point_transactions', 'referrals', 'deposit_requests', 'payment_receipts', 'orders', 'smm_orders', 'digital_orders'] as const;
type Row = Record<string, any>;

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (name: string, def?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const flag = (name: string) => args.includes(`--${name}`);
const dir = path.resolve(opt('dir', 'migration/tg-export')!);

/** Extracts the JSON result from `tgcloud run` output (logs may precede it). */
function parseRunOutput(out: string): any {
  const start = out.search(/[{[]/);
  for (let i = start; i >= 0 && i < out.length; i = out.slice(i + 1).search(/[{[]/) + i + 1) {
    try {
      return JSON.parse(out.slice(i));
    } catch {
      /* try JSON5-ish / trailing logs below */
    }
    const end = out.lastIndexOf(out[i] === '{' ? '}' : ']');
    try {
      return JSON.parse(out.slice(i, end + 1));
    } catch {
      /* keep scanning */
    }
    if (out.slice(i + 1).search(/[{[]/) < 0) break;
  }
  throw new Error(`Could not parse tgcloud output:\n${out.slice(0, 500)}`);
}

function tgRun(input: Record<string, unknown>) {
  const out = execFileSync('npx', ['tgcloud', 'run', 'lib/migration_export', JSON.stringify(input)], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return parseRunOutput(out);
}

async function doExport() {
  fs.mkdirSync(dir, { recursive: true });
  for (const table of TABLES) {
    const rows: Row[] = [];
    let after: unknown = '';
    for (let page = 0; ; page++) {
      const res = tgRun({ table, after, limit: 500 });
      rows.push(...(res.rows || []));
      process.stdout.write(`\r${table}: ${rows.length} rows`);
      if (res.next === null || res.next === undefined) break;
      after = res.next;
    }
    fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(rows));
    process.stdout.write('\n');
  }
  fs.writeFileSync(path.join(dir, 'totals.json'), JSON.stringify(tgRun({ table: 'totals' }), null, 2));
  console.log(`Export written to ${dir}`);
}

async function doImport() {
  const dryRun = flag('dry-run');
  const { db } = await import('../server/db/index.ts');
  const { hashPassword, generateReferralCode } = await import('../server/lib/auth.ts');
  const load = (t: string): Row[] => {
    const f = path.join(dir, `${t}.json`);
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  };
  const data = Object.fromEntries(TABLES.map((t) => [t, load(t)])) as Record<(typeof TABLES)[number], Row[]>;
  const totals = JSON.parse(fs.readFileSync(path.join(dir, 'totals.json'), 'utf8'));

  const ts = (v: unknown) => {
    // tgcloud timestamps are unix seconds (or ms / ISO strings depending on the driver).
    if (v === null || v === undefined || v === '') return Math.floor(Date.now() / 1000);
    const n = Number(v);
    if (Number.isFinite(n)) return n > 1e12 ? Math.floor(n / 1000) : Math.floor(n);
    const d = Date.parse(String(v));
    return Number.isFinite(d) ? Math.floor(d / 1000) : Math.floor(Date.now() / 1000);
  };
  const bool = (v: unknown) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
  const mapped = (source: string, id: unknown) =>
    (db.prepare('SELECT target_id FROM migration_map WHERE source = ? AND source_id = ?').get(source, String(id)) as { target_id: string } | undefined)?.target_id ?? null;
  const remember = (source: string, id: unknown, target: unknown) =>
    db.prepare('INSERT OR IGNORE INTO migration_map (source, source_id, target_id) VALUES (?, ?, ?)').run(source, String(id), String(target));

  const settings = new Map(data.user_settings.map((r) => [String(r.key), String(r.value)]));
  const blocked = new Set(data.allowed_users.filter((r) => r.role === 'blocked').map((r) => Number(r.tg_id)));

  // Every Telegram id that owns anything.
  const tgIds = new Set<number>();
  for (const t of ['wallets', 'transactions', 'point_transactions', 'deposit_requests', 'orders', 'smm_orders', 'digital_orders'] as const) {
    for (const r of data[t]) tgIds.add(Number(r.user_id));
  }
  for (const r of data.referrals) {
    tgIds.add(Number(r.referred_user_id));
    tgIds.add(Number(r.referrer_user_id));
  }
  tgIds.delete(0);
  tgIds.delete(NaN);

  const report = { usersCreated: 0, usersMatched: 0, walletCents: 0, points: 0, orders: 0, smmOrders: 0, digitalOrders: 0, deposits: 0, receipts: 0, referrals: 0, promoRedemptions: 0, skipped: 0 };
  const collisions: string[] = [];

  const userFor = (tgId: number): number => {
    const m = mapped('tg_user', tgId);
    if (m) return Number(m);
    const existing = db.prepare('SELECT id, merged_into FROM users WHERE telegram_id = ?').get(tgId) as { id: number; merged_into: number | null } | undefined;
    let uid: number;
    if (existing) {
      uid = Number(existing.merged_into || existing.id);
      report.usersMatched++;
    } else {
      const lang = (settings.get(`user_lang:${tgId}`) || 'en').slice(0, 2);
      const cur = /^AF/i.test(settings.get(`user_currency:${tgId}`) || '') ? 'AFN' : 'USD';
      uid = Number(
        db
          .prepare(
            `INSERT INTO users (name, password_hash, role, status, referral_code, lang, currency, telegram_id, auth_kind)
             VALUES (?, ?, 'user', ?, ?, ?, ?, ?, 'telegram')`,
          )
          .run(`Telegram ${tgId}`, hashPassword(crypto.randomBytes(24).toString('hex')), blocked.has(tgId) ? 'blocked' : 'active', generateReferralCode(), ['fa', 'en', 'ar', 'ru', 'tr'].includes(lang) ? lang : 'en', cur, tgId).lastInsertRowid,
      );
      report.usersCreated++;
    }
    db.prepare('INSERT OR IGNORE INTO wallets (user_id) VALUES (?)').run(uid);
    remember('tg_user', tgId, uid);
    return uid;
  };

  const ledger = (table: 'transactions' | 'point_transactions', uid: number, type: string, amount: number, ref: string, note: string, created?: number) => {
    const col = table === 'transactions' ? ['amount_cents', 'balance_after_cents', 'balance_cents'] : ['amount_points', 'balance_after_points', 'points_balance'];
    const bal = Number((db.prepare(`SELECT ${col[2]} b FROM wallets WHERE user_id = ?`).get(uid) as { b: number }).b);
    db.prepare(`INSERT INTO ${table} (user_id, type, ${col[0]}, ${col[1]}, reference_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      uid, type, amount, bal, ref, note, created ?? Math.floor(Date.now() / 1000),
    );
  };

  const runAll = () => {
    for (const tgId of tgIds) userFor(tgId);

    // Balances: one migration line each.
    for (const w of data.wallets) {
      const tgId = Number(w.user_id);
      if (mapped('wallet', tgId)) continue;
      const uid = userFor(tgId);
      const cents = Math.max(0, Number(w.balance_cents || 0));
      const pts = Math.max(0, Number(w.points_balance || 0));
      db.prepare(
        `UPDATE wallets SET balance_cents = balance_cents + ?, points_balance = points_balance + ?,
           total_deposited_cents = total_deposited_cents + ?, total_spent_cents = total_spent_cents + ?,
           total_points_earned = total_points_earned + ?, total_points_spent = total_points_spent + ?, updated_at = unixepoch()
         WHERE user_id = ?`,
      ).run(cents, pts, Number(w.total_deposited_cents || 0), Number(w.total_spent_cents || 0), Number(w.total_points_earned || 0), Number(w.total_points_spent || 0), uid);
      if (cents > 0) ledger('transactions', uid, 'migration_in', cents, `tg_wallet:${tgId}`, 'Balance moved from the Telegram bot');
      if (pts > 0) ledger('point_transactions', uid, 'migration_in', pts, `tg_wallet:${tgId}`, 'Points moved from the Telegram bot');
      remember('wallet', tgId, uid);
      report.walletCents += cents;
      report.points += pts;
    }

    // History (informational; prefixed so revenue/ledger reports never count it twice).
    for (const t of data.transactions) {
      if (mapped('tx', t.id)) continue;
      const uid = userFor(Number(t.user_id));
      const r = db.prepare('INSERT INTO transactions (user_id, type, amount_cents, balance_after_cents, reference_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        uid, `legacy_${t.type}`, Number(t.amount_cents), Number(t.balance_after_cents), t.reference_id ?? null, t.note ?? null, ts(t.created_at),
      );
      remember('tx', t.id, r.lastInsertRowid);
    }
    for (const t of data.point_transactions) {
      if (mapped('ptx', t.id)) continue;
      const uid = userFor(Number(t.user_id));
      const r = db.prepare('INSERT INTO point_transactions (user_id, type, amount_points, balance_after_points, reference_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        uid, `legacy_${t.type}`, Number(t.amount_points), Number(t.balance_after_points), t.reference_id ?? null, t.note ?? null, ts(t.created_at),
      );
      remember('ptx', t.id, r.lastInsertRowid);
    }

    // Orders keep provider ids; a provider id owned by someone else is a hard stop.
    const copyOrder = (kind: 'orders' | 'smm_orders' | 'digital_orders', keyCol: string, r: Row, cols: Record<string, unknown>) => {
      const src = `${kind}`;
      if (mapped(src, r.id)) return;
      const uid = userFor(Number(r.user_id));
      const clash = db.prepare(`SELECT id, user_id FROM ${kind} WHERE ${keyCol} = ?`).get(String(r[keyCol])) as { id: number; user_id: number } | undefined;
      if (clash) {
        if (Number(clash.user_id) === uid) {
          remember(src, r.id, clash.id);
          report.skipped++;
          return;
        }
        collisions.push(`${kind}.${keyCol}=${r[keyCol]} (bot user ${r.user_id}) already belongs to main user #${clash.user_id}`);
        return;
      }
      const all = { ...cols, user_id: uid, source: 'bot_legacy', created_at: ts(r.created_at) };
      const keys = Object.keys(all);
      const res = db.prepare(`INSERT INTO ${kind} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...(Object.values(all) as any[]));
      remember(src, r.id, res.lastInsertRowid);
      report[kind === 'orders' ? 'orders' : kind === 'smm_orders' ? 'smmOrders' : 'digitalOrders']++;
    };
    for (const r of data.orders) {
      copyOrder('orders', 'activation_id', r, {
        activation_id: String(r.activation_id), phone_number: String(r.phone_number), service_code: String(r.service_code), country_id: String(r.country_id),
        status: r.status || 'COMPLETE', sms_code: r.sms_code ?? null, wholesale_cents: Number(r.wholesale_cents || 0), retail_cents: Number(r.retail_cents || 0),
        commission_cents: Number(r.commission_cents || 0), payment_method: r.payment_method || 'wallet', points_spent: Number(r.points_spent || 0), refunded: bool(r.refunded),
      });
    }
    for (const r of data.smm_orders) {
      copyOrder('smm_orders', 'provider_order_id', r, {
        provider_order_id: String(r.provider_order_id), service_id: Number(r.service_id), service_name_en: String(r.service_name_en || ''), service_name_fa: r.service_name_fa ?? null,
        category_en: r.category_en ?? null, category_fa: r.category_fa ?? null, link: String(r.link || ''), quantity: Number(r.quantity || 0), status: r.status || 'Pending',
        start_count: r.start_count ?? null, remains: r.remains ?? null, wholesale_cents: Number(r.wholesale_cents || 0), retail_cents: Number(r.retail_cents || 0),
        commission_cents: Number(r.commission_cents || 0), payment_method: r.payment_method || 'wallet', points_spent: Number(r.points_spent || 0), refunded: bool(r.refunded),
        refill_allowed: bool(r.refill_allowed), cancel_allowed: bool(r.cancel_allowed), vendor_id: 'prosmm',
      });
    }
    for (const r of data.digital_orders) {
      copyOrder('digital_orders', 'provider_order_id', r, {
        provider_order_id: String(r.provider_order_id), product_id: String(r.product_id), product_name: String(r.product_name || ''), product_image: r.product_image ?? null,
        quantity: Number(r.quantity || 1), status: r.status || 'pending', delivery_type: r.delivery_type || 'instant', requires_email_activation: bool(r.requires_email_activation),
        activation_emails: r.activation_emails ?? null, delivered_keys: r.delivered_keys ?? null, activation_instructions: r.activation_instructions ?? null,
        wholesale_cents: Number(r.wholesale_cents || 0), retail_cents: Number(r.retail_cents || 0), commission_cents: Number(r.commission_cents || 0),
        payment_method: r.payment_method || 'wallet', points_spent: Number(r.points_spent || 0), refunded: bool(r.refunded),
      });
    }

    for (const d of data.deposit_requests) {
      if (mapped('deposit', d.id)) continue;
      const uid = userFor(Number(d.user_id));
      const status = ['pending', 'review', 'approved', 'rejected', 'expired'].includes(d.status) ? d.status : 'rejected';
      const r = db.prepare(
        `INSERT INTO deposit_requests (user_id, amount_cents, method, proof_text, tx_id, target_service, target_country, auto_verified, expires_at, status, created_at, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'bot_legacy')`,
      ).run(uid, Number(d.amount_cents || 0), String(d.method || 'crypto'), d.proof_text ?? null, d.tx_id ?? null, d.target_service ?? null, d.target_country ?? null, bool(d.auto_verified), d.expires_at ? ts(d.expires_at) : null, status, ts(d.created_at));
      remember('deposit', d.id, r.lastInsertRowid);
      report.deposits++;
    }

    // Receipts: payments become receipts (never re-creditable); promo claims become redemptions.
    const promoDefs: Array<Record<string, any>> = (() => {
      try {
        return JSON.parse(settings.get('tg_promo_codes') || '[]');
      } catch {
        return [];
      }
    })();
    const promoIdFor = (code: string): number | null => {
      const ex = db.prepare('SELECT id FROM promo_codes WHERE code = ?').get(code) as { id: number } | undefined;
      if (ex) return ex.id;
      const def = promoDefs.find((p) => String(p.code || '').toUpperCase() === code);
      if (!def) return null;
      const isPoints = def.rewardType === 'points' || def.type === 'points';
      const value = Math.max(1, Math.round(Number(def.rewardValue ?? def.value ?? def.amountCents ?? def.points ?? 1)));
      return Number(
        db.prepare("INSERT INTO promo_codes (code, title_en, title_fa, reward_type, reward_value, max_uses, active) VALUES (?, ?, ?, ?, ?, ?, 0)").run(
          code, String(def.titleEn || def.title || code), String(def.titleFa || def.title || code), isPoints ? 'points' : 'wallet', value, Math.max(1, Number(def.maxUses || 100)),
        ).lastInsertRowid,
      );
    };
    for (const rc of data.payment_receipts) {
      const key = String(rc.receipt_key);
      if (mapped('receipt', key)) continue;
      if (rc.provider === 'promo') {
        const m = /^promo:([^:]+):(\d+)$/.exec(key);
        const pid = m ? promoIdFor(m[1].toUpperCase()) : null;
        if (m && pid) {
          const ins = db.prepare('INSERT OR IGNORE INTO promo_redemptions (promo_id, user_id, created_at) VALUES (?, ?, ?)').run(pid, userFor(Number(m[2])), ts(rc.created_at));
          if (ins.changes) {
            db.prepare('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?').run(pid);
            report.promoRedemptions++;
          }
        }
      } else {
        db.prepare(
          "INSERT OR IGNORE INTO payment_receipts (key, provider, external_id, user_id, amount_cents, status, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, '{\"legacy\":true}', ?)",
        ).run(key, String(rc.provider), String(rc.external_id), userFor(Number(rc.user_id)), Number(rc.amount_cents || 0), rc.status === 'credited' ? 'credited' : 'claimed', ts(rc.created_at));
        report.receipts++;
      }
      remember('receipt', key, key);
    }

    for (const r of data.referrals) {
      const k = `${r.referred_user_id}`;
      if (mapped('referral', k)) continue;
      const referred = userFor(Number(r.referred_user_id));
      const referrer = userFor(Number(r.referrer_user_id));
      if (referred !== referrer) {
        const ins = db.prepare('INSERT OR IGNORE INTO referrals (referred_user_id, referrer_user_id, points_awarded, welcome_bonus_points, created_at) VALUES (?, ?, ?, ?, ?)').run(
          referred, referrer, Number(r.points_awarded || 0), Number(r.welcome_bonus_points || 0), ts(r.created_at),
        );
        if (ins.changes) {
          db.prepare('UPDATE users SET referred_by = COALESCE(referred_by, ?) WHERE id = ?').run(referrer, referred);
          report.referrals++;
        }
      }
      remember('referral', k, referred);
    }

    if (collisions.length) throw new Error(`Provider id collisions — nothing was imported:\n  ${collisions.join('\n  ')}`);
    if (dryRun) throw new Error('__DRY_RUN__');
  };

  db.exec('BEGIN IMMEDIATE');
  try {
    runAll();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    if ((err as Error).message !== '__DRY_RUN__') throw err;
    console.log('(dry run — rolled back)');
  }

  // Reconciliation: what the main DB now holds for bot-imported users vs the bot's own totals.
  const imported = db
    .prepare(
      `SELECT COUNT(DISTINCT m.target_id) users,
              COALESCE((SELECT SUM(amount_cents) FROM transactions WHERE type = 'migration_in'), 0) cents,
              COALESCE((SELECT SUM(amount_points) FROM point_transactions WHERE type = 'migration_in'), 0) points
       FROM migration_map m WHERE m.source = 'tg_user'`,
    )
    .get() as { users: number; cents: number; points: number };
  const count = (src: string) => Number((db.prepare('SELECT COUNT(*) n FROM migration_map WHERE source = ?').get(src) as { n: number }).n);
  const lines: Array<[string, number, number]> = [
    ['wallet cents', Number(totals.walletCents), dryRun ? report.walletCents : Number(imported.cents)],
    ['points', Number(totals.points), dryRun ? report.points : Number(imported.points)],
    ['wallet users', Number(totals.users), dryRun ? data.wallets.length : count('wallet')],
    ['number orders', Number(totals.orders), dryRun ? report.orders + report.skipped : count('orders')],
    ['smm orders', Number(totals.smmOrders), dryRun ? report.smmOrders : count('smm_orders')],
    ['digital orders', Number(totals.digitalOrders), dryRun ? report.digitalOrders : count('digital_orders')],
    ['deposits', Number(totals.deposits), dryRun ? report.deposits : count('deposit')],
    ['receipts (incl. promo)', Number(totals.receipts), dryRun ? data.payment_receipts.length : count('receipt')],
    ['referrals', Number(totals.referrals), dryRun ? data.referrals.length : count('referral')],
  ];
  console.log('\nThis run:', report);
  console.log('\nReconciliation (bot → main):');
  let bad = 0;
  for (const [name, bot, main] of lines) {
    const diff = main - bot;
    if (diff !== 0) bad++;
    console.log(`  ${diff === 0 ? '✓' : '✗'} ${name.padEnd(24)} bot=${bot}  main=${main}  diff=${diff}`);
  }
  console.log(bad ? `\n${bad} line(s) differ — do NOT cut over.` : '\nAll totals reconcile.');
  process.exit(bad ? 1 : 0);
}

if (cmd === 'export') await doExport();
else if (cmd === 'import') await doImport();
else {
  console.log('Usage: migrate-from-tgcloud.mts export|import --dir <folder> [--dry-run]');
  process.exit(1);
}
