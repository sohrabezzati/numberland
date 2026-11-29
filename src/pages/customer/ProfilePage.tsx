import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { LANGUAGES, tr } from '../../i18n';
import type { LangCode, User } from '../../types';
import { LockIcon, LogOutIcon, ShieldIcon } from '../../components/Icons';

interface SessionRow {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: number;
  current: boolean;
}

export function ProfilePage() {
  const { user, lang, currency, theme, setLang, toggleCurrency, toggleTheme, logout, setUserDirect, showToast, navigate } = useStore();
  const isFa = lang === 'fa';
  const inTg = isTelegramMiniApp();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [delPw, setDelPw] = useState('');

  const loadSessions = async () => {
    try {
      const res = await api.get<{ sessions: SessionRow[] }>('/api/auth/sessions');
      setSessions(res.sessions || []);
    } catch {}
  };

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    loadSessions();
  }, [user]);

  const securityScore = (user?.email ? 40 : 0) + (user?.phone ? 30 : 0) + 30;

  const saveProfile = async (e: Event) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch<{ user: User }>('/api/auth/profile', { name: name.trim(), phone: phone.trim() });
      setUserDirect(res.user);
      showToast(isFa ? 'پروفایل ذخیره شد' : 'Profile updated');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: Event) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await api.post('/api/auth/password', { currentPassword: curPw, newPassword: newPw });
      setCurPw('');
      setNewPw('');
      showToast(isFa ? 'رمز عبور تغییر یافت' : 'Password updated');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Password change failed');
    } finally {
      setSavingPw(false);
    }
  };

  const revokeSession = async (prefix: string) => {
    try {
      await api.del(`/api/auth/sessions/${encodeURIComponent(prefix)}`);
      await loadSessions();
      showToast(isFa ? 'نشست بسته شد' : 'Session revoked');
    } catch {}
  };

  const deleteAccount = async (e: Event) => {
    e.preventDefault();
    if (!delPw) return;
    try {
      await api.del('/api/auth/account', { password: delPw });
      showToast(isFa ? 'حساب شما حذف شد' : 'Account deleted');
      await logout();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Could not delete account');
    }
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_profile')}</h1>
          <p>{isFa ? 'مدیریت اطلاعات حساب، امنیت، نشست‌های فعال و تنظیمات نمایش' : 'Manage account info, password, active sessions, and preferences'}</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/')}>
            {isFa ? 'مشاهده صفحه معرفی' : 'View Landing'}
          </button>
          <button type="button" class="btn btn-danger btn-sm" onClick={logout}>
            <LogOutIcon size={15} />
            <span>{tr(lang, 'logout')}</span>
          </button>
        </div>
      </div>

      {!inTg && (
        <div class="two-col" style={{ marginBottom: '16px' }}>
        <section class="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>{user?.name}</h2>
              <div style={{ fontSize: '12.5px', color: 'var(--ink-3)', marginTop: '2px' }} dir="ltr">
                {user?.email || user?.phone} · #{user?.id}
              </div>
            </div>
            <span class={`badge ${user?.role === 'user' ? 'badge-sky' : 'badge-live'}`}>{user?.role}</span>
          </div>

          <form onSubmit={saveProfile}>
            <div class="field">
              <label>{isFa ? 'نام کامل' : 'Full Name'}</label>
              <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} required />
            </div>
            <div class="field">
              <label>{isFa ? 'شماره موبایل' : 'Phone Number'}</label>
              <input class="input" dir="ltr" value={phone} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} placeholder="+937..." />
            </div>
            <button type="submit" class="btn btn-navy" disabled={savingProfile}>
              {tr(lang, 'save')}
            </button>
          </form>
        </section>

        <section class="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <LockIcon size={17} />
              <span>{isFa ? 'امنیت و رمز عبور' : 'Security & Password'}</span>
            </h2>
            <span class="badge badge-live">{securityScore}%</span>
          </div>

          <div style={{ height: '7px', borderRadius: '999px', background: 'var(--surface-2)', overflow: 'hidden', marginBottom: '14px' }}>
            <div style={{ width: `${securityScore}%`, height: '100%', background: 'var(--sky-500)' }} />
          </div>

          <form onSubmit={changePassword}>
            <div class="field">
              <label>{isFa ? 'رمز عبور فعلی' : 'Current Password'}</label>
              <input class="input" type="password" dir="ltr" required value={curPw} onInput={(e) => setCurPw((e.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label>{isFa ? 'رمز عبور جدید' : 'New Password'}</label>
              <input class="input" type="password" dir="ltr" required minLength={6} value={newPw} onInput={(e) => setNewPw((e.target as HTMLInputElement).value)} />
            </div>
            <button type="submit" class="btn btn-primary" disabled={savingPw}>
              {isFa ? 'بروزرسانی رمز عبور' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>
      )}

      <div class="two-col">
        <section class="card">
          <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
            {isFa ? 'تنظیمات نمایش' : 'Preferences'}
          </h3>
          <div class="field">
            <label>{isFa ? 'زبان رابط کاربری' : 'Interface Language'}</label>
            <select class="select" value={lang} onChange={(e) => setLang((e.target as HTMLSelectElement).value as LangCode)}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.badge})
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" class="btn btn-soft" onClick={toggleCurrency}>
              {isFa ? 'واحد پول' : 'Currency'}: {currency === 'AFN' ? 'AFG (افغانی)' : 'USD ($)'}
            </button>
            <button type="button" class="btn btn-soft" onClick={toggleTheme}>
              {isFa ? 'حالت نمایش' : 'Theme'}: {theme === 'dark' ? (isFa ? 'تیره' : 'Dark') : isFa ? 'روشن' : 'Light'}
            </button>
          </div>

          {user?.role !== 'owner' && (
            <form onSubmit={deleteAccount} style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--hairline)' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--danger)', marginBottom: '8px' }}>
                {isFa ? 'حذف دائمی حساب کاربری' : 'Delete Account'}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  class="input"
                  type="password"
                  dir="ltr"
                  placeholder={isFa ? 'رمز عبور برای تایید' : 'Confirm password'}
                  value={delPw}
                  onInput={(e) => setDelPw((e.target as HTMLInputElement).value)}
                />
                <button type="submit" class="btn btn-danger">
                  {isFa ? 'حذف' : 'Delete'}
                </button>
              </div>
            </form>
          )}
        </section>

        <section class="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShieldIcon size={16} />
              <span>{isFa ? 'نشست‌های فعال' : 'Active Sessions'}</span>
            </h3>
            {sessions.length > 1 && (
              <button type="button" class="btn btn-danger btn-sm" onClick={() => revokeSession('others')}>
                {isFa ? 'خروج از بقیه دستگاه‌ها' : 'Revoke Others'}
              </button>
            )}
          </div>
          <div class="list-stack" style={{ gap: '8px' }}>
            {sessions.map((s) => (
              <div key={s.id} class="item-row" style={{ padding: '10px 12px' }}>
                <div style={{ maxWidth: '240px', overflow: 'hidden' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {s.userAgent}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--ink-3)' }} dir="ltr">
                    {s.ip || 'Web'} {s.current ? '· Current' : ''}
                  </div>
                </div>
                {s.current ? (
                  <span class="badge badge-live">{isFa ? 'فعلی' : 'Active'}</span>
                ) : (
                  <button type="button" class="btn btn-soft btn-sm" onClick={() => revokeSession(s.id)}>
                    {isFa ? 'خروج' : 'Revoke'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

