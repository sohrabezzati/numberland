import { useState } from 'preact/hooks';
import { api } from '../api';
import { useApp } from '../state';
import { Btn, Card, Field, PageHead, num, useAction } from '../ui';

export function Broadcast() {
  const { t } = useApp();
  const { busy, run } = useAction();
  const [f, setF] = useState({ titleFa: '', bodyFa: '', titleEn: '', bodyEn: '' });
  const set = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.target as HTMLInputElement).value });
  const send = () => {
    if (!confirm(t('این پیام برای همه کاربران فعال ارسال شود؟', 'Send this notification to every active user?'))) return;
    void run('send', () => api.post<{ sent: number }>('/broadcast', f)).then((r) => {
      if (r) {
        alertSent(r.sent);
        setF({ titleFa: '', bodyFa: '', titleEn: '', bodyEn: '' });
      }
    });
  };
  const { toast } = useApp();
  const alertSent = (n: number) => toast(t(`برای ${num(n)} کاربر ارسال شد`, `Sent to ${num(n)} users`));

  return (
    <>
      <PageHead title={t('اطلاع‌رسانی', 'Broadcast')} sub={t('اعلان درون‌برنامه‌ای برای همه کاربران فعال', 'In-app notification to every active user')} />
      <Card>
        <div class="a-form a-form--grid">
          <Field label={t('عنوان فارسی', 'Persian title')}>
            <input class="a-input" dir="rtl" value={f.titleFa} onInput={set('titleFa')} />
          </Field>
          <Field label={t('عنوان انگلیسی', 'English title')}>
            <input class="a-input" dir="ltr" value={f.titleEn} onInput={set('titleEn')} />
          </Field>
          <Field label={t('متن فارسی', 'Persian message')}>
            <textarea class="a-input" rows={4} dir="rtl" value={f.bodyFa} onInput={set('bodyFa')} />
          </Field>
          <Field label={t('متن انگلیسی', 'English message')}>
            <textarea class="a-input" rows={4} dir="ltr" value={f.bodyEn} onInput={set('bodyEn')} />
          </Field>
        </div>
        <div class="a-btn-row">
          <Btn variant="primary" busy={busy === 'send'} disabled={!f.titleEn || !f.bodyEn} onClick={send}>
            {t('ارسال', 'Send')}
          </Btn>
        </div>
      </Card>
    </>
  );
}
