import { api } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, PageHead, Stat, num, usd, usd4, useFmtDate, useLoad } from '../ui';

interface Activation {
  id: string;
  phone: string;
  service: string;
  country: string;
  operator: string | null;
  price: number;
  status: number;
  subtype: number;
  createdAt: string | null;
  expiresAt: string | null;
  lastOtp: { code: string | null; text: string | null } | null;
}
type R<T> = ({ ok: true } & T) | { ok: false; error: string };
interface Overview {
  configured: boolean;
  balance?: R<{ balance: string }>;
  stats?: R<{ data: unknown }>;
  active?: R<{ items: Activation[]; total: number }>;
  history?: R<{ items: Activation[]; total: number }>;
  local?: Array<{ order_type: string; status: string; n: number; retail: number; wholesale: number }>;
}

const STATUS: Record<number, [string, string]> = {
  1: ['آماده', 'Ready'],
  3: ['منتظر ارسال مجدد', 'Waiting resend'],
  4: ['منتظر کد', 'Waiting code'],
  6: ['تکمیل', 'Completed'],
  8: ['لغو', 'Cancelled'],
  10: ['بازپرداخت', 'Refunded'],
};

/** Hero-SMS (virtual numbers provider) — read-only overview. Keys live in Settings / Vendors. */
export function Numbers() {
  const { t } = useApp();
  const fmt = useFmtDate();
  const d = useLoad(() => api.get<Overview>('/numbers/provider'), []);
  const o = d.data;

  const table = (rows: Activation[]) =>
    rows.length === 0 ? (
      <Empty title={t('موردی نیست', 'Nothing here')} />
    ) : (
      <div class="a-table-wrap">
        <table class="a-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>{t('شماره', 'Number')}</th>
              <th>{t('سرویس / کشور', 'Service / country')}</th>
              <th>{t('نوع', 'Type')}</th>
              <th>{t('هزینه', 'Cost')}</th>
              <th>{t('وضعیت', 'Status')}</th>
              <th>{t('آخرین کد', 'Last code')}</th>
              <th>{t('انقضا', 'Expires')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td class="a-num">{a.id}</td>
                <td class="a-num" dir="ltr">+{a.phone}</td>
                <td>
                  {a.service} · #{a.country}
                  {a.operator && a.operator !== 'any' ? ` · ${a.operator}` : ''}
                </td>
                <td>{a.subtype === 2 ? <Badge tone="accent">{t('اجاره', 'Rent')}</Badge> : <Badge>{t('فعال‌سازی', 'Activation')}</Badge>}</td>
                <td>{usd4(a.price)}</td>
                <td>{STATUS[a.status] ? t(...STATUS[a.status]) : a.status}</td>
                <td class="a-num">{a.lastOtp?.code || '—'}</td>
                <td>{a.expiresAt ? fmt(Math.floor(Date.parse(a.expiresAt) / 1000)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  const local = o?.local || [];
  const sum = (f: (r: (typeof local)[number]) => boolean, k: 'n' | 'retail' | 'wholesale') => local.filter(f).reduce((a, r) => a + Number(r[k] || 0), 0);

  return (
    <>
      <PageHead
        title={t('شماره‌های مجازی (Hero-SMS)', 'Virtual numbers (Hero-SMS)')}
        sub={t('موجودی، آمار و فعال‌سازی‌های زنده تأمین‌کننده. کلید API در تنظیمات وارد می‌شود.', 'Provider balance, stats and live activations. The API key is set in Settings.')}
        actions={<Btn busy={d.loading} onClick={() => d.reload()}>{t('به‌روزرسانی', 'Refresh')}</Btn>}
      />
      {o && !o.configured && <Card><Empty title={t('Hero-SMS پیکربندی نشده', 'Hero-SMS is not configured')} sub={t('کلید API را در تنظیمات وارد کنید.', 'Enter the API key in Settings.')} /></Card>}
      {o?.configured && (
        <>
          <div class="a-grid a-grid--stats">
            <Stat label={t('موجودی تأمین‌کننده', 'Provider balance')} value={o.balance?.ok ? `$${o.balance.balance}` : '—'} hint={o.balance && !o.balance.ok ? o.balance.error : undefined} tone={o.balance?.ok ? 'good' : 'bad'} />
            <Stat label={t('سفارش‌ها (۷ روز)', 'Orders (7 days)')} value={num(sum(() => true, 'n'))} hint={`${num(sum((r) => r.order_type === 'rent', 'n'))} ${t('اجاره', 'rentals')}`} />
            <Stat label={t('فروش (۷ روز)', 'Sales (7 days)')} value={usd(sum((r) => r.status !== 'CANCEL' && r.status !== 'REPLACED', 'retail'))} />
            <Stat label={t('سود ناخالص (۷ روز)', 'Gross margin (7 days)')} value={usd(sum((r) => r.status !== 'CANCEL' && r.status !== 'REPLACED', 'retail') - sum((r) => r.status !== 'CANCEL' && r.status !== 'REPLACED', 'wholesale'))} tone="info" />
          </div>
          <Card title={t('فعال‌سازی‌های زنده در Hero-SMS', 'Live activations at Hero-SMS')}>
            {o.active?.ok ? table(o.active.items) : <Empty title={t('خطا', 'Error')} sub={o.active && !o.active.ok ? o.active.error : ''} />}
          </Card>
          <Card title={t('تاریخچه ۷ روز اخیر', 'History — last 7 days')}>
            {o.history?.ok ? table(o.history.items) : <Empty title={t('خطا', 'Error')} sub={o.history && !o.history.ok ? o.history.error : ''} />}
          </Card>
          {o.stats?.ok && (
            <Card title={t('آمار امروز تأمین‌کننده', 'Provider stats today')}>
              <pre class="a-pre" dir="ltr">{JSON.stringify(o.stats.data, null, 2)}</pre>
            </Card>
          )}
        </>
      )}
    </>
  );
}
