import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { LANGUAGES, tr, L } from '../../i18n';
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
  const { user, lang, currency, theme, setLang, toggleCurrency, toggleTheme, logout, setUserDirect, showToast, showError, navigate } = useStore();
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
      showToast(L(lang, { fa: 'پروفایل ذخیره شد', en: 'Profile updated', ar: 'تم تحديث الملف الشخصي', ru: 'Профиль обновлён', tr: 'Profil güncellendi' }));
    } catch (err: unknown) {
      showError(err);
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
      showToast(L(lang, { fa: 'رمز عبور تغییر یافت', en: 'Password updated', ar: 'تم تحديث كلمة المرور', ru: 'Пароль обновлён', tr: 'Şifre güncellendi' }));
    } catch (err: unknown) {
      showError(err);
    } finally {
      setSavingPw(false);
    }
  };

  const revokeSession = async (prefix: string) => {
    try {
      await api.del(`/api/auth/sessions/${encodeURIComponent(prefix)}`);
      await loadSessions();
      showToast(L(lang, { fa: 'نشست بسته شد', en: 'Session revoked', ar: 'تم إنهاء الجلسة', ru: 'Сеанс завершён', tr: 'Oturum sonlandırıldı' }));
    } catch {}
  };

  const deleteAccount = async (e: Event) => {
    e.preventDefault();
    if (!delPw) return;
    try {
      await api.del('/api/auth/account', { password: delPw });
      showToast(L(lang, { fa: 'حساب شما حذف شد', en: 'Account deleted', ar: 'تم حذف الحساب', ru: 'Аккаунт удалён', tr: 'Hesap silindi' }));
      await logout();
    } catch (err: unknown) {
      showError(err);
    }
  };

  return (
    <div>
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_profile')}</h1>
          <p>{L(lang, { fa: 'مدیریت اطلاعات حساب، امنیت، نشست‌های فعال و تنظیمات نمایش', en: 'Manage account info, password, active sessions, and preferences', ar: 'إدارة معلومات الحساب وكلمة المرور والجلسات النشطة والتفضيلات', ru: 'Управление данными аккаунта, паролем, активными сеансами и настройками', tr: 'Hesap bilgilerini, şifreyi, aktif oturumları ve tercihleri yönetin' })}</p>
        </div>
        {!inTg && (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/')}>
            {L(lang, { fa: 'مشاهده صفحه معرفی', en: 'View Landing', ar: 'عرض الصفحة الرئيسية', ru: 'Открыть лендинг', tr: 'Tanıtım Sayfasını Gör' })}
          </button>
          <button type="button" class="btn btn-danger btn-sm" onClick={logout}>
            <LogOutIcon size={15} />
            <span>{tr(lang, 'logout')}</span>
          </button>
        </div>
        )}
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
              <label>{L(lang, { fa: 'نام کامل', en: 'Full Name', ar: 'الاسم الكامل', ru: 'Полное имя', tr: 'Ad Soyad' })}</label>
              <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} required />
            </div>
            <div class="field">
              <label>{L(lang, { fa: 'شماره موبایل', en: 'Phone Number', ar: 'رقم الهاتف', ru: 'Номер телефона', tr: 'Telefon Numarası' })}</label>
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
              <span>{L(lang, { fa: 'امنیت و رمز عبور', en: 'Security & Password', ar: 'الأمان وكلمة المرور', ru: 'Безопасность и пароль', tr: 'Güvenlik ve Şifre' })}</span>
            </h2>
            <span class="badge badge-live">{securityScore}%</span>
          </div>

          <div style={{ height: '7px', borderRadius: '999px', background: 'var(--surface-2)', overflow: 'hidden', marginBottom: '14px' }}>
            <div style={{ width: `${securityScore}%`, height: '100%', background: 'var(--sky-500)' }} />
          </div>

          <form onSubmit={changePassword}>
            <div class="field">
              <label>{L(lang, { fa: 'رمز عبور فعلی', en: 'Current Password', ar: 'كلمة المرور الحالية', ru: 'Текущий пароль', tr: 'Mevcut Şifre' })}</label>
              <input class="input" type="password" dir="ltr" required value={curPw} onInput={(e) => setCurPw((e.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label>{L(lang, { fa: 'رمز عبور جدید', en: 'New Password', ar: 'كلمة المرور الجديدة', ru: 'Новый пароль', tr: 'Yeni Şifre' })}</label>
              <input class="input" type="password" dir="ltr" required minLength={6} value={newPw} onInput={(e) => setNewPw((e.target as HTMLInputElement).value)} />
            </div>
            <button type="submit" class="btn btn-primary" disabled={savingPw}>
              {L(lang, { fa: 'بروزرسانی رمز عبور', en: 'Update Password', ar: 'تحديث كلمة المرور', ru: 'Обновить пароль', tr: 'Şifreyi Güncelle' })}
            </button>
          </form>
        </section>
      </div>
      )}

      <div class="two-col">
        <section class="card">
          <h3 style={{ margin: '0 0 12px', fontSize: '15.5px', fontWeight: 800 }}>
            {L(lang, { fa: 'تنظیمات نمایش', en: 'Preferences', ar: 'التفضيلات', ru: 'Настройки', tr: 'Tercihler' })}
          </h3>
          <div class="field">
            <label>{L(lang, { fa: 'زبان رابط کاربری', en: 'Interface Language', ar: 'لغة الواجهة', ru: 'Язык интерфейса', tr: 'Arayüz Dili' })}</label>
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
              {L(lang, { fa: 'واحد پول', en: 'Currency', ar: 'العملة', ru: 'Валюта', tr: 'Para Birimi' })}: {currency === 'AFN' ? 'AFG (افغانی)' : 'USD ($)'}
            </button>
            <button type="button" class="btn btn-soft" onClick={toggleTheme}>
              {L(lang, { fa: 'حالت نمایش', en: 'Theme', ar: 'المظهر', ru: 'Тема', tr: 'Tema' })}: {theme === 'dark' ? L(lang, { fa: 'تیره', en: 'Dark', ar: 'داكن', ru: 'Тёмная', tr: 'Koyu' }) : L(lang, { fa: 'روشن', en: 'Light', ar: 'فاتح', ru: 'Светлая', tr: 'Açık' })}
            </button>
          </div>

          {!inTg && user?.role !== 'owner' && (
            <form onSubmit={deleteAccount} style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--hairline)' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--danger)', marginBottom: '8px' }}>
                {L(lang, { fa: 'حذف دائمی حساب کاربری', en: 'Delete Account', ar: 'حذف الحساب', ru: 'Удалить аккаунт', tr: 'Hesabı Sil' })}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  class="input"
                  type="password"
                  dir="ltr"
                  placeholder={L(lang, { fa: 'رمز عبور برای تایید', en: 'Confirm password', ar: 'أكّد كلمة المرور', ru: 'Подтвердите пароль', tr: 'Şifreyi onaylayın' })}
                  value={delPw}
                  onInput={(e) => setDelPw((e.target as HTMLInputElement).value)}
                />
                <button type="submit" class="btn btn-danger">
                  {L(lang, { fa: 'حذف', en: 'Delete', ar: 'حذف', ru: 'Удалить', tr: 'Sil' })}
                </button>
              </div>
            </form>
          )}
        </section>

        <section class="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '7px' }}>
              <ShieldIcon size={16} />
              <span>{L(lang, { fa: 'نشست‌های فعال', en: 'Active Sessions', ar: 'الجلسات النشطة', ru: 'Активные сеансы', tr: 'Aktif Oturumlar' })}</span>
            </h3>
            {sessions.length > 1 && (
              <button type="button" class="btn btn-danger btn-sm" onClick={() => revokeSession('others')}>
                {L(lang, { fa: 'خروج از بقیه دستگاه‌ها', en: 'Revoke Others', ar: 'إنهاء الجلسات الأخرى', ru: 'Завершить остальные', tr: 'Diğerlerini Kapat' })}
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
                  <span class="badge badge-live">{L(lang, { fa: 'فعلی', en: 'Active', ar: 'الحالية', ru: 'Текущий', tr: 'Geçerli' })}</span>
                ) : (
                  <button type="button" class="btn btn-soft btn-sm" onClick={() => revokeSession(s.id)}>
                    {L(lang, { fa: 'خروج', en: 'Revoke', ar: 'إنهاء', ru: 'Завершить', tr: 'Kapat' })}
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

