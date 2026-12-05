import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { useApp } from '../state';
import { Badge, Btn, Card, Field, Modal, PageHead, useAction, useLoad } from '../ui';

interface S {
  markupPercent: number;
  smmMarkupPercent: number;
  digitalMarkupPercent: number;
  afnPerUsd: number;
  pointsPerUsd: number;
  referralRewardPoints: number;
  referralWelcomePoints: number;
  binanceUid: string;
  usdtBep20: string;
  usdcBep20: string;
  adminAdjustLimitUsd: number;
  providerBaseUrl: string;
  starsPerUsd: number;
  supportUsername: string;
  telegram: { botUsername: string | null; miniAppUrl: string | null; tokenSet: boolean };
  secrets: Record<string, string>;
}

const SECRET_LABELS: Record<string, [string, string]> = {
  providerApiKey: ['کلید API Hero-SMS (شماره مجازی)', 'Hero-SMS API key (virtual numbers)'],
  prosmmApiKey: ['کلید شبکه‌های اجتماعی', 'Social media API key'],
  prodsellerApiKey: ['کلید اکانت دیجیتال', 'Digital accounts API key'],
  hesabpayApiKey: ['کلید HesabPay', 'HesabPay API key'],
  binanceApiKey: ['کلید Binance', 'Binance API key'],
  binanceApiSecret: ['رمز Binance', 'Binance API secret'],
  catalogExportToken: ['توکن خروجی کاتالوگ', 'Catalog export token'],
  telegramBotToken: ['توکن ربات تلگرام (BotFather)', 'Telegram bot token (BotFather)'],
};

export function Settings() {
  const { t, lang, isOwner, me, refreshMe, toast } = useApp();
  const { busy, run } = useAction();
  const d = useLoad(() => api.get<S>('/settings'), []);
  const [f, setF] = useState<Record<string, any>>({});
  useEffect(() => {
    if (d.data) setF({ ...d.data, secrets: undefined });
  }, [d.data]);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [codes, setCodes] = useState<string[] | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [newBotToken, setNewBotToken] = useState<string | null>(null);

  const save = () =>
    run(
      'save',
      () => {
        const { secrets: _s, ...rest } = f;
        const body = { ...rest, ...Object.fromEntries(Object.entries(secrets).filter(([, v]) => v.trim())) };
        return api.post('/settings', body).then(() => {
          setSecrets({});
          return d.reload();
        });
      },
      t('ذخیره شد', 'Saved'),
    );
  const numIn = (k: string, label: string, step = '1') => (
    <Field label={label}>
      <input class="a-input" type="number" step={step} dir="ltr" value={f[k] ?? ''} onInput={(e) => setF({ ...f, [k]: Number((e.target as HTMLInputElement).value) })} />
    </Field>
  );
  const txtIn = (k: string, label: string) => (
    <Field label={label}>
      <input class="a-input" dir="ltr" value={f[k] ?? ''} onInput={(e) => setF({ ...f, [k]: (e.target as HTMLInputElement).value })} />
    </Field>
  );

  return (
    <>
      <PageHead title={t('تنظیمات و امنیت', 'Settings & security')} actions={isOwner && <Btn variant="primary" busy={busy === 'save'} onClick={() => void save()}>{t('ذخیره تنظیمات', 'Save settings')}</Btn>} />
      {!isOwner && <p class="a-muted">{t('فقط مالک می‌تواند تنظیمات را تغییر دهد.', 'Only the owner can change settings.')}</p>}

      <Card title={t('قیمت‌گذاری', 'Pricing')}>
        <fieldset class="a-form a-form--grid" disabled={!isOwner}>
          {numIn('markupPercent', t('سود شماره مجازی (٪)', 'Virtual numbers markup (%)'))}
          {numIn('smmMarkupPercent', t('سود شبکه‌های اجتماعی (٪)', 'Social media markup (%)'))}
          {numIn('digitalMarkupPercent', t('سود اکانت دیجیتال (٪)', 'Digital accounts markup (%)'))}
          {numIn('afnPerUsd', t('نرخ افغانی به دلار', 'AFN per USD'), '0.01')}
          {numIn('pointsPerUsd', t('امتیاز به ازای هر دلار', 'Points per USD'))}
          {numIn('referralRewardPoints', t('امتیاز معرف', 'Referrer reward (points)'))}
          {numIn('referralWelcomePoints', t('امتیاز خوش‌آمد', 'Welcome reward (points)'))}
          {numIn('adminAdjustLimitUsd', t('سقف تنظیم موجودی مدیران (دلار)', 'Staff adjustment limit (USD)'))}
        </fieldset>
      </Card>

      <Card title={t('پرداخت', 'Payments')}>
        <fieldset class="a-form a-form--grid" disabled={!isOwner}>
          {txtIn('binanceUid', 'Binance UID')}
          {txtIn('usdtBep20', 'USDT (BEP20)')}
          {txtIn('usdcBep20', 'USDC (BEP20)')}
          {txtIn('providerBaseUrl', t('آدرس Hero-SMS (پیش‌فرض https://hero-sms.com)', 'Hero-SMS URL (default https://hero-sms.com)'))}
        </fieldset>
      </Card>

      <Card title={t('تلگرام (ربات و مینی‌اپ)', 'Telegram (bot & Mini App)')}>
        <dl class="a-dl">
          <dt>{t('توکن ربات', 'Bot token')}</dt>
          <dd>{d.data?.telegram.tokenSet ? <Badge tone="good">{t('تنظیم شده', 'Set')}</Badge> : <Badge tone="warn">{t('تنظیم نشده', 'Not set')}</Badge>}</dd>
          <dt>{t('ربات', 'Bot')}</dt>
          <dd dir="ltr">{d.data?.telegram.botUsername ? `@${d.data.telegram.botUsername}` : '—'}</dd>
          <dt>{t('آدرس مینی‌اپ (برای BotFather)', 'Mini App URL (for BotFather)')}</dt>
          <dd dir="ltr">{d.data?.telegram.miniAppUrl || t('MINIAPP_URL یا PUBLIC_URL را تنظیم کنید', 'Set MINIAPP_URL or PUBLIC_URL')}</dd>
          <dt>{t('توکن API ربات', 'Bot API token')}</dt>
          <dd dir="ltr">{d.data?.secrets.botApiToken || t('تنظیم نشده', 'Not set')}</dd>
        </dl>
        <fieldset class="a-form a-form--grid" disabled={!isOwner}>
          {numIn('starsPerUsd', t('استارز به ازای هر دلار', 'Stars per USD'))}
          {txtIn('supportUsername', t('نام کاربری پشتیبانی تلگرام', 'Support Telegram username'))}
        </fieldset>
        <div class="a-btn-row">
          <Btn busy={busy === 'tgtest'} onClick={() => void run('tgtest', () => api.post('/telegram/test'), t('پیام آزمایشی ارسال شد', 'Test message sent'))}>
            {t('ارسال پیام آزمایشی به من', 'Send me a test message')}
          </Btn>
          {isOwner && (
            <Btn
              variant="ghost"
              busy={busy === 'rot'}
              onClick={() => {
                if (!confirm(t('توکن جدید ساخته شود؟ ربات تا وارد کردن توکن جدید قطع می‌شود.', 'Create a new token? The bot stops working until you set the new one.'))) return;
                void run('rot', () => api.post<{ token: string }>('/settings/bot-api-token/rotate')).then((r) => {
                  if (r) {
                    setNewBotToken(r.token);
                    void d.reload();
                  }
                });
              }}
            >
              {t('ساخت توکن API ربات', 'New bot API token')}
            </Btn>
          )}
        </div>
      </Card>

      <Card title={t('کلیدها و رمزها', 'Keys & secrets')}>
        <p class="a-card-note">{t('مقدار ذخیره‌شده هرگز نمایش داده نمی‌شود. برای تغییر، مقدار جدید را وارد کنید؛ خالی یعنی بدون تغییر.', 'Stored values are never shown. Type a new value to replace one; empty means unchanged.')}</p>
        <fieldset class="a-form a-form--grid" disabled={!isOwner}>
          {Object.entries(SECRET_LABELS).map(([k, [fa, en]]) => (
            <Field key={k} label={lang === 'fa' ? fa : en} hint={d.data?.secrets[k] ? t(`فعلی: ${d.data.secrets[k]}`, `Current: ${d.data.secrets[k]}`) : t('تنظیم نشده', 'Not set')}>
              <input class="a-input" type="password" dir="ltr" autoComplete="off" value={secrets[k] || ''} onInput={(e) => setSecrets({ ...secrets, [k]: (e.target as HTMLInputElement).value })} />
            </Field>
          ))}
        </fieldset>
      </Card>

      <Card title={t('امنیت حساب شما', 'Your account security')}>
        <dl class="a-dl">
          <dt>{t('تأیید دومرحله‌ای', 'Two-step verification')}</dt>
          <dd>{me?.totpEnabled ? <Badge tone="good">{t('فعال', 'On')}</Badge> : <Badge tone="warn">{t('خاموش', 'Off')}</Badge>}</dd>
          <dt>{t('کدهای بازیابی باقی‌مانده', 'Recovery codes left')}</dt>
          <dd class="a-num">{me?.totpEnabled ? me.recoveryCodesLeft : '—'}</dd>
        </dl>
        {me?.totpEnabled ? (
          <div class="a-form-row">
            <Field label={t('کد فعلی برای تأیید', 'Current code to confirm')}>
              <input class="a-input a-input--sm" dir="ltr" inputMode="numeric" value={mfaCode} onInput={(e) => setMfaCode((e.target as HTMLInputElement).value)} />
            </Field>
            <Btn busy={busy === 'codes'} disabled={!mfaCode} onClick={() => void run('codes', () => api.post<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes', { code: mfaCode })).then((r) => { if (r) { setCodes(r.recoveryCodes); setMfaCode(''); void refreshMe(); } })}>
              {t('ساخت کدهای بازیابی جدید', 'New recovery codes')}
            </Btn>
            {me.user.role !== 'owner' && (
              <Btn variant="danger" busy={busy === 'off'} disabled={!mfaCode} onClick={() => void run('off', () => api.post('/auth/2fa/disable', { code: mfaCode }), t('خاموش شد', 'Turned off')).then(() => { setMfaCode(''); void refreshMe(); })}>
                {t('خاموش کردن', 'Turn off')}
              </Btn>
            )}
          </div>
        ) : (
          <p class="a-muted">{t('برای فعال‌سازی، از حساب خارج و دوباره وارد شوید یا با مالک تماس بگیرید.', 'To turn it on, sign out and back in, or ask the owner.')}</p>
        )}
        <div class="a-btn-row">
          <Btn variant="ghost" busy={busy === 'rev'} onClick={() => void run('rev', () => api.post<{ revoked: number }>('/auth/sessions/revoke-others')).then((r) => r && toast(t(`${r.revoked} نشست دیگر بسته شد`, `${r.revoked} other sessions signed out`)))}>
            {t('خروج از همه دستگاه‌های دیگر', 'Sign out all other devices')}
          </Btn>
        </div>
      </Card>

      {newBotToken && (
        <Modal title={t('توکن API ربات', 'Bot API token')} onClose={() => setNewBotToken(null)} footer={<Btn variant="primary" onClick={() => setNewBotToken(null)}>{t('کپی کردم', 'Copied')}</Btn>}>
          <p class="a-muted">{t('فقط همین یک‌بار نمایش داده می‌شود. در ترمینال اجرا کنید:', 'Shown once. Run in a terminal:')}</p>
          <pre class="a-codes" dir="ltr">{`npx tgcloud run lib/setup_server '{ url: "${(d.data?.telegram.miniAppUrl || 'https://your-domain').replace(/\/panel$/, '')}", token: "${newBotToken}" }'`}</pre>
        </Modal>
      )}

      {codes && (
        <Modal title={t('کدهای بازیابی جدید', 'New recovery codes')} onClose={() => setCodes(null)} footer={<Btn variant="primary" onClick={() => setCodes(null)}>{t('ذخیره کردم', 'Saved')}</Btn>}>
          <p class="a-muted">{t('کدهای قبلی دیگر کار نمی‌کنند.', 'Your previous codes no longer work.')}</p>
          <ol class="a-codes" dir="ltr">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
        </Modal>
      )}
    </>
  );
}
