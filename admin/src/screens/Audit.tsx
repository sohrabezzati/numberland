import { useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Card, Empty, PageHead, Pager, useFmtDate, useLoad } from '../ui';

interface Entry {
  id: number;
  actor: { id: number; name: string; email: string } | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: number;
}

const tone = (a: string) => (/failed|delete|refund|blocked|revoke/.test(a) ? 'bad' : /^auth\./.test(a) ? 'info' : /settings|vendor|ai\./.test(a) ? 'warn' : 'muted');

export function Audit() {
  const { t } = useApp();
  const fmt = useFmtDate();
  const [page, setPage] = useState(0);
  const [action, setAction] = useState('');
  const d = useLoad(() => api.get<{ entries: Entry[]; totalPages: number }>(`/audit${qs({ page, action })}`), [page, action]);
  const [open, setOpen] = useState<number | null>(null);

  return (
    <>
      <PageHead title={t('گزارش فعالیت', 'Audit log')} sub={t('هر تغییر مدیریتی با زمان، فرد و IP ثبت می‌شود. کلیدها پوشانده می‌شوند.', 'Every admin change is recorded with time, actor and IP. Secrets are masked.')} />
      <Card pad={false}>
        <div class="a-filters">
          <select class="a-input" value={action} onChange={(e) => { setAction((e.target as HTMLSelectElement).value); setPage(0); }}>
            <option value="">{t('همه رویدادها', 'All events')}</option>
            {['auth.', 'settings.', 'vendor.', 'ai.', 'catalog.', 'category.', 'order.', 'deposit.', 'wallet.', 'user.', 'promo.', 'broadcast.', 'sync.'].map((a) => (
              <option key={a} value={a}>
                {a.replace('.', '')}
              </option>
            ))}
          </select>
        </div>
        {d.data?.entries.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>{t('زمان', 'Time')}</th>
                  <th>{t('فرد', 'Actor')}</th>
                  <th>{t('رویداد', 'Event')}</th>
                  <th>{t('هدف', 'Target')}</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {d.data.entries.map((e) => (
                  <>
                    <tr key={e.id} class="is-click" onClick={() => setOpen(open === e.id ? null : e.id)}>
                      <td>{fmt(e.createdAt)}</td>
                      <td>{e.actor ? e.actor.name : <span class="a-sub">{t('ناشناس', 'anonymous')}</span>}</td>
                      <td>
                        <Badge tone={tone(e.action) as 'bad'}>{e.action}</Badge>
                      </td>
                      <td dir="ltr" class="a-start a-num">{e.targetType ? `${e.targetType}:${e.targetId}` : '—'}</td>
                      <td dir="ltr" class="a-start a-num">{e.ip || '—'}</td>
                    </tr>
                    {open === e.id && (
                      <tr key={`${e.id}-x`} class="a-expand">
                        <td colSpan={5}>
                          <pre class="a-pre" dir="ltr">
                            {JSON.stringify({ before: e.before, after: e.after }, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('رویدادی ثبت نشده', 'No events')} />
        )}
        <Pager page={page} totalPages={d.data?.totalPages || 1} onPage={setPage} />
      </Card>
    </>
  );
}
