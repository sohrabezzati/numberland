import { useEffect, useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, Field, Modal, PageHead, Pager, num, useAction, useDebounced, useFmtDate, useLoad, usd } from '../ui';

interface U {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'owner' | 'admin' | 'user';
  status: 'active' | 'blocked';
  balanceCents: number;
  totalDepositedCents: number;
  totalSpentCents: number;
  pointsBalance: number;
  orderCount: number;
  referralCount: number;
  createdAt: number;
  telegramId: number | null;
  telegramUsername: string | null;
  authKind: string;
  mergedInto: number | null;
  botBlocked: boolean;
}

export function Users() {
  const { t, me, isOwner } = useApp();
  const fmt = useFmtDate();
  const { busy, run } = useAction();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState('all');
  const d = useLoad(() => api.get<{ users: U[]; total: number; page: number; totalPages: number }>(`/users${qs({ q: dq, page, kind })}`), [dq, page, kind]);
  useEffect(() => setPage(0), [dq, kind]);
  const [adj, setAdj] = useState<{ user: U; kind: string; amount: string; note: string } | null>(null);

  const update = (u: U, patch: Record<string, string>, label: string) => {
    if (!confirm(label + t('؟', '?'))) return;
    void run(`u:${u.id}`, () => api.post(`/users/${u.id}/status`, patch).then(() => d.reload()), t('ذخیره شد', 'Saved'));
  };

  return (
    <>
      <PageHead title={t('کاربران', 'Users')} sub={t(`${num(d.data?.total || 0)} کاربر`, `${num(d.data?.total || 0)} users`)} />
      <Card pad={false}>
        <div class="a-filters">
          <input class="a-input" type="search" placeholder={t('نام، ایمیل، تلفن، شناسه یا @تلگرام…', 'Name, email, phone, id or @telegram…')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
          <select class="a-input" value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value)} aria-label={t('نوع حساب', 'Account type')}>
            <option value="all">{t('همه حساب‌ها', 'All accounts')}</option>
            <option value="telegram">{t('فقط تلگرام', 'Telegram only')}</option>
            <option value="web">{t('فقط وب', 'Web only')}</option>
            <option value="linked">{t('وب + تلگرام', 'Web + Telegram')}</option>
            <option value="merged">{t('ادغام‌شده', 'Merged (closed)')}</option>
          </select>
        </div>
        {d.data?.users.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>{t('کاربر', 'User')}</th>
                  <th>{t('نقش', 'Role')}</th>
                  <th class="num">{t('موجودی', 'Balance')}</th>
                  <th class="num">{t('امتیاز', 'Points')}</th>
                  <th class="num">{t('واریز / خرید', 'Deposited / spent')}</th>
                  <th class="num">{t('سفارش', 'Orders')}</th>
                  <th>{t('عضویت', 'Joined')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.data.users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <span class="a-sub" dir="ltr">
                        #{u.id}
                        {u.email || u.phone ? ` · ${u.email || u.phone}` : ''}
                        {u.telegramId ? ` · ✈️ ${u.telegramUsername ? `@${u.telegramUsername}` : u.telegramId}` : ''}
                      </span>
                    </td>
                    <td>
                      <Badge tone={u.role === 'user' ? 'muted' : 'accent'}>{u.role}</Badge>
                      {u.status === 'blocked' && !u.mergedInto && <Badge tone="bad">{t('مسدود', 'Blocked')}</Badge>}
                      {u.mergedInto && <Badge tone="muted">{t(`ادغام در #${u.mergedInto}`, `Merged into #${u.mergedInto}`)}</Badge>}
                      {u.authKind === 'telegram' && <Badge tone="accent">{t('تلگرام', 'Telegram')}</Badge>}
                      {u.authKind !== 'telegram' && u.telegramId && <Badge tone="accent">{t('وب + تلگرام', 'Web + Telegram')}</Badge>}
                      {u.botBlocked && <Badge tone="muted">{t('ربات را بسته', 'Blocked the bot')}</Badge>}
                    </td>
                    <td class="num">{usd(u.balanceCents)}</td>
                    <td class="num">{num(u.pointsBalance)}</td>
                    <td class="num">
                      {usd(u.totalDepositedCents)} <span class="a-sub">/ {usd(u.totalSpentCents)}</span>
                    </td>
                    <td class="num">{num(u.orderCount)}</td>
                    <td>{fmt(u.createdAt)}</td>
                    <td class="a-end a-nowrap">
                      <Btn small onClick={() => setAdj({ user: u, kind: 'credit_usd', amount: '', note: '' })}>
                        {t('تنظیم موجودی', 'Adjust')}
                      </Btn>{' '}
                      {u.id !== me?.user.id && u.role !== 'owner' && (u.role === 'user' || isOwner) && (
                        <Btn small variant="ghost" busy={busy === `u:${u.id}`} onClick={() => update(u, { status: u.status === 'active' ? 'blocked' : 'active' }, u.status === 'active' ? t('مسدود شود', 'Block this user') : t('رفع مسدودی', 'Unblock this user'))}>
                          {u.status === 'active' ? t('مسدود', 'Block') : t('رفع مسدودی', 'Unblock')}
                        </Btn>
                      )}{' '}
                      {isOwner && u.telegramId && u.authKind !== 'telegram' && (
                        <Btn
                          small
                          variant="ghost"
                          busy={busy === `tg:${u.id}`}
                          onClick={() => {
                            if (!confirm(t('اتصال تلگرام این کاربر قطع شود؟', 'Disconnect this user’s Telegram?'))) return;
                            void run(`tg:${u.id}`, () => api.post(`/users/${u.id}/telegram-unlink`).then(() => d.reload()), t('قطع شد', 'Disconnected'));
                          }}
                        >
                          {t('قطع تلگرام', 'Unlink Telegram')}
                        </Btn>
                      )}{' '}
                      {isOwner && u.role !== 'owner' && u.id !== me?.user.id && (
                        <Btn small variant="ghost" onClick={() => update(u, { role: u.role === 'admin' ? 'user' : 'admin' }, u.role === 'admin' ? t('دسترسی مدیر گرفته شود', 'Remove admin access') : t('مدیر شود', 'Make admin'))}>
                          {u.role === 'admin' ? t('حذف مدیر', 'Revoke admin') : t('مدیر کن', 'Make admin')}
                        </Btn>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('کاربری پیدا نشد', 'No users found')} />
        )}
        <Pager page={d.data?.page || 0} totalPages={d.data?.totalPages || 1} onPage={setPage} />
      </Card>

      {adj && (
        <Modal
          title={t(`تنظیم موجودی ${adj.user.name}`, `Adjust ${adj.user.name}`)}
          onClose={() => setAdj(null)}
          footer={
            <>
              <Btn variant="ghost" onClick={() => setAdj(null)}>
                {t('انصراف', 'Cancel')}
              </Btn>
              <Btn
                variant="primary"
                busy={busy === 'adj'}
                onClick={() =>
                  void run('adj', () => api.post(`/users/${adj.user.id}/adjust`, { kind: adj.kind, amount: Number(adj.amount), note: adj.note || undefined }), t('انجام شد', 'Done')).then((r) => {
                    if (r) {
                      setAdj(null);
                      void d.reload();
                    }
                  })
                }
              >
                {t('اعمال', 'Apply')}
              </Btn>
            </>
          }
        >
          <div class="a-form">
            <Field label={t('نوع', 'Type')}>
              <select class="a-input" value={adj.kind} onChange={(e) => setAdj({ ...adj, kind: (e.target as HTMLSelectElement).value })}>
                <option value="credit_usd">{t('افزایش موجودی (دلار)', 'Credit wallet (USD)')}</option>
                <option value="debit_usd">{t('کسر موجودی (دلار)', 'Debit wallet (USD)')}</option>
                <option value="credit_points">{t('افزایش امتیاز', 'Credit points')}</option>
                <option value="debit_points">{t('کسر امتیاز', 'Debit points')}</option>
              </select>
            </Field>
            <Field label={t('مقدار', 'Amount')} hint={!isOwner ? t('مبالغ بزرگ نیاز به مالک دارند.', 'Large amounts need the owner.') : undefined}>
              <input class="a-input" type="number" min={0} step="0.01" dir="ltr" value={adj.amount} onInput={(e) => setAdj({ ...adj, amount: (e.target as HTMLInputElement).value })} />
            </Field>
            <Field label={t('یادداشت (در تاریخچه کاربر)', 'Note (shown in history)')}>
              <input class="a-input" value={adj.note} onInput={(e) => setAdj({ ...adj, note: (e.target as HTMLInputElement).value })} />
            </Field>
          </div>
        </Modal>
      )}
    </>
  );
}
