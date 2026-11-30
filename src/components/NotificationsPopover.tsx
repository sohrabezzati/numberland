import { useState, useRef, useEffect } from 'preact/hooks';
import { useStore } from '../state/store';
import { api } from '../api/client';
import { BellIcon, CheckIcon } from './Icons';
import { L } from '../i18n';

export function NotificationsPopover() {
  const { bootstrap, lang, refreshBootstrap } = useStore();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const items = bootstrap?.notifications || [];
  const unread = items.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const markRead = async () => {
    await api.post('/api/notifications/read').catch(() => {});
    await refreshBootstrap();
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        class="icon-btn"
        aria-label={L(lang, { fa: 'اعلان‌ها', en: 'Notifications', ar: 'الإشعارات', ru: 'Уведомления', tr: 'Bildirimler' })}
        onClick={() => setOpen((v) => !v)}
      >
        <BellIcon size={17} />
        {unread > 0 && <span class="badge-count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div class="notif-popover">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <strong style={{ fontSize: '13.5px' }}>{L(lang, { fa: 'اعلان‌ها', en: 'Notifications', ar: 'الإشعارات', ru: 'Уведомления', tr: 'Bildirimler' })}</strong>
            {unread > 0 && (
              <button type="button" class="btn btn-soft btn-sm" onClick={markRead}>
                <CheckIcon size={13} />
                <span>{L(lang, { fa: 'خوانده شد', en: 'Mark read', ar: 'تحديد كمقروء', ru: 'Прочитано', tr: 'Okundu' })}</span>
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div class="empty-box" style={{ padding: '20px 8px' }}>
              {L(lang, { fa: 'اعلانی وجود ندارد.', en: 'No notifications yet.', ar: 'لا توجد إشعارات بعد.', ru: 'Уведомлений пока нет.', tr: 'Henüz bildirim yok.' })}
            </div>
          ) : (
            <div class="list-stack" style={{ gap: '8px' }}>
              {items.slice(0, 12).map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: n.isRead ? 'var(--surface-2)' : 'var(--sky-50)',
                    border: `1px solid ${n.isRead ? 'var(--hairline)' : 'var(--sky-200)'}`,
                  }}
                >
                  <div style={{ fontSize: '12.5px', fontWeight: 800 }}>{lang === 'fa' ? n.titleFa : n.titleEn}</div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-2)', marginTop: '3px', lineHeight: 1.5 }}>
                    {lang === 'fa' ? n.bodyFa : n.bodyEn}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

