import { useEffect, useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, PageHead, Pager, cx, num, statusTone, useAction, useDebounced, useFmtDate, useLoad, usd } from '../ui';

type Kind = 'numbers' | 'smm' | 'digital';
type Order = Record<string, any> & { id: number; key: string; status: string; refunded: boolean };

const STATUS_OPTIONS: Record<Kind, string[]> = {
  numbers: ['WAIT_CODE', 'OK', 'CANCEL'],
  smm: ['Pending', 'In progress', 'Completed', 'Partial', 'Canceled'],
  digital: ['pending', 'completed', 'failed', 'canceled'],
};

export function Orders() {
  const { t, lang } = useApp();
  const fmt = useFmtDate();
  const { busy, run } = useAction();
  const [kind, setKind] = useState<Kind>('smm');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const d = useLoad(() => api.get<{ orders: Order[]; total: number; page: number; totalPages: number }>(`/orders${qs({ kind, status, q: dq, page })}`), [kind, status, dq, page]);
  useEffect(() => setPage(0), [kind, status, dq]);

  const provider = (o: Order, action: string, label: string, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    void run(`${o.key}:${action}`, () => api.post(`/orders/${kind}/${o.id}/provider`, { action }).then((r) => { void d.reload(); return r; }), label);
  };
  const refund = (o: Order) => {
    const amount = o.paymentMethod === 'points' ? `${num(o.pointsSpent)} ${t('امتیاز', 'points')}` : usd(o.retailCents);
    if (!confirm(t(`بازپرداخت کامل ${amount} به کاربر؟ این کار فقط یک بار انجام می‌شود.`, `Refund ${amount} in full to the customer? This can only happen once.`))) return;
    void run(`${o.key}:refund`, () => api.post('/orders/refund', { kind, key: o.key }).then(() => d.reload()), t('بازپرداخت شد', 'Refunded'));
  };
  const setStat = (o: Order, s: string) => void run(`${o.key}:status`, () => api.post('/orders/status', { kind, key: o.key, status: s }).then(() => d.reload()), t('وضعیت ذخیره شد', 'Status saved'));
  const title = (o: Order) =>
    kind === 'numbers' ? `${o.serviceCode} · ${o.countryId}` : (o.title && (o.title[lang] || o.title.en)) || (kind === 'smm' ? (lang === 'fa' && o.serviceNameFa) || o.serviceName : o.productName);

  return (
    <>
      <PageHead title={t('سفارش‌ها', 'Orders')} sub={t(`${num(d.data?.total || 0)} سفارش`, `${num(d.data?.total || 0)} orders`)} />
      <Card pad={false}>
        <div class="a-filters">
          <div class="a-seg">
            {(['smm', 'digital', 'numbers'] as Kind[]).map((k) => (
              <button key={k} type="button" class={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                {k === 'smm' ? t('شبکه‌های اجتماعی', 'Social') : k === 'digital' ? t('دیجیتال', 'Digital') : t('شماره مجازی', 'Numbers')}
              </button>
            ))}
          </div>
          <select class="a-input" value={status} onChange={(e) => setStatus((e.target as HTMLSelectElement).value)}>
            <option value="all">{t('همه', 'All')}</option>
            <option value="open">{t('باز', 'Open')}</option>
            <option value="refunded">{t('بازپرداخت‌شده', 'Refunded')}</option>
          </select>
          <input class="a-input" type="search" placeholder={t('شناسه، ایمیل، لینک…', 'Id, email, link…')} value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        </div>
        {d.data?.orders.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('سفارش', 'Order')}</th>
                  <th>{t('کاربر', 'User')}</th>
                  <th class="num">{t('مبلغ', 'Amount')}</th>
                  <th class="num">{t('سود', 'Profit')}</th>
                  <th>{t('وضعیت', 'Status')}</th>
                  <th>{t('زمان', 'Created')}</th>
                </tr>
              </thead>
              <tbody>
                {d.data.orders.map((o) => (
                  <>
                    <tr key={o.key} class={cx('is-click', open === o.key && 'is-sel')} onClick={() => setOpen(open === o.key ? null : o.key)}>
                      <td class="a-num">{o.id}</td>
                      <td>
                        <strong dir="auto">{title(o)}</strong>
                        <span class="a-sub" dir="ltr">{o.providerOrderId || o.activationId}</span>
                      </td>
                      <td>
                        {o.userName}
                        <span class="a-sub" dir="ltr">{o.userEmail}</span>
                      </td>
                      <td class="num">{o.paymentMethod === 'points' ? `${num(o.pointsSpent)} pt` : usd(o.retailCents)}</td>
                      <td class="num">{usd(o.commissionCents)}</td>
                      <td>
                        <Badge tone={statusTone(o.status)}>{o.status}</Badge>
                        {o.refunded && <Badge tone="info">{t('بازپرداخت', 'Refunded')}</Badge>}
                      </td>
                      <td>{fmt(o.createdAt)}</td>
                    </tr>
                    {open === o.key && (
                      <tr key={`${o.key}-x`} class="a-expand">
                        <td colSpan={7}>
                          <dl class="a-dl a-dl--wide">
                            {kind === 'numbers' && (
                              <>
                                <dt>{t('شماره', 'Number')}</dt>
                                <dd dir="ltr" class="a-start a-num">{o.phoneNumber}</dd>
                                <dt>{t('کد پیامک', 'SMS code')}</dt>
                                <dd class="a-num">{o.smsCode || '—'}</dd>
                              </>
                            )}
                            {kind === 'smm' && (
                              <>
                                <dt>{t('لینک', 'Link')}</dt>
                                <dd dir="ltr" class="a-start a-clip">{o.link}</dd>
                                <dt>{t('تعداد', 'Quantity')}</dt>
                                <dd class="a-num">{num(o.quantity)} {o.remains !== null && <span class="a-sub">({t('باقی‌مانده', 'remains')} {o.remains})</span>}</dd>
                                <dt>{t('تأمین‌کننده', 'Vendor')}</dt>
                                <dd>{o.vendorId}</dd>
                              </>
                            )}
                            {kind === 'digital' && (
                              <>
                                <dt>{t('کلیدهای تحویل‌شده', 'Delivered keys')}</dt>
                                <dd dir="ltr" class="a-start">{o.deliveredKeys?.length ? <code>{o.deliveredKeys.join('\n')}</code> : '—'}</dd>
                                <dt>{t('ایمیل فعال‌سازی', 'Activation emails')}</dt>
                                <dd dir="ltr" class="a-start">{o.activationEmails?.join(', ') || '—'}</dd>
                              </>
                            )}
                            <dt>{t('هزینه عمده', 'Wholesale')}</dt>
                            <dd class="a-num">{usd(o.wholesaleCents)}</dd>
                          </dl>
                          <div class="a-btn-row">
                            <Btn small busy={busy === `${o.key}:check`} onClick={() => provider(o, 'check', t('وضعیت بروزرسانی شد', 'Status refreshed'))}>
                              {t('استعلام از تأمین‌کننده', 'Check with provider')}
                            </Btn>
                            {kind === 'numbers' && (
                              <>
                                <Btn small onClick={() => provider(o, 'next_sms', t('درخواست پیامک بعدی', 'Requested next SMS'))}>{t('پیامک بعدی', 'Next SMS')}</Btn>
                                <Btn small onClick={() => provider(o, 'complete', t('تکمیل شد', 'Completed'))}>{t('تکمیل', 'Complete')}</Btn>
                                <Btn small variant="danger" onClick={() => provider(o, 'cancel', t('لغو شد', 'Cancelled'), t('فعال‌سازی نزد تأمین‌کننده لغو شود؟', 'Cancel the activation at the provider?'))}>{t('لغو', 'Cancel')}</Btn>
                              </>
                            )}
                            {kind === 'smm' && o.refillAllowed && <Btn small onClick={() => provider(o, 'refill', t('درخواست ریفیل ثبت شد', 'Refill requested'))}>{t('ریفیل', 'Refill')}</Btn>}
                            {kind === 'smm' && o.cancelAllowed && (
                              <Btn small variant="danger" onClick={() => provider(o, 'cancel', t('درخواست لغو ثبت شد', 'Cancel requested'), t('سفارش نزد تأمین‌کننده لغو شود؟', 'Cancel the order at the provider?'))}>
                                {t('لغو نزد تأمین‌کننده', 'Cancel at provider')}
                              </Btn>
                            )}
                            <select class="a-input a-input--sm" value="" onChange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) setStat(o, v); }} aria-label={t('تغییر دستی وضعیت', 'Set status manually')}>
                              <option value="">{t('تغییر دستی وضعیت…', 'Set status…')}</option>
                              {STATUS_OPTIONS[kind].map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {!o.refunded && (
                              <Btn small variant="danger" busy={busy === `${o.key}:refund`} onClick={() => refund(o)}>
                                {t('بازپرداخت کامل', 'Full refund')}
                              </Btn>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={d.loading ? t('در حال بارگذاری…', 'Loading…') : t('سفارشی پیدا نشد', 'No orders found')} />
        )}
        <Pager page={d.data?.page || 0} totalPages={d.data?.totalPages || 1} onPage={setPage} />
      </Card>
    </>
  );
}
