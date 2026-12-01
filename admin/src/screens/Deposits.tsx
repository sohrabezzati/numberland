import { useState } from 'preact/hooks';
import { api } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, PageHead, statusTone, useAction, useFmtDate, useLoad, usd } from '../ui';

interface Dep {
  id: number;
  userId: number;
  userName: string;
  userContact: string;
  amountCents: number;
  method: string;
  txId: string | null;
  proofText: string | null;
  status: string;
  createdAt: number;
}

export function Deposits() {
  const { t } = useApp();
  const fmt = useFmtDate();
  const { busy, run } = useAction();
  const [filter, setFilter] = useState<'pending_all' | 'all'>('pending_all');
  const d = useLoad(() => api.get<{ deposits: Dep[] }>(`/deposits?status=${filter}`), [filter]);

  const resolve = (dep: Dep, action: 'approve' | 'reject') => {
    const msg =
      action === 'approve'
        ? t(`تأیید واریز ${usd(dep.amountCents)} برای ${dep.userName}؟ مبلغ بلافاصله به کیف پول اضافه می‌شود.`, `Approve ${usd(dep.amountCents)} for ${dep.userName}? The wallet is credited immediately.`)
        : t('این واریز رد شود؟', 'Reject this deposit?');
    if (!confirm(msg)) return;
    void run(`${action}:${dep.id}`, () => api.post(`/deposits/${dep.id}/resolve`, { action }).then(() => d.reload()), action === 'approve' ? t('تأیید و شارژ شد', 'Approved & credited') : t('رد شد', 'Rejected'));
  };

  return (
    <>
      <PageHead
        title={t('واریزها', 'Deposits')}
        actions={
          <div class="a-seg">
            <button type="button" class={filter === 'pending_all' ? 'on' : ''} onClick={() => setFilter('pending_all')}>
              {t('در انتظار', 'Pending')}
            </button>
            <button type="button" class={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
              {t('همه', 'All')}
            </button>
          </div>
        }
      />
      <Card pad={false}>
        {d.data?.deposits.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('کاربر', 'User')}</th>
                  <th class="num">{t('مبلغ', 'Amount')}</th>
                  <th>{t('روش', 'Method')}</th>
                  <th>{t('شناسه تراکنش / رسید', 'Tx id / proof')}</th>
                  <th>{t('وضعیت', 'Status')}</th>
                  <th>{t('زمان', 'Created')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.data.deposits.map((x) => (
                  <tr key={x.id}>
                    <td class="a-num">{x.id}</td>
                    <td>
                      <strong>{x.userName}</strong>
                      <span class="a-sub" dir="ltr">{x.userContact}</span>
                    </td>
                    <td class="num">
                      <strong>{usd(x.amountCents)}</strong>
                    </td>
                    <td>{x.method}</td>
                    <td dir="ltr" class="a-start a-clip" title={x.txId || x.proofText || ''}>
                      {x.txId || x.proofText || '—'}
                    </td>
                    <td>
                      <Badge tone={statusTone(x.status)}>{x.status}</Badge>
                    </td>
                    <td>{fmt(x.createdAt)}</td>
                    <td class="a-end a-nowrap">
                      {(x.status === 'pending' || x.status === 'review') && (
                        <>
                          <Btn small variant="primary" busy={busy === `approve:${x.id}`} onClick={() => resolve(x, 'approve')}>
                            {t('تأیید', 'Approve')}
                          </Btn>{' '}
                          <Btn small variant="danger" busy={busy === `reject:${x.id}`} onClick={() => resolve(x, 'reject')}>
                            {t('رد', 'Reject')}
                          </Btn>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('واریزی برای بررسی نیست', 'No deposits to review')} />
        )}
      </Card>
    </>
  );
}
