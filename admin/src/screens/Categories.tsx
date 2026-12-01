import { useState } from 'preact/hooks';
import { api, qs } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Field, Modal, PageHead, Toggle, num, useAction, useLoad } from '../ui';

interface Cat {
  id: number;
  slug: string;
  service_type: 'smm' | 'digital';
  icon: string | null;
  sort_order: number;
  active: number;
  origin: string;
  published: number;
  names: Record<string, string>;
}

export function Categories() {
  const { t, lang } = useApp();
  const { busy, run } = useAction();
  const [type, setType] = useState<'smm' | 'digital'>('smm');
  const d = useLoad(() => api.get<{ categories: Cat[]; locales: string[] }>(`/catalog/categories${qs({ type })}`), [type]);
  const [edit, setEdit] = useState<Partial<Cat> & { isNew?: boolean } | null>(null);

  const save = () =>
    run(
      'save',
      () =>
        edit!.isNew
          ? api.post('/catalog/categories', { serviceType: type, slug: edit!.slug, icon: edit!.icon, sortOrder: edit!.sort_order, names: edit!.names })
          : api.patch(`/catalog/categories/${edit!.id}`, { icon: edit!.icon, sortOrder: edit!.sort_order, active: !!edit!.active, names: edit!.names }),
      t('ذخیره شد', 'Saved'),
    ).then((r) => {
      if (r) {
        setEdit(null);
        void d.reload();
      }
    });

  return (
    <>
      <PageHead
        title={t('دسته‌بندی‌ها', 'Categories')}
        sub={t('نام هر دسته در ۵ زبان؛ زبان‌های خالی خودکار ترجمه می‌شوند.', 'Each category is named in 5 languages; empty ones are filled by AI.')}
        actions={
          <>
            <div class="a-seg">
              <button type="button" class={type === 'smm' ? 'on' : ''} onClick={() => setType('smm')}>
                {t('شبکه‌های اجتماعی', 'Social media')}
              </button>
              <button type="button" class={type === 'digital' ? 'on' : ''} onClick={() => setType('digital')}>
                {t('اکانت دیجیتال', 'Digital')}
              </button>
            </div>
            <Btn variant="primary" onClick={() => setEdit({ isNew: true, active: 1, sort_order: 50, names: {} })}>
              {t('دسته جدید', 'New category')}
            </Btn>
          </>
        }
      />
      <Card pad={false}>
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr>
                <th>{t('نام', 'Name')}</th>
                <th>{t('شناسه', 'Slug')}</th>
                <th class="num">{t('ترتیب', 'Order')}</th>
                <th class="num">{t('منتشرشده', 'Published')}</th>
                <th>{t('وضعیت', 'Status')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(d.data?.categories || []).map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong dir="auto">{c.names[lang] || c.names.en || c.slug}</strong>
                    <span class="a-sub">{(d.data?.locales || []).filter((l) => !c.names[l]).length ? t('ترجمه ناقص', 'missing translations') : ''}</span>
                  </td>
                  <td dir="ltr" class="a-start a-num">{c.slug}</td>
                  <td class="num">{c.sort_order}</td>
                  <td class="num">{num(c.published)}</td>
                  <td>{c.active ? <Badge tone="good">{t('فعال', 'Active')}</Badge> : <Badge>{t('غیرفعال', 'Hidden')}</Badge>}</td>
                  <td class="a-end">
                    <Btn small variant="ghost" onClick={() => setEdit({ ...c, names: { ...c.names } })}>
                      {t('ویرایش', 'Edit')}
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {edit && (
        <Modal
          title={edit.isNew ? t('دسته جدید', 'New category') : edit.slug || ''}
          onClose={() => setEdit(null)}
          footer={
            <>
              {!edit.isNew && !String(edit.slug).endsWith('-other') && (
                <Btn
                  variant="danger"
                  onClick={() =>
                    confirm(t('حذف شود؟ محصولات به «سایر» منتقل می‌شوند.', 'Delete? Its products move to “other”.')) &&
                    void run('del', () => api.del(`/catalog/categories/${edit.id}`), t('حذف شد', 'Deleted')).then(() => {
                      setEdit(null);
                      void d.reload();
                    })
                  }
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
              <Field label={t('شناسه (لاتین)', 'Slug (latin)')} hint={`${type}-…`}>
                <input class="a-input" dir="ltr" value={edit.slug || ''} onInput={(e) => setEdit({ ...edit, slug: (e.target as HTMLInputElement).value })} />
              </Field>
            )}
            {(d.data?.locales || ['fa', 'en', 'ar', 'ru', 'tr']).map((l) => (
              <Field key={l} label={`${t('نام', 'Name')} · ${l}`}>
                <input class="a-input" dir={l === 'fa' || l === 'ar' ? 'rtl' : 'ltr'} value={edit.names?.[l] || ''} onInput={(e) => setEdit({ ...edit, names: { ...edit.names, [l]: (e.target as HTMLInputElement).value } })} />
              </Field>
            ))}
            <Field label={t('آیکون', 'Icon key')} hint="telegram, instagram, ai, vpn…">
              <input class="a-input" dir="ltr" value={edit.icon || ''} onInput={(e) => setEdit({ ...edit, icon: (e.target as HTMLInputElement).value })} />
            </Field>
            <Field label={t('ترتیب نمایش', 'Sort order')}>
              <input class="a-input" type="number" dir="ltr" value={edit.sort_order ?? 0} onInput={(e) => setEdit({ ...edit, sort_order: Number((e.target as HTMLInputElement).value) })} />
            </Field>
            {!edit.isNew && <Toggle checked={!!edit.active} onChange={(v) => setEdit({ ...edit, active: v ? 1 : 0 })} label={t('نمایش در فروشگاه', 'Shown in the store')} />}
          </div>
        </Modal>
      )}
    </>
  );
}
