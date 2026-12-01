import { useEffect, useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, Field, Modal, PageHead, Stat, Toggle, num, useAction, useAgo, useLoad } from '../ui';

interface AiSettings {
  enabled: boolean;
  active: boolean;
  apiKeyMasked: string;
  model: string;
  temperature: number;
  timeoutSec: number;
  rpm: number;
  dailyCap: number;
  batchSize: number;
  concurrency: number;
  customInstructions: string;
  locales: string[];
  requestsToday: number;
  worker: { pausedUntil: number; pauseReason: string };
}
interface Term {
  id: number;
  term: string;
  kind: 'protect' | 'strip';
  localeForms: Record<string, string>;
  caseSensitive: boolean;
  note: string | null;
}

export function Translation() {
  const { t, isOwner, toast } = useApp();
  const ago = useAgo();
  const { busy, run } = useAction();
  const st = useLoad(() => api.get<AiSettings>('/ai/settings'), []);
  const [form, setForm] = useState<Partial<AiSettings> & { apiKey?: string }>({});
  useEffect(() => {
    if (st.data) setForm({ ...st.data, apiKey: '' });
  }, [st.data]);
  const [qStatus, setQStatus] = useState('failed');
  const queue = useLoad(() => api.get<{ counts: Record<string, number>; itemStates: Record<string, number>; jobs: Array<Record<string, any>> }>(`/ai/queue${qs({ status: qStatus })}`), [qStatus]);
  const gl = useLoad(() => api.get<{ terms: Term[] }>('/ai/glossary'), []);
  const usage = useLoad(() => api.get<{ usage: Array<{ day: string; model: string; requests: number; input_tokens: number; output_tokens: number; failures: number }> }>('/ai/usage'), []);
  const [term, setTerm] = useState<Partial<Term> | null>(null);

  const save = () =>
    run(
      'save',
      () =>
        api.patch('/ai/settings', {
          enabled: form.enabled,
          model: form.model,
          temperature: form.temperature,
          timeoutSec: form.timeoutSec,
          rpm: form.rpm,
          dailyCap: form.dailyCap,
          batchSize: form.batchSize,
          concurrency: form.concurrency,
          customInstructions: form.customInstructions,
          ...(form.apiKey ? { apiKey: form.apiKey } : {}),
        }).then(() => st.reload()),
      t('ذخیره شد', 'Saved'),
    );

  const counts = queue.data?.counts || {};
  const states = queue.data?.itemStates || {};
  const num0 = (k: string) => num(counts[k] || 0);
  const setF = (k: keyof AiSettings | 'apiKey') => (e: Event) => {
    const el = e.target as HTMLInputElement;
    setForm({ ...form, [k]: el.type === 'number' ? Number(el.value) : el.value });
  };

  return (
    <>
      <PageHead
        title={t('ترجمه هوشمند', 'AI translation')}
        sub={t('ترجمه خودکار محصولات به فارسی، انگلیسی، عربی، روسی و ترکی با Gemini', 'Automatic product translation into Persian, English, Arabic, Russian and Turkish with Gemini')}
        actions={
          <Btn busy={busy === 'now'} disabled={!st.data?.active} onClick={() => void run('now', () => api.post<{ claimed: number }>('/ai/process-now').then((r) => { void queue.reload(); return r; }), t('اجرا شد', 'Processed'))}>
            {t('پردازش فوری صف', 'Process queue now')}
          </Btn>
        }
      />
      <div class="a-grid a-grid--stats">
        <Stat label={t('در صف', 'Pending')} value={num0('pending')} />
        <Stat label={t('در حال پردازش', 'Processing')} value={num0('processing')} />
        <Stat label={t('ناموفق', 'Failed')} value={num0('failed')} tone={(counts.failed || 0) > 0 ? 'bad' : undefined} />
        <Stat label={t('محصولات کامل', 'Items complete')} value={num(states.complete || 0)} tone="good" hint={t(`${num(states.partial || 0)} ناقص · ${num(states.pending || 0)} در انتظار`, `${num(states.partial || 0)} partial · ${num(states.pending || 0)} pending`)} />
        <Stat label={t('درخواست امروز', 'Requests today')} value={`${num(st.data?.requestsToday || 0)} / ${num(st.data?.dailyCap || 0)}`} />
        <Stat
          label={t('وضعیت موتور', 'Engine')}
          value={!st.data ? '—' : st.data.active ? (st.data.worker.pauseReason ? t('متوقف موقت', 'Paused') : t('فعال', 'Active')) : t('خاموش', 'Off')}
          tone={st.data?.active ? (st.data.worker.pauseReason ? 'warn' : 'good') : 'bad'}
          hint={st.data?.worker.pauseReason || undefined}
        />
      </div>

      <Card title={t('تنظیمات Gemini', 'Gemini settings')} actions={isOwner && <Btn variant="primary" busy={busy === 'save'} onClick={() => void save()}>{t('ذخیره', 'Save')}</Btn>}>
        {!isOwner && <p class="a-muted">{t('فقط مالک می‌تواند این تنظیمات را تغییر دهد.', 'Only the owner can change these settings.')}</p>}
        <fieldset class="a-form a-form--grid" disabled={!isOwner}>
          <Toggle checked={!!form.enabled} onChange={(v) => setForm({ ...form, enabled: v })} label={t('ترجمه خودکار روشن', 'Automatic translation on')} />
          <Field label={t('کلید API', 'API key')} hint={st.data?.apiKeyMasked ? t(`فعلی: ${st.data.apiKeyMasked}`, `Current: ${st.data.apiKeyMasked}`) : t('تنظیم نشده', 'Not set')}>
            <input class="a-input" type="password" dir="ltr" autoComplete="off" value={form.apiKey || ''} onInput={setF('apiKey')} />
          </Field>
          <Field label={t('مدل', 'Model')} hint={t('شناسه مدل Gemini، مثلاً gemini-3.8-flash', 'Gemini model id, e.g. gemini-3.8-flash')}>
            <input class="a-input" dir="ltr" value={form.model || ''} onInput={setF('model')} />
          </Field>
          <Field label={t('دما (خلاقیت)', 'Temperature')}>
            <input class="a-input" type="number" step="0.1" min={0} max={1} dir="ltr" value={form.temperature ?? ''} onInput={setF('temperature')} />
          </Field>
          <Field label={t('اندازه دسته', 'Batch size')}>
            <input class="a-input" type="number" min={1} max={50} dir="ltr" value={form.batchSize ?? ''} onInput={setF('batchSize')} />
          </Field>
          <Field label={t('درخواست در دقیقه', 'Requests / minute')}>
            <input class="a-input" type="number" min={1} dir="ltr" value={form.rpm ?? ''} onInput={setF('rpm')} />
          </Field>
          <Field label={t('هم‌زمانی', 'Concurrency')}>
            <input class="a-input" type="number" min={1} max={4} dir="ltr" value={form.concurrency ?? ''} onInput={setF('concurrency')} />
          </Field>
          <Field label={t('سقف روزانه درخواست', 'Daily request cap')}>
            <input class="a-input" type="number" min={1} dir="ltr" value={form.dailyCap ?? ''} onInput={setF('dailyCap')} />
          </Field>
          <Field label={t('مهلت (ثانیه)', 'Timeout (seconds)')}>
            <input class="a-input" type="number" min={5} dir="ltr" value={form.timeoutSec ?? ''} onInput={setF('timeoutSec')} />
          </Field>
          <Field label={t('دستورالعمل اضافه برای مترجم', 'Extra instructions for the translator')} wide>
            <textarea class="a-input" rows={3} value={form.customInstructions || ''} onInput={(e) => setForm({ ...form, customInstructions: (e.target as HTMLTextAreaElement).value })} />
          </Field>
        </fieldset>
        <div class="a-btn-row">
          <Btn
            busy={busy === 'test'}
            onClick={() =>
              void run('test', () => api.post<{ ok: boolean; sample?: string; error?: string; latencyMs: number; model: string }>('/ai/test', { model: form.model })).then((r) => {
                if (r) toast(r.ok ? `${r.model} ✓ «${r.sample}» · ${r.latencyMs}ms` : `${r.model}: ${r.error}`, r.ok ? 'success' : 'error');
              })
            }
          >
            {t('تست اتصال', 'Test connection')}
          </Btn>
          <span class="a-sub">{t(`زبان‌های فعال: ${(st.data?.locales || []).join('، ')}`, `Active locales: ${(st.data?.locales || []).join(', ')}`)}</span>
        </div>
      </Card>

      <Card
        title={t('صف ترجمه', 'Translation queue')}
        pad={false}
        actions={
          <>
            <select class="a-input a-input--sm" value={qStatus} onChange={(e) => setQStatus((e.target as HTMLSelectElement).value)}>
              {['failed', 'pending', 'processing', 'completed'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <Btn small disabled={!counts.failed} busy={busy === 'retry'} onClick={() => void run('retry', () => api.post('/ai/queue/retry-failed').then(() => queue.reload()), t('دوباره در صف قرار گرفتند', 'Re-queued'))}>
              {t('تلاش دوباره ناموفق‌ها', 'Retry failed')}
            </Btn>
          </>
        }
      >
        {queue.data?.jobs.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{t('محصول', 'Item')}</th>
                  <th class="num">{t('تلاش', 'Attempts')}</th>
                  <th>{t('خطا', 'Last error')}</th>
                  <th>{t('بروزرسانی', 'Updated')}</th>
                </tr>
              </thead>
              <tbody>
                {queue.data.jobs.map((j) => (
                  <tr key={j.id}>
                    <td class="a-num">{j.entity_type === 'item' ? j.entity_id : `${j.entity_type}:${j.entity_id}`}</td>
                    <td dir="auto" class="a-clip">{j.source_title || '—'}</td>
                    <td class="num">{j.attempts}</td>
                    <td class="a-clip a-sub" title={j.last_error || ''}>{j.last_error || '—'}</td>
                    <td>{ago(j.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('موردی نیست', 'Nothing here')} />
        )}
      </Card>

      <Card title={t('واژه‌نامه', 'Glossary')} pad={false} actions={<Btn small onClick={() => setTerm({ kind: 'protect', localeForms: {} })}>{t('افزودن واژه', 'Add term')}</Btn>}>
        <p class="a-card-note">
          {t(
            '«محافظت»: نام برند/پلتفرم با شکل بومی هر زبان نوشته می‌شود. «حذف»: نام تأمین‌کننده هرگز به مشتری نمایش داده نمی‌شود.',
            '“Protect”: brand/platform names use each language’s native form. “Strip”: supplier names are never shown to customers.',
          )}
        </p>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>{t('واژه', 'Term')}</th>
                <th>{t('نوع', 'Kind')}</th>
                <th>{t('شکل‌های بومی', 'Locale forms')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(gl.data?.terms || []).map((g) => (
                <tr key={g.id}>
                  <td dir="ltr" class="a-start">
                    <strong>{g.term}</strong>
                  </td>
                  <td>
                    <Badge tone={g.kind === 'strip' ? 'bad' : 'accent'}>{g.kind === 'strip' ? t('حذف', 'Strip') : t('محافظت', 'Protect')}</Badge>
                  </td>
                  <td class="a-sub">{Object.entries(g.localeForms).map(([l, f]) => `${l}: ${f}`).join(' · ') || '—'}</td>
                  <td class="a-end">
                    <Btn small variant="ghost" onClick={() => setTerm(g)}>
                      {t('ویرایش', 'Edit')}
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={t('مصرف', 'Usage')} pad={false}>
        {usage.data?.usage.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>{t('روز', 'Day')}</th>
                  <th>{t('مدل', 'Model')}</th>
                  <th class="num">{t('درخواست', 'Requests')}</th>
                  <th class="num">{t('توکن ورودی', 'Input tokens')}</th>
                  <th class="num">{t('توکن خروجی', 'Output tokens')}</th>
                  <th class="num">{t('خطا', 'Failures')}</th>
                </tr>
              </thead>
              <tbody>
                {usage.data.usage.map((u) => (
                  <tr key={u.day + u.model}>
                    <td class="a-num">{u.day}</td>
                    <td dir="ltr" class="a-start">{u.model}</td>
                    <td class="num">{num(u.requests)}</td>
                    <td class="num">{num(u.input_tokens)}</td>
                    <td class="num">{num(u.output_tokens)}</td>
                    <td class="num">{num(u.failures)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('هنوز مصرفی ثبت نشده', 'No usage yet')} />
        )}
      </Card>

      {term && (
        <TermModal
          term={term}
          locales={st.data?.locales || ['fa', 'en', 'ar', 'ru', 'tr']}
          onClose={() => setTerm(null)}
          onSaved={() => {
            setTerm(null);
            void gl.reload();
          }}
        />
      )}
    </>
  );
}

function TermModal({ term, locales, onClose, onSaved }: { term: Partial<Term>; locales: string[]; onClose: () => void; onSaved: () => void }) {
  const { t } = useApp();
  const { busy, run } = useAction();
  const [f, setF] = useState<Partial<Term>>({ ...term, localeForms: { ...(term.localeForms || {}) } });
  const save = () =>
    run('save', () => (f.id ? api.patch(`/ai/glossary/${f.id}`, f) : api.post('/ai/glossary', f)), t('ذخیره شد', 'Saved')).then((r) => r && onSaved());
  return (
    <Modal
      title={f.id ? t('ویرایش واژه', 'Edit term') : t('واژه جدید', 'New term')}
      onClose={onClose}
      footer={
        <>
          {f.id && (
            <Btn variant="danger" onClick={() => void run('del', () => api.del(`/ai/glossary/${f.id}`), t('حذف شد', 'Deleted')).then(() => onSaved())}>
              {t('حذف', 'Delete')}
            </Btn>
          )}
          <Btn variant="ghost" onClick={onClose}>
            {t('انصراف', 'Cancel')}
          </Btn>
          <Btn variant="primary" busy={busy === 'save'} onClick={() => void save()}>
            {t('ذخیره', 'Save')}
          </Btn>
        </>
      }
    >
      <div class="a-form">
        <Field label={t('واژه', 'Term')}>
          <input class="a-input" dir="ltr" disabled={!!f.id} value={f.term || ''} onInput={(e) => setF({ ...f, term: (e.target as HTMLInputElement).value })} />
        </Field>
        <Field label={t('نوع', 'Kind')}>
          <select class="a-input" value={f.kind} onChange={(e) => setF({ ...f, kind: (e.target as HTMLSelectElement).value as Term['kind'] })}>
            <option value="protect">{t('محافظت (نام برند/پلتفرم)', 'Protect (brand / platform name)')}</option>
            <option value="strip">{t('حذف (نام تأمین‌کننده)', 'Strip (supplier name)')}</option>
          </select>
        </Field>
        {f.kind === 'protect' &&
          locales
            .filter((l) => l !== 'en')
            .map((l) => (
              <Field key={l} label={t(`شکل در ${l}`, `Form in ${l}`)} hint={t('خالی = همان واژه', 'Empty = keep the term')}>
                <input class="a-input" dir="auto" value={f.localeForms?.[l] || ''} onInput={(e) => setF({ ...f, localeForms: { ...f.localeForms, [l]: (e.target as HTMLInputElement).value } })} />
              </Field>
            ))}
        <Field label={t('یادداشت', 'Note')}>
          <input class="a-input" value={f.note || ''} onInput={(e) => setF({ ...f, note: (e.target as HTMLInputElement).value })} />
        </Field>
      </div>
    </Modal>
  );
}
