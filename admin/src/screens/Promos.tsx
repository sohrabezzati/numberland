import { useState } from 'preact/hooks';
import { api } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Empty, Field, PageHead, Toggle, num, useAction, useLoad, usd } from '../ui';

interface Promo {
  id: number;
  code: string;
  titleEn: string;
  titleFa: string;
  rewardType: 'points' | 'wallet';
  rewardValue: number;
  maxUses: number;
  usedCount: number;
  featured: boolean;
  active: boolean;
}

export function Promos() {
  const { t, lang } = useApp();
  const { busy, run } = useAction();
  const d = useLoad(() => api.get<{ promos: Promo[] }>('/promos'), []);
  const [f, setF] = useState({ code: '', titleFa: '', titleEn: '', rewardType: 'points', rewardValue: '', maxUses: '100', featured: false });
  const set = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.target as HTMLInputElement).value });

  return (
    <>
      <PageHead title={t('کدهای هدیه', 'Promo codes')} />
      <Card title={t('کد جدید', 'New code')}>
        <div class="a-form a-form--grid">
          <Field label={t('کد', 'Code')}>
            <input class="a-input" dir="ltr" value={f.code} onInput={set('code')} />
          </Field>
          <Field label={t('عنوان فارسی', 'Persian title')}>
            <input class="a-input" dir="rtl" value={f.titleFa} onInput={set('titleFa')} />
          </Field>
          <Field label={t('عنوان انگلیسی', 'English title')}>
            <input class="a-input" dir="ltr" value={f.titleEn} onInput={set('titleEn')} />
          </Field>
          <Field label={t('نوع جایزه', 'Reward')}>
            <select class="a-input" value={f.rewardType} onChange={set('rewardType')}>
              <option value="points">{t('امتیاز', 'Points')}</option>
              <option value="wallet">{t('اعتبار کیف پول (سنت)', 'Wallet credit (cents)')}</option>
            </select>
          </Field>
          <Field label={t('مقدار', 'Value')}>
            <input class="a-input" type="number" dir="ltr" value={f.rewardValue} onInput={set('rewardValue')} />
          </Field>
          <Field label={t('حداکثر استفاده', 'Max uses')}>
            <input class="a-input" type="number" dir="ltr" value={f.maxUses} onInput={set('maxUses')} />
          </Field>
          <Toggle checked={f.featured} onChange={(v) => setF({ ...f, featured: v })} label={t('نمایش ویژه در خانه', 'Feature on home')} />
        </div>
        <div class="a-btn-row">
          <Btn
            variant="primary"
            busy={busy === 'add'}
            onClick={() =>
              void run('add', () => api.post('/promos', { ...f, rewardValue: Number(f.rewardValue), maxUses: Number(f.maxUses) }), t('ساخته شد', 'Created')).then((r) => {
                if (r) {
                  setF({ ...f, code: '', titleFa: '', titleEn: '', rewardValue: '' });
                  void d.reload();
                }
              })
            }
          >
            {t('ساخت کد', 'Create code')}
          </Btn>
        </div>
      </Card>
      <Card pad={false}>
        {d.data?.promos.length ? (
          <div class="a-table-wrap">
            <table class="a-table">
              <thead>
                <tr>
                  <th>{t('کد', 'Code')}</th>
                  <th>{t('عنوان', 'Title')}</th>
                  <th class="num">{t('جایزه', 'Reward')}</th>
                  <th class="num">{t('استفاده', 'Used')}</th>
                  <th>{t('فعال', 'Active')}</th>
                  <th>{t('ویژه', 'Featured')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {d.data.promos.map((p) => (
                  <tr key={p.id}>
                    <td dir="ltr" class="a-start a-num">
                      <strong>{p.code}</strong>
                    </td>
                    <td dir="auto">{lang === 'fa' ? p.titleFa : p.titleEn}</td>
                    <td class="num">{p.rewardType === 'wallet' ? usd(p.rewardValue) : `${num(p.rewardValue)} pt`}</td>
                    <td class="num">
                      {num(p.usedCount)} / {num(p.maxUses)}
                    </td>
                    <td>
                      <Toggle checked={p.active} onChange={(v) => void run(`a${p.id}`, () => api.patch(`/promos/${p.id}`, { active: v }).then(() => d.reload()))} />
                    </td>
                    <td>
                      <Toggle checked={p.featured} onChange={(v) => void run(`f${p.id}`, () => api.patch(`/promos/${p.id}`, { featured: v }).then(() => d.reload()))} />
                    </td>
                    <td class="a-end">
                      {p.usedCount === 0 ? (
                        <Btn small variant="ghost" onClick={() => confirm(t('حذف شود؟', 'Delete?')) && void run(`d${p.id}`, () => api.del(`/promos/${p.id}`).then(() => d.reload()), t('حذف شد', 'Deleted'))}>
                          {t('حذف', 'Delete')}
                        </Btn>
                      ) : (
                        <Badge>{t('استفاده‌شده', 'In use')}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title={t('هنوز کدی ساخته نشده', 'No promo codes yet')} />
        )}
      </Card>
    </>
  );
}
