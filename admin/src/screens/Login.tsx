import { useEffect, useMemo, useState } from 'preact/hooks';
import qrcode from 'qrcode-generator';
import { BrandMark } from '../../../src/components/brand/BrandMark';
import { api } from '../api';
import { useApp } from '../state';
import { Btn, Field } from '../ui';

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  }, [text]);
  // Generated locally from our own otpauth URI (no user HTML).
  return <div class="a-qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Login() {
  const { me, refreshMe, t, lang, setLang, logout, toast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);
  const step = recovery ? 'recovery' : !me ? 'password' : me.mfa === 'enroll' ? 'enroll' : 'code';

  useEffect(() => {
    setError('');
    setCode('');
    if (step === 'enroll' && !setup) {
      api
        .post<{ secret: string; otpauthUri: string }>('/auth/2fa/setup')
        .then(setSetup)
        .catch((e: Error) => setError(e.message));
    }
  }, [step]);

  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (step === 'password') {
        await api.post('/auth/login', { email, password });
        setPassword('');
        await refreshMe();
      } else if (step === 'code') {
        const r = await api.post<{ recoveryCodesLeft: number }>('/auth/2fa', { code });
        if (r.recoveryCodesLeft <= 3) toast(t(`فقط ${r.recoveryCodesLeft} کد بازیابی باقی مانده است.`, `Only ${r.recoveryCodesLeft} recovery codes left.`), 'info');
        await refreshMe();
      } else if (step === 'enroll') {
        const r = await api.post<{ recoveryCodes: string[] }>('/auth/2fa/enable', { code });
        setRecovery(r.recoveryCodes);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const finishRecovery = async () => {
    setRecovery(null);
    await refreshMe();
  };

  return (
    <div class="a-auth">
      <div class="a-auth-card">
        <div class="a-auth-brand">
          <BrandMark size={44} />
          <div>
            <strong>{t('پنل مدیریت گلیم', 'Gelim Admin')}</strong>
            <span>{t('فقط برای مدیران', 'Authorized staff only')}</span>
          </div>
          <button type="button" class="a-link-btn a-auth-lang" onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}>
            {lang === 'fa' ? 'English' : 'فارسی'}
          </button>
        </div>

        {step === 'recovery' && recovery ? (
          <div class="a-auth-body">
            <h1>{t('کدهای بازیابی را نگه دارید', 'Save your recovery codes')}</h1>
            <p class="a-muted">
              {t(
                'اگر به برنامه احراز هویت دسترسی نداشتید، هر کدام از این کدها یک بار جای کد ۶ رقمی را می‌گیرد. آن‌ها را در جای امنی نگه دارید؛ دوباره نمایش داده نمی‌شوند.',
                'If you lose your authenticator, each code below works once in place of the 6-digit code. Store them somewhere safe — they will not be shown again.',
              )}
            </p>
            <ol class="a-codes" dir="ltr">
              {recovery.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ol>
            <div class="a-auth-actions">
              <Btn onClick={() => navigator.clipboard?.writeText(recovery.join('\n')).then(() => toast(t('کپی شد', 'Copied')))}>{t('کپی همه', 'Copy all')}</Btn>
              <Btn variant="primary" onClick={() => void finishRecovery()}>
                {t('ذخیره کردم، ادامه', "I've saved them — continue")}
              </Btn>
            </div>
          </div>
        ) : (
          <form class="a-auth-body" onSubmit={submit}>
            {step === 'password' && (
              <>
                <h1>{t('ورود', 'Sign in')}</h1>
                <Field label={t('ایمیل', 'Email')}>
                  <input class="a-input" type="email" dir="ltr" autoComplete="username" required value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
                </Field>
                <Field label={t('رمز عبور', 'Password')}>
                  <input class="a-input" type="password" dir="ltr" autoComplete="current-password" required value={password} onInput={(e) => setPassword((e.target as HTMLInputElement).value)} />
                </Field>
              </>
            )}

            {step === 'code' && (
              <>
                <h1>{t('تأیید دومرحله‌ای', 'Two-step verification')}</h1>
                <p class="a-muted">{t('کد ۶ رقمی برنامه احراز هویت یا یکی از کدهای بازیابی را وارد کنید.', 'Enter the 6-digit code from your authenticator app, or a recovery code.')}</p>
                <Field label={t('کد', 'Code')}>
                  <input class="a-input a-input--code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" autoFocus required value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
                </Field>
              </>
            )}

            {step === 'enroll' && (
              <>
                <h1>{t('فعال‌سازی تأیید دومرحله‌ای', 'Turn on two-step verification')}</h1>
                <p class="a-muted">
                  {t(
                    'برای حساب مالک، تأیید دومرحله‌ای الزامی است. این کد QR را با Google Authenticator، 1Password یا هر برنامه TOTP اسکن کنید و کد ۶ رقمی را وارد کنید.',
                    'Two-step verification is required for the owner account. Scan this QR code with Google Authenticator, 1Password or any TOTP app, then enter the 6-digit code.',
                  )}
                </p>
                {setup ? (
                  <div class="a-enroll">
                    <Qr text={setup.otpauthUri} />
                    <div>
                      <span class="a-field-label">{t('یا این کلید را دستی وارد کنید', 'Or enter this key manually')}</span>
                      <code class="a-secret" dir="ltr">
                        {setup.secret.replace(/(.{4})/g, '$1 ').trim()}
                      </code>
                    </div>
                  </div>
                ) : (
                  <div class="a-skel" style="height:180px" />
                )}
                <Field label={t('کد ۶ رقمی', '6-digit code')}>
                  <input class="a-input a-input--code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
                </Field>
              </>
            )}

            {error && (
              <p class="a-error" role="alert">
                {error}
              </p>
            )}
            <div class="a-auth-actions">
              {step !== 'password' && (
                <Btn variant="ghost" onClick={() => void logout()}>
                  {t('انصراف', 'Cancel')}
                </Btn>
              )}
              <Btn variant="primary" type="submit" busy={busy}>
                {step === 'password' ? t('ورود', 'Sign in') : step === 'enroll' ? t('فعال‌سازی', 'Turn on') : t('تأیید', 'Verify')}
              </Btn>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
