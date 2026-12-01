import { useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, Field, Modal, PageHead, Pager, Toggle, num, statusTone, useAction, useAgo, useFmtDate, useLoad } from '../ui';

interface Vendor {
  id: string;
  kind: string;
  adapter: string;
  name: string;
  enabled: boolean;
  baseUrl: string | null;
  markupPercent: number | null;
  publishMode: 'auto' | 'review';
  syncIntervalSec: number | null;
  lastSyncAt: number | null;
  lastStatus: string | null;
  apiKeyMasked: string;
  running: boolean;
  items: number;
  published: number;
  offers: number;
}
interface Adapter {
  id: string;
  kind: string;
  label: string;
  requiresKey: boolean;
}
interface Run {
  id: number;
  vendor_id: string;
  trigger: string;
  status: string;
  started_at: number;
  duration_ms: number | null;
  fetched: number;
  added: number;
  updated: number;
  unchanged: number;
  deactivated: number;
  reactivated: number;
  queued: number;
  alerts: number;
  error_summary: string | null;
  error_detail?: string | null;
}

export function Vendors() {
  const { t, isOwner } = useApp();
  const ago = useAgo();
  const fmt = useFmtDate();
  const { busy, run } = useAction();
  const { data, reload } = useLoad(() => api.get<{ vendors: Vendor[]; adapters: Adapter[] }>('/vendors'), []);
  const sched = useLoad(() => api.get<{ intervalSec: number; paused: boolean; archiveAfterDays: number; priceTolerancePercent: number }>('/scheduler'), []);
  const [edit, setEdit] = useState<Partial<Vendor> & { apiKey?: string; isNew?: boolean } | null>(null);
  const [runsFor, setRunsFor] = useState('');
  const [runsPage, setRunsPage] = useState(0);
  const runs = useLoad(() => api.get<{ runs: Run[]; total: number }>(`/sync/runs${qs({ vendor: runsFor, page: runsPage })}`), [runsFor, runsPage]);
  const [detail, setDetail] = useState<Run | null>(null);

  const syncOne = (id: string) =>
    run(`sync:${id}`, async () => {
      const r = await api.post<{ status: string; added: number; updated: number; error?: string }>(`/vendors/${id}/sync`);
      await Promise.all([reload(), runs.reload()]);
      return r;
    }).then((r) => r && (r.status === 'failed' ? undefined : r));

  const test = (id: string) =>
    run(`test:${id}`, () => api.post<{ ok: boolean; balance?: string; currency?: string; error?: string; latencyMs: number }>(`/vendors/${id}/test`)).then((r) => {
      if (!r) return;
      alertResult(r.ok ? t(`اتصال برقرار است · موجودی ${r.balance ?? '—'} ${r.currency ?? ''} · ${r.latencyMs}ms`, `Connected · balance ${r.balance ?? '—'} ${r.currency ?? ''} · ${r.latencyMs}ms`) : `${t('خطا', 'Error')}: ${r.error}`, r.ok);
    });
  const { toast } = useApp();
  const alertResult = (text: string, ok: boolean) => toast(text, ok ? 'success' : 'error');

  const save = async () => {
    if (!edit) return;
    const body: Record<string, unknown> = {
      name: edit.name,
      enabled: edit.enabled,
      syncIntervalSec: edit.syncIntervalSec || null,
    };
    if (isOwner) Object.assign(body, { baseUrl: edit.baseUrl ?? '', markupPercent: edit.markupPercent ?? '', publishMode: edit.publishMode, ...(edit.apiKey ? { apiKey: edit.apiKey } : {}) });
    const ok = await run(
      'save',
      () => (edit.isNew ? api.post('/vendors', { ...body, id: edit.id, adapter: edit.adapter }) : api.patch(`/vendors/${edit.id}`, body)),
      t('ذخیره شد', 'Saved'),
    );
    if (ok) {
      setEdit(null);
      void reload();
    }
  };

  return (
    <>
      <PageHead
        title={t('تأمین‌کنندگان و همگام‌سازی', 'Vendors & sync')}
        sub={t('هر تأمین‌کننده به‌طور مستقل همگام می‌شود؛ خرابی یکی روی بقیه اثری ندارد.', 'Each vendor syncs independently — one failing supplier never blocks another.')}
        actions={
          <>
            <Btn busy={busy === 'sync:all'} onClick={() => void run('sync:all', () => api.post('/sync').then(() => Promise.all([reload(), runs.reload()])), t('همگام‌سازی انجام شد', 'Sync finished'))}>
              {t('همگام‌سازی همه', 'Sync all now')}
            </Btn>
            {isOwner && (
              <Btn variant="primary" onClick={() => setEdit({ isNew: true, enabled: true, publishMode: 'auto', adapter: data?.adapters[0]?.id })}>
                {t('افزودن تأمین‌کننده', 'Add vendor')}
              </Btn>
            )}
          </>
        }
      />

      {sched.data && (
        <Card title={t('زمان‌بند', 'Scheduler')}>
          <div class="a-form-row">
            <Toggle
              checked={!sched.data.paused}
              label={sched.data.paused ? t('متوقف', 'Paused') : t('فعال', 'Running')}
              onChange={(v) => void run('pause', () => api.patch('/scheduler', { paused: !v }).then(() => sched.reload()))}
            />
            <SchedField label={t('فاصله همگام‌سازی (ثانیه)', 'Sync interval (seconds)')} value={sched.data.intervalSec} disabled={!isOwner} onSave={(v) => run('int', () => api.patch('/scheduler', { intervalSec: v }).then(() => sched.reload()), t('ذخیره شد', 'Saved'))} />
            <SchedField label={t('بایگانی پس از (روز)', 'Archive after (days)')} value={sched.data.archiveAfterDays} disabled={!isOwner} onSave={(v) => run('arc', () => api.patch('/scheduler', { archiveAfterDays: v }).then(() => sched.reload()), t('ذخیره شد', 'Saved'))} />
            <SchedField label={t('تحمل تغییر قیمت دیجیتال (٪)', 'Digital price tolerance (%)')} value={sched.data.priceTolerancePercent} disabled={!isOwner} onSave={(v) => run('tol', () => api.patch('/scheduler', { priceTolerancePercent: v }).then(() => sched.reload()), t('ذخیره شد', 'Saved'))} />
          </div>
        </Card>
      )}

      <div class="a-grid a-grid--cards">
        {(data?.vendors || []).map((v) => (
          <Card key={v.id} title={v.name} actions={<Badge tone={v.enabled ? statusTone(v.lastStatus) : 'muted'}>{!v.enabled ? t('غیرفعال', 'Disabled') : v.running ? t('در حال اجرا', 'Running') : v.lastStatus || t('در انتظار', 'Waiting')}</Badge>}>
            <dl class="a-dl">
              <dt>{t('نوع', 'Type')}</dt>
              <dd>
                {v.kind} · <span class="a-sub">{v.adapter}</span>
              </dd>
              <dt>{t('آخرین همگام‌سازی', 'Last sync')}</dt>
              <dd>{ago(v.lastSyncAt)}</dd>
              <dt>{v.kind === 'numbers' ? t('پیشنهادها', 'Offers') : t('محصولات', 'Products')}</dt>
              <dd class="a-num">{v.kind === 'numbers' ? num(v.offers) : `${num(v.published)} / ${num(v.items)}`}</dd>
              <dt>{t('کلید API', 'API key')}</dt>
              <dd dir="ltr" class="a-start">{v.apiKeyMasked || <span class="a-sub">{t('تنظیم نشده', 'not set')}</span>}</dd>
              <dt>{t('انتشار', 'Publishing')}</dt>
              <dd>{v.publishMode === 'auto' ? t('خودکار پس از ترجمه', 'Auto after translation') : t('بررسی دستی', 'Manual review')}</dd>
            </dl>
            <div class="a-btn-row">
              <Btn small busy={busy === `sync:${v.id}` || v.running} onClick={() => void syncOne(v.id)}>
                {t('همگام‌سازی', 'Sync now')}
              </Btn>
              <Btn small busy={busy === `test:${v.id}`} onClick={() => void test(v.id)}>
                {t('تست اتصال', 'Test')}
              </Btn>
              <Btn small variant="ghost" onClick={() => setEdit({ ...v, apiKey: '' })}>
                {t('ویرایش', 'Edit')}
              </Btn>
              <Btn small variant="ghost" onClick={() => setRunsFor(v.id)}>
                {t('تاریخچه', 'History')}
              </Btn>
            </div>
          </Card>
        ))}
      </div>

      <Card
        title={runsFor ? t(`تاریخچه همگام‌سازی · ${runsFor}`, `Sync history · ${runsFor}`) : t('تاریخچه همگام‌سازی', 'Sync history')}
        actions={runsFor && <Btn small variant="ghost" onClick={() => setRunsFor('')}>{t('همه', 'All vendors')}</Btn>}
        pad={false}
      >
        {runs.data?.runs.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>{t('زمان', 'Started')}</th>
                  <th>{t('تأمین‌کننده', 'Vendor')}</th>
                  <th>{t('وضعیت', 'Status')}</th>
                  <th class="num">{t('دریافت', 'Fetched')}</th>
                  <th class="num">{t('جدید', 'Added')}</th>
                  <th class="num">{t('تغییر', 'Updated')}</th>
                  <th class="num">{t('غیرفعال', 'Deactivated')}</th>
                  <th class="num">{t('صف ترجمه', 'Queued')}</th>
                  <th class="num">{t('مدت', 'Duration')}</th>
                </tr>
              </thead>
              <tbody>
                {runs.data.runs.map((r) => (
                  <tr key={r.id} class="is-click" onClick={() => api.get<{ run: Run }>(`/sync/runs/${r.id}`).then((x) => setDetail(x.run))}>
                    <td>{fmt(r.started_at)}</td>
                    <td>{r.vendor_id}</td>
                    <td>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      {r.alerts > 0 && <Badge tone="bad">{t(`${r.alerts} هشدار قیمت`, `${r.alerts} price alerts`)}</Badge>}
                    </td>
                    <td class="num">{num(r.fetched)}</td>
                    <td class="num">{num(r.added)}</td>
                    <td class="num">{num(r.updated)}</td>
                    <td class="num">{num(r.deactivated)}</td>
                    <td class="num">{num(r.queued)}</td>
                    <td class="num">{r.duration_ms ? `${(r.duration_ms / 1000).toFixed(1)}s` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('هنوز همگام‌سازی‌ای ثبت نشده', 'No sync runs yet')} />
        )}
        <Pager page={runsPage} totalPages={Math.max(1, Math.ceil((runs.data?.total || 0) / 30))} onPage={setRunsPage} />
      </Card>

      {detail && (
        <Modal title={t(`اجرای #${detail.id}`, `Run #${detail.id}`)} onClose={() => setDetail(null)} wide>
          <dl class="a-dl">
            <dt>{t('وضعیت', 'Status')}</dt>
            <dd>
              <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
            </dd>
            <dt>{t('خلاصه خطا', 'Error')}</dt>
            <dd>{detail.error_summary || '—'}</dd>
          </dl>
          {detail.error_detail && (
            <pre class="a-pre" dir="ltr">
              {detail.error_detail}
            </pre>
          )}
        </Modal>
      )}

      {edit && (
        <Modal
          title={edit.isNew ? t('تأمین‌کننده جدید', 'New vendor') : t(`ویرایش ${edit.name}`, `Edit ${edit.name}`)}
          onClose={() => setEdit(null)}
          footer={
            <>
              {!edit.isNew && isOwner && !['prosmm', 'prodseller', 'secondnumber'].includes(String(edit.id)) && (
                <Btn
                  variant="danger"
                  onClick={() => {
                    if (!confirm(t('حذف شود؟ محصولات این تأمین‌کننده بایگانی می‌شوند.', "Delete? This vendor's products will be archived."))) return;
                    void run('del', () => api.del(`/vendors/${edit.id}`), t('حذف شد', 'Deleted')).then(() => {
                      setEdit(null);
                      void reload();
                    });
                  }}
                >
                  {t('حذف', 'Delete')}
                </Btn>
              )}
              <Btn variant="ghost" onClick={() => setEdit(null)}>
                {t('انصراف', 'Cancel')}
              </Btn>
              <Btn variant="primary" busy={busy === 'save'} onClick={() => void save()}>
                {t('ذخیره', 'Save')}
              </Btn>
            </>
          }
        >
          <div class="a-form">
            {edit.isNew && (
              <>
                <Field label={t('شناسه (لاتین)', 'ID (latin)')} hint={t('مثال: smmpanel2', 'e.g. smmpanel2')}>
                  <input class="a-input" dir="ltr" value={edit.id || ''} onInput={(e) => setEdit({ ...edit, id: (e.target as HTMLInputElement).value })} />
                </Field>
                <Field label={t('نوع اتصال', 'Adapter')}>
                  <select class="a-input" value={edit.adapter} onChange={(e) => setEdit({ ...edit, adapter: (e.target as HTMLSelectElement).value })}>
                    {(data?.adapters || []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <Field label={t('نام (فقط برای مدیران)', 'Name (admin-only)')}>
              <input class="a-input" value={edit.name || ''} onInput={(e) => setEdit({ ...edit, name: (e.target as HTMLInputElement).value })} />
            </Field>
            <Toggle checked={edit.enabled !== false} onChange={(v) => setEdit({ ...edit, enabled: v })} label={t('فعال', 'Enabled')} />
            <Field label={t('فاصله اختصاصی (ثانیه)', 'Own interval (seconds)')} hint={t('خالی = پیش‌فرض زمان‌بند', 'Empty = scheduler default')}>
              <input class="a-input" type="number" min={60} dir="ltr" value={edit.syncIntervalSec ?? ''} onInput={(e) => setEdit({ ...edit, syncIntervalSec: Number((e.target as HTMLInputElement).value) || null })} />
            </Field>
            {isOwner ? (
              <>
                <Field label={t('آدرس API', 'API URL')} hint={t('برای تأمین‌کنندگان داخلی خالی بگذارید', 'Leave empty for built-in vendors')}>
                  <input class="a-input" dir="ltr" placeholder="https://" value={edit.baseUrl || ''} onInput={(e) => setEdit({ ...edit, baseUrl: (e.target as HTMLInputElement).value })} />
                </Field>
                <Field label={t('کلید API', 'API key')} hint={edit.apiKeyMasked ? t(`فعلی: ${edit.apiKeyMasked} — برای تغییر، کلید جدید وارد کنید`, `Current: ${edit.apiKeyMasked} — type a new key to replace it`) : undefined}>
                  <input class="a-input" dir="ltr" type="password" autoComplete="off" value={edit.apiKey || ''} onInput={(e) => setEdit({ ...edit, apiKey: (e.target as HTMLInputElement).value })} />
                </Field>
                <Field label={t('سود اختصاصی (٪)', 'Own markup (%)')} hint={t('خالی = سود پیش‌فرض بخش', 'Empty = section default')}>
                  <input class="a-input" type="number" min={0} max={500} dir="ltr" value={edit.markupPercent ?? ''} onInput={(e) => { const v = (e.target as HTMLInputElement).value; setEdit({ ...edit, markupPercent: v === '' ? null : Number(v) }); }} />
                </Field>
                <Field label={t('انتشار محصولات جدید', 'Publishing new products')}>
                  <select class="a-input" value={edit.publishMode} onChange={(e) => setEdit({ ...edit, publishMode: (e.target as HTMLSelectElement).value as 'auto' | 'review' })}>
                    <option value="auto">{t('خودکار پس از ترجمه کامل', 'Automatic once fully translated')}</option>
                    <option value="review">{t('بررسی دستی', 'Manual review')}</option>
                  </select>
                </Field>
              </>
            ) : (
              <p class="a-muted">{t('تغییر کلید، آدرس و قیمت فقط توسط مالک امکان‌پذیر است.', 'Only the owner can change keys, URLs and pricing.')}</p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

function SchedField({ label, value, onSave, disabled }: { label: string; value: number; onSave: (v: number) => unknown; disabled?: boolean }) {
  const [v, setV] = useState(String(value));
  return (
    <Field label={label}>
      <input
        class="a-input a-input--sm"
        type="number"
        dir="ltr"
        disabled={disabled}
        value={v}
        onInput={(e) => setV((e.target as HTMLInputElement).value)}
        onBlur={() => Number(v) !== value && onSave(Number(v))}
      />
    </Field>
  );
}
