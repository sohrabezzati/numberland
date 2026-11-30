import { useState, useRef, useEffect } from 'preact/hooks';
import { useStore } from '../state/store';
import { api } from '../api/client';
import { BellIcon, CheckIcon, InboxIcon } from './Icons';
import { L, pickFaEn } from '../i18n';
import { haptic } from '../telegram';
import type { LangCode } from '../types';

/** createdAt may arrive in seconds or milliseconds. */
function toMs(ts: number): number {
  const n = Number(ts || 0);
  return n > 0 && n < 1e12 ? n * 1000 : n;
}

/** "Just now" / "5 min ago" / "Yesterday" / "12 Mar" — Latin digits, matching the rest of the UI. */
export function relativeTime(ts: number, lang: LangCode, now = Date.now()): string {
  const ms = toMs(ts);
  if (!ms) return '';
  const diffSec = Math.round((ms - now) / 1000);
  const abs = Math.abs(diffSec);
  const locale = `${lang}-u-nu-latn`;
  try {
    if (abs < 45) return L(lang, { fa: 'همین حالا', en: 'Just now', ar: 'الآن', ru: 'Только что', tr: 'Az önce' });
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
    if (abs < 3600) return rtf.format(Math.round(diffSec / 60), 'minute');
    if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), 'hour');
    if (abs < 7 * 86400) return rtf.format(Math.round(diffSec / 86400), 'day');
    const sameYear = new Date(ms).getFullYear() === new Date(now).getFullYear();
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' }).format(ms);
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

function absoluteTime(ts: number, lang: LangCode): string {
  const ms = toMs(ts);
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat(`${lang}-u-nu-latn`, { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
  } catch {
    return new Date(ms).toISOString();
  }
}

export function NotificationsPopover() {
  const { bootstrap, lang, refreshBootstrap } = useStore();
  const [open, setOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const items = bootstrap?.notifications || [];
  const unread = items.filter((n) => !n.isRead).length;
  const title = L(lang, { fa: 'اعلان‌ها', en: 'Notifications', ar: 'الإشعارات', ru: 'Уведомления', tr: 'Bildirimler' });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    setOpen((v) => {
      if (!v) haptic('light');
      return !v;
    });
  };

  const markRead = async () => {
    setMarking(true);
    haptic('soft');
    await api.post('/api/notifications/read').catch(() => {});
    await refreshBootstrap();
    setMarking(false);
  };

  const unreadLabel =
    unread > 0
      ? L(lang, {
          fa: `${unread} اعلان خوانده‌نشده`,
          en: `${unread} unread`,
          ar: `${unread} غير مقروءة`,
          ru: `Непрочитанных: ${unread}`,
          tr: `${unread} okunmamış`,
        })
      : '';

  return (
    <div ref={wrapRef} class="notif-wrap">
      <button
        ref={btnRef}
        type="button"
        class={`icon-btn ${open ? 'active' : ''}`}
        aria-label={unread > 0 ? `${title} · ${unreadLabel}` : title}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggle}
      >
        <BellIcon size={17} />
        {unread > 0 && (
          <span class="badge-count" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div class="notif-popover" role="dialog" aria-label={title}>
          <div class="notif-head">
            <div class="row">
              <strong>{title}</strong>
              {unread > 0 && <span class="badge badge-info num">{unread}</span>}
            </div>
            {unread > 0 && (
              <button type="button" class="btn btn-ghost btn-sm" onClick={markRead} disabled={marking}>
                <CheckIcon size={14} />
                <span>{L(lang, { fa: 'خواندن همه', en: 'Mark all read', ar: 'تحديد الكل كمقروء', ru: 'Прочитать все', tr: 'Tümünü okundu say' })}</span>
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div class="empty-state compact">
              <span class="empty-state-icon">
                <InboxIcon size={22} />
              </span>
              <p class="empty-state-title">
                {L(lang, { fa: 'فعلاً اعلانی ندارید', en: 'You’re all caught up', ar: 'لا توجد إشعارات حاليًا', ru: 'Пока ничего нового', tr: 'Şimdilik yeni bir şey yok' })}
              </p>
              <p class="empty-state-text">
                {L(lang, {
                  fa: 'وضعیت سفارش‌ها، واریزها و پیشنهادهای ویژه اینجا نمایش داده می‌شود.',
                  en: 'Order updates, deposits and special offers will show up here.',
                  ar: 'ستظهر هنا تحديثات الطلبات والإيداعات والعروض الخاصة.',
                  ru: 'Здесь появятся статусы заказов, пополнения и спецпредложения.',
                  tr: 'Sipariş durumları, para yatırmalar ve özel teklifler burada görünür.',
                })}
              </p>
            </div>
          ) : (
            <ul class="notif-list">
              {items.slice(0, 12).map((n) => (
                <li key={n.id} class={`notif-item ${n.isRead ? '' : 'is-unread'}`}>
                  <span class="notif-dot-slot" aria-hidden="true">
                    {!n.isRead && <span class="status-dot" />}
                  </span>
                  <div class="notif-body">
                    <div class="notif-title-row">
                      <span class="notif-title">
                        {!n.isRead && (
                          <span class="sr-only">
                            {L(lang, { fa: 'جدید: ', en: 'New: ', ar: 'جديد: ', ru: 'Новое: ', tr: 'Yeni: ' })}
                          </span>
                        )}
                        {pickFaEn(lang, n.titleFa, n.titleEn)}
                      </span>
                      {n.createdAt > 0 && (
                        <time class="notif-time" dateTime={new Date(toMs(n.createdAt)).toISOString()} title={absoluteTime(n.createdAt, lang)}>
                          {relativeTime(n.createdAt, lang)}
                        </time>
                      )}
                    </div>
                    {pickFaEn(lang, n.bodyFa, n.bodyEn) && <div class="notif-text">{pickFaEn(lang, n.bodyFa, n.bodyEn)}</div>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
