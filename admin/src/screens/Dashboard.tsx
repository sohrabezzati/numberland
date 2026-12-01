import { api } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, PageHead, Stat, num, statusTone, useAgo, useLoad, usd } from '../ui';

interface Dash {
  stats: Record<string, number>;
  vendors: Array<{ id: string; name: string; kind: string; enabled: boolean; lastSyncAt: number | null; lastStatus: string | null; lastError: string | null; items: number; published: number; failedRuns24h: number }>;
  balances: Record<string, { ok: boolean; balance?: string; currency?: string; error?: string }>;
  queue: Record<string, number>;
  ai: { active: boolean; pausedUntil: number; pauseReason: string };
  pendingDeposits: number;
  telegram: { configured: boolean; queued: number; failed24h: number; sent24h: number; blockedBot: number; telegramUsers: number; migratedUsers: number };
  alerts: { priceAlerts: number; failedTranslations: number; failedRuns24h: number; partialRuns24h: number };
  catalog: Record<string, number>;
}

export function Dashboard() {
  const { t, go } = useApp();
  const ago = useAgo();
  const { data, loading, reload } = useLoad(() => api.get<Dash>('/dashboard'), []);
  const s = data?.stats || {};
  const q = data?.queue || {};
  const alerts = data
    ? [
        !data.telegram.configured && { tone: 'warn' as const, text: t('توکن ربات تلگرام تنظیم نشده؛ ورود مینی‌اپ و اعلان‌ها خاموش است', 'Telegram bot token not set — Mini App sign-in and push are off'), to: '/settings' },
        data.telegram.failed24h > 0 && { tone: 'warn' as const, text: t(`${num(data.telegram.failed24h)} پیام تلگرام ارسال نشد (۲۴ ساعت)`, `${num(data.telegram.failed24h)} Telegram messages failed (24h)`), to: '/settings' },
        data.pendingDeposits > 0 && { tone: 'warn' as const, text: t(`${num(data.pendingDeposits)} واریز در انتظار بررسی`, `${num(data.pendingDeposits)} deposits awaiting review`), to: '/deposits' },
        data.alerts.priceAlerts > 0 && { tone: 'bad' as const, text: t(`${num(data.alerts.priceAlerts)} قیمت مشکوک متوقف شد`, `${num(data.alerts.priceAlerts)} suspicious prices held`), to: '/catalog?alert=1' },
        data.alerts.failedRuns24h > 0 && { tone: 'bad' as const, text: t(`${num(data.alerts.failedRuns24h)} همگام‌سازی ناموفق در ۲۴ ساعت`, `${num(data.alerts.failedRuns24h)} failed syncs in 24h`), to: '/vendors' },
        data.alerts.partialRuns24h > 0 && { tone: 'warn' as const, text: t(`${num(data.alerts.partialRuns24h)} همگام‌سازی ناقص (غیرفعال‌سازی انجام نشد)`, `${num(data.alerts.partialRuns24h)} partial syncs (deactivation skipped)`), to: '/vendors' },
        data.alerts.failedTranslations > 0 && { tone: 'bad' as const, text: t(`${num(data.alerts.failedTranslations)} ترجمه ناموفق`, `${num(data.alerts.failedTranslations)} failed translations`), to: '/translation' },
        !data.ai.active && { tone: 'info' as const, text: t('ترجمه هوشمند خاموش است یا کلید ندارد', 'AI translation is off or has no API key'), to: '/translation' },
        data.ai.pauseReason && { tone: 'warn' as const, text: t(`ترجمه متوقف شده: ${data.ai.pauseReason}`, `Translation paused: ${data.ai.pauseReason}`), to: '/translation' },
      ].filter(Boolean)
    : [];

  return (
    <>
      <PageHead
        title={t('داشبورد', 'Dashboard')}
        sub={t('وضعیت فروشگاه، تأمین‌کنندگان و صف ترجمه در یک نگاه', 'Store, suppliers and translation queue at a glance')}
        actions={
          <Btn onClick={() => void reload()} busy={loading}>
            {t('بروزرسانی', 'Refresh')}
          </Btn>
        }
      />
      <div class="a-grid a-grid--stats">
        <Stat label={t('کاربران', 'Users')} value={num(s.userCount || 0)} hint={t(`موجودی کاربران ${usd(s.totalUserBalancesCents || 0)}`, `User balances ${usd(s.totalUserBalancesCents || 0)}`)} />
        <Stat label={t('سفارش‌ها', 'Orders')} value={num(s.totalOrders || 0)} hint={`${num(s.vnOrders || 0)} · ${num(s.smmOrders || 0)} · ${num(s.digitalOrders || 0)}`} />
        <Stat label={t('درآمد', 'Revenue')} value={usd(s.totalRevenueCents || 0)} tone="good" />
        <Stat label={t('سود', 'Commission')} value={usd(s.totalCommissionCents || 0)} tone="good" />
        <Stat label={t('محصولات منتشرشده', 'Published products')} value={num(data?.catalog.published || 0)} hint={t(`${num(data?.catalog.draft || 0)} پیش‌نویس · ${num(data?.catalog.out_of_stock || 0)} ناموجود`, `${num(data?.catalog.draft || 0)} draft · ${num(data?.catalog.out_of_stock || 0)} out of stock`)} />
        <Stat label={t('صف ترجمه', 'Translation queue')} value={num((q.pending || 0) + (q.processing || 0))} hint={t(`${num(q.failed || 0)} ناموفق`, `${num(q.failed || 0)} failed`)} tone={(q.failed || 0) > 0 ? 'warn' : undefined} />
      </div>

      {alerts.length > 0 && (
        <Card title={t('نیاز به توجه', 'Needs attention')}>
          <ul class="a-alerts">
            {alerts.map((a) => a && (
              <li key={a.text}>
                <Badge tone={a.tone}>{a.tone === 'bad' ? t('مهم', 'Alert') : a.tone === 'warn' ? t('هشدار', 'Warning') : t('اطلاع', 'Info')}</Badge>
                <span>{a.text}</span>
                <button type="button" class="a-link-btn" onClick={() => go(a.to)}>
                  {t('مشاهده', 'Open')}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card title={t('تلگرام', 'Telegram')}>
        <dl class="a-dl">
          <dt>{t('کاربران متصل به تلگرام', 'Users with Telegram')}</dt>
          <dd class="a-num">{num(data?.telegram.telegramUsers || 0)}</dd>
          <dt>{t('منتقل‌شده از ربات قدیم', 'Moved from the old bot')}</dt>
          <dd class="a-num">{num(data?.telegram.migratedUsers || 0)}</dd>
          <dt>{t('ارسال‌شده / در صف (۲۴ ساعت)', 'Sent / queued (24h)')}</dt>
          <dd class="a-num">
            {num(data?.telegram.sent24h || 0)} / {num(data?.telegram.queued || 0)}
          </dd>
          <dt>{t('ربات را بسته‌اند', 'Blocked the bot')}</dt>
          <dd class="a-num">{num(data?.telegram.blockedBot || 0)}</dd>
        </dl>
      </Card>

      <Card title={t('سلامت همگام‌سازی', 'Sync health')} pad={false}>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>{t('تأمین‌کننده', 'Vendor')}</th>
                <th>{t('وضعیت', 'Status')}</th>
                <th>{t('آخرین همگام‌سازی', 'Last sync')}</th>
                <th class="num">{t('منتشرشده', 'Published')}</th>
                <th>{t('موجودی حساب', 'Balance')}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.vendors || []).map((v) => {
                const b = data?.balances[v.id];
                return (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.name}</strong>
                      <span class="a-sub">{v.kind}</span>
                    </td>
                    <td>
                      {!v.enabled ? <Badge>{t('غیرفعال', 'Disabled')}</Badge> : <Badge tone={statusTone(v.lastStatus)}>{v.lastStatus || t('در انتظار', 'waiting')}</Badge>}
                      {v.lastError && <span class="a-sub a-clip" title={v.lastError}>{v.lastError}</span>}
                    </td>
                    <td>{ago(v.lastSyncAt)}</td>
                    <td class="num">
                      {num(v.published)} <span class="a-sub">/ {num(v.items)}</span>
                    </td>
                    <td dir="ltr" class="a-start">
                      {b ? b.ok ? <span class="a-num">{Number.isFinite(Number(b.balance)) ? Number(b.balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : b.balance} {b.currency || ''}</span> : <span class="a-sub a-clip" title={b.error}>{b.error}</span> : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
