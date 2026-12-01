import { useEffect, useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, Field, Modal, PageHead, Pager, Toggle, cx, num, statusTone, useAction, useAgo, useDebounced, useLoad, usd4 } from '../ui';

interface Row {
  id: number;
  vendorId: string;
  vendorName: string;
  vendorItemId: string;
  type: string;
  category: string | null;
  categoryOrigin: string;
  status: string;
  translationState: string;
  sourceTitle: string;
  titles: Record<string, string>;
  wholesaleUsd: number;
  retailUsd: number;
  stock: number | null;
  featured: boolean;
  visible: boolean;
  locked: string[];
  priceAlert: string | null;
  updatedAt: number;
}

const LOCALE_LABEL: Record<string, [string, string]> = { fa: ['فارسی', 'Persian'], en: ['انگلیسی', 'English'], ar: ['عربی', 'Arabic'], ru: ['روسی', 'Russian'], tr: ['ترکی', 'Turkish'] };
const RTL = new Set(['fa', 'ar']);

export function Catalog() {
  const { t, lang } = useApp();
  const ago = useAgo();
  const { busy, run } = useAction();
  const init = new URLSearchParams(location.search);
  const [f, setF] = useState({ type: '', vendor: '', status: '', tstate: '', alert: init.get('alert') || '', q: '' });
  const q = useDebounced(f.q);
  const [page, setPage] = useState(0);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const list = useLoad(() => api.get<{ items: Row[]; total: number; totalPages: number; page: number }>(`/catalog/items${qs({ ...f, q, page })}`), [f.type, f.vendor, f.status, f.tstate, f.alert, q, page]);
  const vendors = useLoad(() => api.get<{ vendors: Array<{ id: string; name: string }> }>('/vendors'), []);
  useEffect(() => setPage(0), [f.type, f.vendor, f.status, f.tstate, f.alert, q]);
  useEffect(() => setSel(new Set()), [list.data]);

  const set = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.target as HTMLInputElement).value });
  const items = list.data?.items || [];
  const allSel = items.length > 0 && items.every((i) => sel.has(i.id));
  const bulk = (action: string, extra: Record<string, unknown> = {}) =>
    run(`bulk:${action}`, () => api.post<{ affected: number }>('/catalog/items/bulk', { action, ids: [...sel], ...extra }).then((r) => { void list.reload(); return r; }), t('انجام شد', 'Done'));

  return (
    <>
      <PageHead title={t('محصولات', 'Products')} sub={t(`${num(list.data?.total || 0)} محصول در کاتالوگ یکپارچه`, `${num(list.data?.total || 0)} products in the unified catalog`)} />
      <Card pad={false}>
        <div class="a-filters">
          <input class="a-input" type="search" placeholder={t('جستجو در عنوان، شناسه یا ترجمه…', 'Search title, id or translation…')} value={f.q} onInput={set('q')} />
          <select class="a-input" value={f.type} onChange={set('type')}>
            <option value="">{t('همه بخش‌ها', 'All sections')}</option>
            <option value="smm">{t('شبکه‌های اجتماعی', 'Social media')}</option>
            <option value="digital">{t('اکانت دیجیتال', 'Digital accounts')}</option>
          </select>
          <select class="a-input" value={f.vendor} onChange={set('vendor')}>
            <option value="">{t('همه تأمین‌کنندگان', 'All vendors')}</option>
            {(vendors.data?.vendors || []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select class="a-input" value={f.status} onChange={set('status')}>
            <option value="">{t('همه وضعیت‌ها', 'Any status')}</option>
            {['published', 'draft', 'out_of_stock', 'archived'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select class="a-input" value={f.tstate} onChange={set('tstate')}>
            <option value="">{t('هر وضعیت ترجمه', 'Any translation')}</option>
            {['complete', 'partial', 'pending', 'failed'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <Toggle checked={f.alert === '1'} onChange={(v) => setF({ ...f, alert: v ? '1' : '' })} label={t('فقط هشدار قیمت', 'Price alerts only')} />
        </div>
        {sel.size > 0 && (
          <div class="a-bulkbar" role="toolbar">
            <strong>{t(`${num(sel.size)} انتخاب شده`, `${num(sel.size)} selected`)}</strong>
            <Btn small busy={busy === 'bulk:publish'} onClick={() => void bulk('publish')}>{t('انتشار', 'Publish')}</Btn>
            <Btn small busy={busy === 'bulk:unpublish'} onClick={() => void bulk('unpublish')}>{t('پیش‌نویس', 'Unpublish')}</Btn>
            <Btn small busy={busy === 'bulk:archive'} onClick={() => void bulk('archive')}>{t('بایگانی', 'Archive')}</Btn>
            <Btn small busy={busy === 'bulk:retranslate'} onClick={() => void bulk('retranslate')}>{t('ترجمه دوباره', 'Retranslate')}</Btn>
            <Btn small busy={busy === 'bulk:feature'} onClick={() => void bulk('feature')}>{t('ویژه', 'Feature')}</Btn>
            <Btn small busy={busy === 'bulk:clear_alert'} onClick={() => void bulk('clear_alert')}>{t('رفع هشدار', 'Clear alert')}</Btn>
            <Btn small busy={busy === 'bulk:unlock'} onClick={() => void bulk('unlock')}>{t('آزاد کردن قفل‌ها', 'Unlock all')}</Btn>
          </div>
        )}
        {items.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th class="a-check">
                    <input type="checkbox" aria-label={t('انتخاب همه', 'Select all')} checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(items.map((i) => i.id)))} />
                  </th>
                  <th>{t('محصول', 'Product')}</th>
                  <th>{t('وضعیت', 'Status')}</th>
                  <th>{t('ترجمه', 'Translation')}</th>
                  <th class="num">{t('عمده', 'Cost')}</th>
                  <th class="num">{t('فروش', 'Retail')}</th>
                  <th>{t('بروزرسانی', 'Updated')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} class={cx('is-click', sel.has(r.id) && 'is-sel')} onClick={() => setOpen(r.id)}>
                    <td class="a-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`#${r.id}`}
                        checked={sel.has(r.id)}
                        onChange={() => {
                          const n = new Set(sel);
                          n.has(r.id) ? n.delete(r.id) : n.add(r.id);
                          setSel(n);
                        }}
                      />
                    </td>
                    <td class="a-prod">
                      <strong dir="auto">{r.titles[lang] || r.titles.en || r.sourceTitle}</strong>
                      <span class="a-sub">
                        #{r.id} · {r.vendorName} · {r.category || '—'}
                        {r.featured && ` · ★`}
                        {r.locked.length > 0 && ` · 🔒 ${r.locked.join(', ')}`}
                      </span>
                    </td>
                    <td>
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                      {r.priceAlert && <Badge tone="bad">{t('قیمت مشکوک', 'Price alert')}</Badge>}
                    </td>
                    <td>
                      <Badge tone={statusTone(r.translationState === 'complete' ? 'ok' : r.translationState)}>{r.translationState}</Badge>
                    </td>
                    <td class="num">{usd4(r.wholesaleUsd)}</td>
                    <td class="num">
                      <strong>{usd4(r.retailUsd)}</strong>
                    </td>
                    <td>{ago(r.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={list.loading ? t('در حال بارگذاری…', 'Loading…') : t('محصولی پیدا نشد', 'No products found')} sub={t('فیلترها را تغییر دهید یا یک همگام‌سازی اجرا کنید.', 'Adjust the filters or run a sync.')} />
        )}
        <Pager page={list.data?.page || 0} totalPages={list.data?.totalPages || 1} onPage={setPage} />
      </Card>
      {open !== null && <ItemEditor id={open} onClose={() => setOpen(null)} onChanged={() => void list.reload()} />}
    </>
  );
}

interface Detail {
  item: Record<string, any>;
  translations: Array<{ locale: string; field: string; text: string; origin: string; locked: number; model: string | null; current: boolean }>;
  job: Record<string, any> | null;
  locales: string[];
  categories: Array<{ id: number; slug: string }>;
}

function ItemEditor({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { t, lang, isOwner } = useApp();
  const { busy, run } = useAction();
  const d = useLoad(() => api.get<Detail>(`/catalog/items/${id}`), [id]);
  const [tab, setTab] = useState<'text' | 'commerce' | 'raw'>('text');
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [com, setCom] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!d.data) return;
    const m: Record<string, Record<string, string>> = {};
    for (const tr of d.data.translations) (m[tr.locale] ??= {})[tr.field] = tr.text;
    setDrafts(m);
    const it = d.data.item;
    setCom({
      categoryId: it.category_id,
      status: it.status,
      featured: !!it.featured,
      visible: !!it.visible,
      retailOverrideUsd: it.retail_override_micros ? it.retail_override_micros / 1e6 : '',
      markupOverridePercent: it.markup_override_percent ?? '',
      locked: it.locked as string[],
    });
  }, [d.data]);

  if (!d.data) return <Modal title={`#${id}`} onClose={onClose} wide><div class="a-skel" style="height:240px" /></Modal>;
  const it = d.data.item;
  const fields = it.service_type === 'digital' ? ['title', 'description', 'instructions'] : ['title', 'group'];
  const fieldLabel: Record<string, [string, string]> = { title: ['عنوان', 'Title'], group: ['گروه', 'Group'], description: ['توضیحات', 'Description'], instructions: ['راهنمای فعال‌سازی', 'Activation instructions'] };
  const originLabel = (o: string) =>
    ({ ai: t('هوش مصنوعی', 'AI'), admin: t('ویرایش مدیر', 'Admin edit'), vendor: t('از تأمین‌کننده', 'From vendor'), seed: t('پیش‌فرض', 'Default') })[o] || o;
  const meta = (l: string, f: string) => d.data!.translations.find((x) => x.locale === l && x.field === f);
  const source: Record<string, string> = { title: it.source_title, group: it.source_group, description: it.source_description, instructions: it.source_instructions };

  const saveLocale = (l: string) =>
    run(`loc:${l}`, () => api.put(`/catalog/items/${id}/translations/${l}`, { fields: Object.fromEntries(fields.map((f) => [f, drafts[l]?.[f] ?? ''])) }).then(() => { void d.reload(); onChanged(); }), t('ذخیره و قفل شد', 'Saved & locked'));
  const unlockLocale = (l: string) =>
    run(`unl:${l}`, () => api.put(`/catalog/items/${id}/translations/${l}`, { fields: {}, unlock: fields }).then(() => { void d.reload(); onChanged(); }), t('قفل باز شد و دوباره ترجمه می‌شود', 'Unlocked — will be re-translated'));
  const saveCommerce = () =>
    run(
      'com',
      () =>
        api.patch(`/catalog/items/${id}`, {
          categoryId: com.categoryId !== it.category_id ? com.categoryId : undefined,
          status: com.status !== it.status ? com.status : undefined,
          featured: com.featured !== !!it.featured ? com.featured : undefined,
          visible: com.visible !== !!it.visible ? com.visible : undefined,
          ...(isOwner ? { retailOverrideUsd: com.retailOverrideUsd === '' ? null : Number(com.retailOverrideUsd), markupOverridePercent: com.markupOverridePercent === '' ? null : Number(com.markupOverridePercent) } : {}),
          locked: com.locked,
          clearPriceAlert: com.clearPriceAlert || undefined,
        }).then(() => { void d.reload(); onChanged(); }),
      t('ذخیره شد', 'Saved'),
    );
  const lockToggle = (k: string) => (
    <Toggle checked={com.locked?.includes(k)} onChange={(v) => setCom({ ...com, locked: v ? [...(com.locked || []), k] : (com.locked || []).filter((x: string) => x !== k) })} label={t('قفل', 'Lock')} />
  );

  return (
    <Modal title={`#${id} · ${it.vendor_name || it.vendor_id}`} onClose={onClose} wide>
      <div class="a-tabs" role="tablist">
        {(['text', 'commerce', 'raw'] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} class={cx(tab === k && 'on')} onClick={() => setTab(k)}>
            {k === 'text' ? t('متن در ۵ زبان', 'Text in 5 languages') : k === 'commerce' ? t('قیمت و نمایش', 'Price & visibility') : t('داده خام تأمین‌کننده', 'Raw vendor data')}
          </button>
        ))}
      </div>

      {tab === 'text' && (
        <>
          <div class="a-source">
            <span class="a-field-label">{t('متن منبع (پاک‌شده از نام تأمین‌کننده)', 'Source text (supplier name removed)')}</span>
            {fields.map((f) => source[f] && (
              <p key={f} dir="auto">
                <span class="a-sub">{lang === 'fa' ? fieldLabel[f][0] : fieldLabel[f][1]}: </span>
                {source[f]}
              </p>
            ))}
            {d.data.job?.last_error && <p class="a-error">{d.data.job.last_error}</p>}
          </div>
          <div class="a-locales">
            {d.data.locales.map((l) => {
              const anyLocked = fields.some((f) => meta(l, f)?.locked);
              return (
                <div key={l} class="a-locale">
                  <div class="a-locale-head">
                    <strong>{lang === 'fa' ? LOCALE_LABEL[l]?.[0] || l : LOCALE_LABEL[l]?.[1] || l}</strong>
                    <span class="a-sub">
                      {fields.map((f) => meta(l, f)).filter(Boolean).map((m) => `${originLabel(m!.origin)}${m!.locked ? ' 🔒' : ''}${m!.current ? '' : ' · ' + t('قدیمی', 'stale')}`)[0] || t('ترجمه نشده', 'not translated')}
                    </span>
                  </div>
                  {fields.map((f) => (
                    <Field key={f} label={lang === 'fa' ? fieldLabel[f][0] : fieldLabel[f][1]}>
                      {f === 'title' || f === 'group' ? (
                        <input class="a-input" dir={RTL.has(l) ? 'rtl' : 'ltr'} value={drafts[l]?.[f] || ''} onInput={(e) => setDrafts({ ...drafts, [l]: { ...drafts[l], [f]: (e.target as HTMLInputElement).value } })} />
                      ) : (
                        <textarea class="a-input" rows={3} dir={RTL.has(l) ? 'rtl' : 'ltr'} value={drafts[l]?.[f] || ''} onInput={(e) => setDrafts({ ...drafts, [l]: { ...drafts[l], [f]: (e.target as HTMLTextAreaElement).value } })} />
                      )}
                    </Field>
                  ))}
                  <div class="a-btn-row">
                    <Btn small variant="primary" busy={busy === `loc:${l}`} onClick={() => void saveLocale(l)}>
                      {t('ذخیره و قفل', 'Save & lock')}
                    </Btn>
                    {anyLocked && (
                      <Btn small variant="ghost" busy={busy === `unl:${l}`} onClick={() => void unlockLocale(l)}>
                        {t('باز کردن قفل', 'Unlock')}
                      </Btn>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div class="a-btn-row">
            <Btn busy={busy === 'rt'} onClick={() => void run('rt', () => api.post('/ai/retranslate', { ids: [id] }).then(() => d.reload()), t('در صف ترجمه قرار گرفت', 'Queued for translation'))}>
              {t('ترجمه دوباره سلول‌های بازِ این محصول', 'Re-translate unlocked cells')}
            </Btn>
          </div>
        </>
      )}

      {tab === 'commerce' && (
        <div class="a-form">
          {it.price_alert && (
            <div class="a-callout a-callout--bad">
              {t('قیمت جدید تأمین‌کننده مشکوک بود و اعمال نشد:', 'The vendor’s new price looked wrong and was not applied:')} <code dir="ltr">{it.price_alert}</code>
              <Toggle checked={!!com.clearPriceAlert} onChange={(v) => setCom({ ...com, clearPriceAlert: v })} label={t('رفع هشدار', 'Clear alert')} />
            </div>
          )}
          <dl class="a-dl">
            <dt>{t('قیمت عمده', 'Wholesale')}</dt>
            <dd class="a-num">{usd4(it.wholesaleUsd)} {it.service_type === 'smm' && <span class="a-sub">/ 1000</span>}</dd>
            <dt>{t('قیمت فروش فعلی', 'Current retail')}</dt>
            <dd class="a-num"><strong>{usd4(it.retailUsd)}</strong></dd>
            <dt>{t('موجودی', 'Stock')}</dt>
            <dd>{it.stock === null ? t('نامحدود/نامشخص', 'unlimited / unknown') : num(it.stock)}</dd>
          </dl>
          <div class="a-field-row">
            <Field label={t('دسته‌بندی', 'Category')} hint={it.category_origin === 'ai' ? t('انتخاب‌شده توسط هوش مصنوعی', 'Chosen by AI') : undefined}>
              <select class="a-input" value={com.categoryId ?? ''} onChange={(e) => setCom({ ...com, categoryId: Number((e.target as HTMLSelectElement).value) })}>
                {d.data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.slug}
                  </option>
                ))}
              </select>
            </Field>
            {lockToggle('category')}
          </div>
          <div class="a-field-row">
            <Field label={t('وضعیت', 'Status')}>
              <select class="a-input" value={com.status} onChange={(e) => setCom({ ...com, status: (e.target as HTMLSelectElement).value })}>
                {['published', 'draft', 'out_of_stock', 'archived'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            {lockToggle('status')}
          </div>
          <div class="a-field-row">
            <Toggle checked={!!com.featured} onChange={(v) => setCom({ ...com, featured: v })} label={t('ویژه (اول لیست)', 'Featured (listed first)')} />
            <Toggle checked={!!com.visible} onChange={(v) => setCom({ ...com, visible: v })} label={t('نمایش به مشتری', 'Visible to customers')} />
          </div>
          <fieldset class="a-field-row" disabled={!isOwner}>
            <Field label={t('قیمت فروش ثابت (دلار)', 'Fixed retail price (USD)')} hint={t('خالی = عمده × سود', 'Empty = cost × markup')}>
              <input class="a-input" type="number" step="0.0001" dir="ltr" value={com.retailOverrideUsd} onInput={(e) => setCom({ ...com, retailOverrideUsd: (e.target as HTMLInputElement).value })} />
            </Field>
            <Field label={t('سود اختصاصی (٪)', 'Own markup (%)')}>
              <input class="a-input" type="number" dir="ltr" value={com.markupOverridePercent} onInput={(e) => setCom({ ...com, markupOverridePercent: (e.target as HTMLInputElement).value })} />
            </Field>
            {lockToggle('price')}
          </fieldset>
          <p class="a-sub">{t('فیلدهای قفل‌شده در همگام‌سازی بعدی بازنویسی نمی‌شوند.', 'Locked fields are never overwritten by the next sync.')}</p>
          <div class="a-btn-row">
            <Btn variant="primary" busy={busy === 'com'} onClick={() => void saveCommerce()}>
              {t('ذخیره', 'Save')}
            </Btn>
          </div>
        </div>
      )}

      {tab === 'raw' && (
        <pre class="a-pre" dir="ltr">
          {JSON.stringify({ vendor_item_id: it.vendor_item_id, attrs: it.attrs, source: it.source_json }, null, 2)}
        </pre>
      )}
    </Modal>
  );
}

