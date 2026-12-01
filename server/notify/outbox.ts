import { db } from '../db/index.js';
import { onNotification } from '../lib/store.js';
import { isStopping, onStop, track } from '../lib/lifecycle.js';
import { acquireLock, releaseLock } from '../lib/jobLock.js';
import { BotApiError, botApi, getBotToken } from '../lib/telegram.js';

/**
 * Telegram push channel. Every in-app notification for a user with a linked Telegram account is
 * queued here and delivered by a small worker (≈20 msg/s, retries with backoff, honours
 * retry_after, stops for users who blocked the bot). The DB notification is always the source
 * of truth; Telegram delivery is best-effort.
 */
const TICK_MS = 2_000;
const BATCH = 40;
const MAX_ATTEMPTS = 6;

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function miniAppUrl(path = '/panel'): string | null {
  const base = (process.env.MINIAPP_URL || process.env.PUBLIC_URL || '').replace(/\/+$/, '');
  return /^https:\/\//.test(base) ? `${base}${path.startsWith('/') ? path : `/${path}`}` : null;
}

function chatFor(userId: number): { chatId: number; lang: string } | null {
  const r = db.prepare('SELECT telegram_id, tg_bot_blocked, tg_notify, lang, status FROM users WHERE id = ?').get(userId) as
    | { telegram_id: number | null; tg_bot_blocked: number; tg_notify: number; lang: string; status: string }
    | undefined;
  if (!r?.telegram_id || r.tg_bot_blocked || !r.tg_notify || r.status !== 'active') return null;
  return { chatId: Number(r.telegram_id), lang: r.lang || 'fa' };
}

export function enqueueTelegram(opts: { userId?: number | null; chatId: number; html: string; buttons?: Array<Array<Record<string, unknown>>> }) {
  db.prepare('INSERT INTO telegram_outbox (user_id, chat_id, text_html, buttons_json) VALUES (?, ?, ?, ?)').run(
    opts.userId ?? null,
    opts.chatId,
    opts.html.slice(0, 4000),
    opts.buttons ? JSON.stringify(opts.buttons) : null,
  );
}

function openButton(lang: string, path?: string) {
  const url = miniAppUrl(path || '/panel');
  if (!url) return undefined;
  const label = ({ fa: 'باز کردن گلیم', ar: 'فتح گليم', ru: 'Открыть Gelim', tr: "Gelim'i aç" } as Record<string, string>)[lang] || 'Open Gelim';
  return [[{ text: label, web_app: { url } }]];
}

// In-app notification → Telegram copy (Persian for fa, English otherwise; the table stores fa/en).
onNotification((n) => {
  if (!getBotToken()) return;
  const chat = chatFor(n.userId);
  if (!chat) return;
  const fa = chat.lang === 'fa';
  const title = fa ? n.titleFa : n.titleEn;
  const body = fa ? n.bodyFa : n.bodyEn;
  enqueueTelegram({ userId: n.userId, chatId: chat.chatId, html: `<b>${escapeHtml(title)}</b>\n${escapeHtml(body)}`, buttons: openButton(chat.lang, n.link) });
});

/** Plain alert to every owner/admin who linked Telegram (no actions — decisions happen in the admin). */
export function alertAdmins(text: string) {
  if (!getBotToken()) return;
  const admins = db.prepare("SELECT id, telegram_id FROM users WHERE role IN ('owner','admin') AND status = 'active' AND telegram_id IS NOT NULL AND tg_bot_blocked = 0").all() as {
    id: number;
    telegram_id: number;
  }[];
  const origin = (process.env.ADMIN_ORIGIN || '').replace(/\/$/, '');
  for (const a of admins) {
    enqueueTelegram({
      userId: a.id,
      chatId: Number(a.telegram_id),
      html: `🛡 ${escapeHtml(text)}`,
      buttons: /^https:\/\//.test(origin) ? [[{ text: 'Admin', url: origin }]] : undefined,
    });
  }
}

const throttle = new Map<string, number>();
/** alertAdmins at most once per `key` per window (e.g. a vendor failing every 5 minutes). */
export function alertAdminsThrottled(key: string, text: string, windowMs = 6 * 3600_000) {
  const last = throttle.get(key) || 0;
  if (Date.now() - last < windowMs) return;
  throttle.set(key, Date.now());
  alertAdmins(text);
}

/** Queues a Telegram copy of a broadcast for every linked, reachable user. */
export function broadcastTelegram(titleFa: string, bodyFa: string, titleEn: string, bodyEn: string): number {
  const rows = db.prepare("SELECT id, telegram_id, lang FROM users WHERE status = 'active' AND telegram_id IS NOT NULL AND tg_bot_blocked = 0 AND tg_notify = 1").all() as {
    id: number;
    telegram_id: number;
    lang: string;
  }[];
  const ins = db.prepare('INSERT INTO telegram_outbox (user_id, chat_id, text_html, buttons_json) VALUES (?, ?, ?, ?)');
  for (let i = 0; i < rows.length; i += 500) {
    db.exec('BEGIN');
    try {
      for (const r of rows.slice(i, i + 500)) {
        const fa = r.lang === 'fa';
        const btn = openButton(r.lang);
        ins.run(r.id, Number(r.telegram_id), `<b>${escapeHtml(fa ? titleFa : titleEn)}</b>\n${escapeHtml(fa ? bodyFa : bodyEn)}`, btn ? JSON.stringify(btn) : null);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  return rows.length;
}

// ---------------- worker ----------------

const BACKOFF = [5, 30, 120, 600, 3600];

async function deliver(row: { id: number; user_id: number | null; chat_id: number; text_html: string; buttons_json: string | null; attempts: number }) {
  try {
    await botApi('sendMessage', {
      chat_id: row.chat_id,
      text: row.text_html,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      ...(row.buttons_json ? { reply_markup: { inline_keyboard: JSON.parse(row.buttons_json) } } : {}),
    });
    db.prepare("UPDATE telegram_outbox SET status = 'sent', sent_at = unixepoch(), attempts = attempts + 1 WHERE id = ?").run(row.id);
  } catch (err) {
    const e = err as BotApiError;
    const attempts = row.attempts + 1;
    if (e.code === 403 || /blocked by the user|user is deactivated|chat not found/i.test(e.message)) {
      db.prepare("UPDATE telegram_outbox SET status = 'skipped', attempts = ?, last_error = ? WHERE id = ?").run(attempts, e.message.slice(0, 300), row.id);
      if (row.user_id) db.prepare('UPDATE users SET tg_bot_blocked = 1 WHERE id = ?').run(row.user_id);
      return;
    }
    if (e.code === 400 && !/too many|retry/i.test(e.message)) {
      db.prepare("UPDATE telegram_outbox SET status = 'failed', attempts = ?, last_error = ? WHERE id = ?").run(attempts, e.message.slice(0, 300), row.id);
      return;
    }
    const wait = e.retryAfter ?? BACKOFF[Math.min(attempts - 1, BACKOFF.length - 1)];
    db.prepare('UPDATE telegram_outbox SET status = ?, attempts = ?, last_error = ?, next_attempt_at = unixepoch() + ? WHERE id = ?').run(
      attempts >= MAX_ATTEMPTS ? 'failed' : 'queued',
      attempts,
      e.message.slice(0, 300),
      wait,
      row.id,
    );
    if (e.code === 429) throw err; // global flood control: stop this tick
  }
}

export async function runOutboxPass(): Promise<{ sent: number; failed: number }> {
  if (!getBotToken()) return { sent: 0, failed: 0 };
  if (!acquireLock('telegram_outbox', 60)) return { sent: 0, failed: 0 };
  let sent = 0;
  let failed = 0;
  try {
    const rows = db
      .prepare("SELECT * FROM telegram_outbox WHERE status = 'queued' AND next_attempt_at <= unixepoch() ORDER BY id LIMIT ?")
      .all(BATCH) as unknown as Array<{ id: number; user_id: number | null; chat_id: number; text_html: string; buttons_json: string | null; attempts: number }>;
    for (const r of rows) {
      if (isStopping()) break;
      try {
        await deliver(r);
        sent++;
      } catch {
        failed++;
        break;
      }
      await new Promise((res) => setTimeout(res, 50)); // ≈20 msg/s, under Telegram's 30/s
    }
  } finally {
    releaseLock('telegram_outbox');
  }
  return { sent, failed };
}

let timer: ReturnType<typeof setTimeout> | null = null;
export function startOutboxWorker() {
  if (timer) return;
  const loop = async () => {
    timer = null;
    if (isStopping()) return;
    await track(runOutboxPass()).catch((e) => console.error('[outbox]', e));
    if (!isStopping()) timer = setTimeout(loop, TICK_MS);
  };
  timer = setTimeout(loop, 5_000);
  onStop(() => {
    if (timer) clearTimeout(timer);
    timer = null;
  });
}
