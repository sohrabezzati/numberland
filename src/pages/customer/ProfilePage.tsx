import type { JSX } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { useStore } from '../../state/store';
import { api, isTelegramMiniApp } from '../../api/client';
import { LANGUAGES, tr, L } from '../../i18n';
import { haptic, tgApp } from '../../telegram';
import type { LangCode, User } from '../../types';
import { CheckIcon, GiftIcon, GlobeIcon, LockIcon, LogOutIcon, MoonIcon, ShieldIcon, SunIcon, UserIcon } from '../../components/Icons';
import { CopyButton, SkeletonRows } from './customerUi';
import { TelegramAccountCard } from './TelegramAccountCard';

interface SessionRow {
  id: string;
  userAgent: string;
  ip: string;
  createdAt: number;
  current: boolean;
}

export function ProfilePage() {
  const { user, bootstrap, lang, currency, theme, setLang, toggleCurrency, toggleTheme, logout, setUserDirect, showToast, showError, navigate } = useStore();
  const inTg = isTelegramMiniApp();
  const referral = bootstrap?.referral;
  const inviteLink = referral?.inviteLink || '';

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [delPw, setDelPw] = useState('');

  const loadSessions = async () => {
    try {
      const res = await api.get<{ sessions: SessionRow[] }>('/api/auth/sessions');
      setSessions(res.sessions || []);
    } catch {
    } finally {
      setSessionsLoaded(true);
    }
  };

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    loadSessions();
  }, [user]);

  const securityScore = (user?.email ? 40 : 0) + (user?.phone ? 30 : 0) + 30;
  const newPwTooShort = newPw.length > 0 && newPw.length < 6;

  const saveProfile = async (e: Event) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.patch<{ user: User }>('/api/auth/profile', { name: name.trim(), phone: phone.trim() });
      setUserDirect(res.user);
      haptic('success');
      showToast(L(lang, { fa: 'پروفایل ذخیره شد', en: 'Profile saved' }), 'success');
    } catch (err: unknown) {
      haptic('error');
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
      haptic('success');
      showToast(L(lang, { fa: 'رمز عبور عوض شد', en: 'Password changed' }), 'success');
    } catch (err: unknown) {
      haptic('error');
      showError(err);
    } finally {
      setSavingPw(false);
    }
  };

  const revokeSession = async (prefix: string) => {
    try {
      await api.del(`/api/auth/sessions/${encodeURIComponent(prefix)}`);
      await loadSessions();
      showToast(L(lang, { fa: 'از آن دستگاه خارج شدی', en: 'Signed out of that device' }));
    } catch {}
  };

  const deleteAccount = async (e: Event) => {
    e.preventDefault();
    if (!delPw) return;
    try {
      await api.del('/api/auth/account', { password: delPw });
      showToast(L(lang, { fa: 'حسابت حذف شد', en: 'Account deleted' }));
      await logout();
    } catch (err: unknown) {
      showError(err);
    }
  };

  const shareInvite = () => {
    if (!inviteLink) return;
    haptic('light');
    const text = L(lang, {
      fa: 'با لینک من در گلیم عضو شو و امتیاز هدیه بگیر:',
      en: 'Join Gelim with my link and get bonus points:',
    });
    const url = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(text)}`;
    const tg = tgApp();
    if (tg?.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, '_blank', 'noopener');
  };

  const pickLang = (code: LangCode) => {
    if (code === lang) return;
    haptic('selection');
    setLang(code);
  };
  const pickCurrency = (code: 'AFN' | 'USD') => {
    if (code === currency) return;
    haptic('selection');
    toggleCurrency();
  };
  const pickTheme = (t: 'light' | 'dark') => {
    if (t === theme) return;
    haptic('selection');
    toggleTheme();
  };

  const roleLabel =
    user?.role === 'owner'
      ? L(lang, { fa: 'مالک', en: 'Owner' })
      : user?.role === 'admin'
        ? L(lang, { fa: 'مدیر', en: 'Admin' })
        : L(lang, { fa: 'کاربر', en: 'Member' });
  const initial = (user?.name || '?').trim().slice(0, 1).toUpperCase();

  const currencies: Array<{ code: 'AFN' | 'USD'; title: string; symbol: string }> = [
    { code: 'AFN', title: L(lang, { fa: 'افغانی', en: 'Afghani' }), symbol: 'AFN' },
    { code: 'USD', title: L(lang, { fa: 'دلار آمریکا', en: 'US Dollar' }), symbol: '$' },
  ];
  const themes: Array<{ id: 'light' | 'dark'; title: string; icon: JSX.Element }> = [
    { id: 'light', title: L(lang, { fa: 'روشن', en: 'Light' }), icon: <SunIcon size={18} /> },
    { id: 'dark', title: L(lang, { fa: 'تیره', en: 'Dark' }), icon: <MoonIcon size={18} /> },
  ];

  return (
    <div class="cx-page page-profile">
      <div class="page-header">
        <div>
          <h1>{tr(lang, 'nav_profile')}</h1>
          <p>{L(lang, { fa: 'حساب، دعوت دوستان و تنظیمات', en: 'Account, invites and preferences' })}</p>
        </div>
        {!inTg && (
          <div class="cx-actions">
            <button type="button" class="btn btn-soft btn-sm" onClick={() => navigate('/')}>
              {L(lang, { fa: 'صفحه معرفی', en: 'About Gelim' })}
            </button>
            <button type="button" class="btn btn-danger btn-sm" onClick={logout}>
              <LogOutIcon size={15} />
              <span>{tr(lang, 'logout')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Account card */}
      <section class="card cx-account">
        <span class="cx-avatar" aria-hidden="true">{initial}</span>
        <div class="cx-account-main">
          <div class="cx-account-name">
            <span>{user?.name}</span>
            <span class={`badge ${user?.role === 'user' ? 'badge-info' : 'badge-success'}`}>{roleLabel}</span>
          </div>
          <div class="cx-account-meta">
            {(user?.email || user?.phone) && <bdi dir="ltr">{user?.email || user?.phone}</bdi>}
            {user?.id ? (
              <span class="cx-id">
                {L(lang, { fa: 'شناسه', en: 'ID' })}: <bdi class="num" dir="ltr">#{user.id}</bdi>
              </span>
            ) : null}
          </div>
        </div>
        {user?.id ? <CopyButton text={String(user.id)} label={L(lang, { fa: 'کپی شناسه', en: 'Copy ID' })} /> : null}
      </section>

      <TelegramAccountCard />

      {/* Referral widget */}
      <section class="card cx-invite">
        <div class="cx-invite-head">
          <span class="cx-referral-icon" aria-hidden="true">
            <GiftIcon size={22} />
          </span>
          <div>
            <h2>{L(lang, { fa: 'دعوت دوستان', en: 'Invite friends' })}</h2>
            <p>
              {L(lang, {
                fa: `برای هر دوست ${referral?.rewardPoints ?? 50} امتیاز بگیر؛ دوستت هم ${referral?.welcomePoints ?? 25} امتیاز خوش‌آمد می‌گیرد.`,
                en: `You get ${referral?.rewardPoints ?? 50} pts per friend — they get ${referral?.welcomePoints ?? 25} welcome pts.`,
              })}
            </p>
          </div>
        </div>

        <div class="cx-invite-stats">
          <div>
            <span class="cx-stat-val num">{(referral?.referralCount ?? 0).toLocaleString('en-US')}</span>
            <span class="cx-stat-label">{L(lang, { fa: 'دعوت موفق', en: 'Friends joined' })}</span>
          </div>
          <div>
            <span class="cx-stat-val num">{(referral?.totalEarnedFromReferrals ?? 0).toLocaleString('en-US')}</span>
            <span class="cx-stat-label">{L(lang, { fa: 'امتیاز کسب‌شده', en: 'Points earned' })}</span>
          </div>
          <div>
            <span class="cx-stat-val num">{(referral?.pointsBalance ?? bootstrap?.wallet?.pointsBalance ?? 0).toLocaleString('en-US')}</span>
            <span class="cx-stat-label">{L(lang, { fa: 'امتیاز فعلی', en: 'Points balance' })}</span>
          </div>
        </div>

        {!bootstrap ? (
          <span class="skeleton cx-skel-link" aria-hidden="true" />
        ) : inviteLink ? (
          <>
            <div class="cx-link-box">
              <bdi class="cx-link-text" dir="ltr">{inviteLink}</bdi>
              <CopyButton text={inviteLink} label={L(lang, { fa: 'کپی لینک', en: 'Copy link' })} />
            </div>
            <button type="button" class="btn btn-navy cx-block-btn" onClick={shareInvite}>
              {L(lang, { fa: 'ارسال لینک در تلگرام', en: 'Share in Telegram' })}
            </button>
          </>
        ) : (
          <p class="cx-muted">{L(lang, { fa: 'لینک دعوت هنوز آماده نیست. کمی بعد دوباره سر بزن.', en: 'Your invite link isn’t ready yet. Check back shortly.' })}</p>
        )}
      </section>

      {/* Preferences */}
      <section class="card cx-prefs">
        <h2 class="cx-section-title">
          <span class="cx-section-icon" aria-hidden="true"><GlobeIcon size={16} /></span>
          <span>{L(lang, { fa: 'زبان', en: 'Language' })}</span>
        </h2>
        <div class="cx-option-grid is-lang" role="radiogroup" aria-label={L(lang, { fa: 'زبان', en: 'Language' })}>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={lang === l.code}
              lang={l.code}
              dir={l.rtl ? 'rtl' : 'ltr'}
              class={`cx-option ${lang === l.code ? 'is-active' : ''}`}
              onClick={() => pickLang(l.code)}
            >
              <span class="cx-option-badge">{l.badge}</span>
              <span class="cx-option-title">{l.native}</span>
              {lang === l.code && <span class="cx-option-check"><CheckIcon size={14} /></span>}
            </button>
          ))}
        </div>

        <div class="cx-prefs-split">
          <div>
            <h3 class="cx-sub-title">{L(lang, { fa: 'واحد پول', en: 'Currency' })}</h3>
            <div class="cx-option-grid" role="radiogroup" aria-label={L(lang, { fa: 'واحد پول', en: 'Currency' })}>
              {currencies.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  role="radio"
                  aria-checked={currency === c.code}
                  class={`cx-option ${currency === c.code ? 'is-active' : ''}`}
                  onClick={() => pickCurrency(c.code)}
                >
                  <span class="cx-option-badge num" dir="ltr">{c.symbol}</span>
                  <span class="cx-option-title">{c.title}</span>
                  {currency === c.code && <span class="cx-option-check"><CheckIcon size={14} /></span>}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3 class="cx-sub-title">{L(lang, { fa: 'ظاهر', en: 'Appearance' })}</h3>
            <div class="cx-option-grid" role="radiogroup" aria-label={L(lang, { fa: 'ظاهر', en: 'Appearance' })}>
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={theme === t.id}
                  class={`cx-option ${theme === t.id ? 'is-active' : ''}`}
                  onClick={() => pickTheme(t.id)}
                >
                  <span class="cx-option-badge">{t.icon}</span>
                  <span class="cx-option-title">{t.title}</span>
                  {theme === t.id && <span class="cx-option-check"><CheckIcon size={14} /></span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {!inTg && (
        <div class="two-col cx-two">
          <section class="card">
            <h2 class="cx-section-title">
              <span class="cx-section-icon" aria-hidden="true"><UserIcon size={16} /></span>
              <span>{L(lang, { fa: 'اطلاعات حساب', en: 'Account details' })}</span>
            </h2>
            <form onSubmit={saveProfile}>
              <div class="field">
                <label for="cx-name">{L(lang, { fa: 'نام کامل', en: 'Full name' })}</label>
                <input id="cx-name" class="input" autocomplete="name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} required />
              </div>
              <div class="field">
                <label for="cx-phone">{L(lang, { fa: 'شماره موبایل', en: 'Phone number' })}</label>
                <input id="cx-phone" class="input num" type="tel" dir="ltr" autocomplete="tel" value={phone} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} placeholder="+93 7XX XXX XXX" />
              </div>
              <button type="submit" class="btn btn-navy" disabled={savingProfile || !name.trim()}>
                {savingProfile ? L(lang, { fa: 'در حال ذخیره…', en: 'Saving…' }) : tr(lang, 'save')}
              </button>
            </form>
          </section>

          <section class="card">
            <div class="cx-section-head">
              <h2 class="cx-section-title">
                <span class="cx-section-icon" aria-hidden="true"><LockIcon size={16} /></span>
                <span>{L(lang, { fa: 'امنیت و رمز عبور', en: 'Security & password' })}</span>
              </h2>
              <span class={`badge ${securityScore >= 70 ? 'badge-success' : 'badge-warning'} num`}>{securityScore}%</span>
            </div>
            <div
              class="cx-meter"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={securityScore}
              aria-label={L(lang, { fa: 'امتیاز امنیت', en: 'Security score' })}
            >
              <span class={`cx-meter-fill is-${securityScore}`} />
            </div>

            <form onSubmit={changePassword}>
              <div class="field">
                <label for="cx-curpw">{L(lang, { fa: 'رمز عبور فعلی', en: 'Current password' })}</label>
                <input id="cx-curpw" class="input" type="password" dir="ltr" autocomplete="current-password" required value={curPw} onInput={(e) => setCurPw((e.target as HTMLInputElement).value)} />
              </div>
              <div class="field">
                <label for="cx-newpw">{L(lang, { fa: 'رمز عبور جدید', en: 'New password' })}</label>
                <input
                  id="cx-newpw"
                  class={`input ${newPwTooShort ? 'is-invalid' : ''}`}
                  type="password"
                  dir="ltr"
                  autocomplete="new-password"
                  required
                  minLength={6}
                  aria-invalid={newPwTooShort}
                  aria-describedby="cx-newpw-hint"
                  value={newPw}
                  onInput={(e) => setNewPw((e.target as HTMLInputElement).value)}
                />
                <span id="cx-newpw-hint" class={`cx-hint ${newPwTooShort ? 'is-error' : ''}`}>
                  {L(lang, { fa: 'دست‌کم ۶ نویسه', en: 'At least 6 characters' })}
                </span>
              </div>
              <button type="submit" class="btn btn-primary" disabled={savingPw || newPwTooShort}>
                {L(lang, { fa: 'تغییر رمز عبور', en: 'Change password' })}
              </button>
            </form>
          </section>
        </div>
      )}

      <section class="card cx-sessions">
        <div class="cx-section-head">
          <h2 class="cx-section-title">
            <span class="cx-section-icon" aria-hidden="true"><ShieldIcon size={16} /></span>
            <span>{L(lang, { fa: 'دستگاه‌های فعال', en: 'Active sessions' })}</span>
          </h2>
          {sessions.length > 1 && (
            <button type="button" class="btn btn-danger btn-sm" onClick={() => revokeSession('others')}>
              {L(lang, { fa: 'خروج از بقیه دستگاه‌ها', en: 'Sign out others' })}
            </button>
          )}
        </div>
        {!sessionsLoaded ? (
          <SkeletonRows count={2} label={L(lang, { fa: 'در حال بارگذاری…', en: 'Loading…' })} />
        ) : sessions.length === 0 ? (
          <p class="cx-muted">{L(lang, { fa: 'نشست دیگری پیدا نشد.', en: 'No other sessions found.' })}</p>
        ) : (
          <ul class="cx-session-list">
            {sessions.map((s) => (
              <li key={s.id} class="cx-session">
                <div class="cx-session-main">
                  <div class="cx-session-ua">{s.userAgent}</div>
                  <div class="cx-session-meta">
                    <bdi class="num" dir="ltr">{s.ip || 'Web'}</bdi>
                    {s.current && <> · {L(lang, { fa: 'همین دستگاه', en: 'This device' })}</>}
                  </div>
                </div>
                {s.current ? (
                  <span class="badge badge-success">
                    <span class="status-dot success" aria-hidden="true" />
                    <span>{L(lang, { fa: 'فعلی', en: 'Current' })}</span>
                  </span>
                ) : (
                  <button type="button" class="btn btn-soft btn-sm" onClick={() => revokeSession(s.id)}>
                    {L(lang, { fa: 'خروج', en: 'Sign out' })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {!inTg && user?.role !== 'owner' && (
        <section class="card cx-danger-zone">
          <h2 class="cx-section-title">{L(lang, { fa: 'حذف حساب', en: 'Delete account' })}</h2>
          <p class="cx-muted">
            {L(lang, {
              fa: 'این کار برگشت‌پذیر نیست. برای تأیید، رمز عبورت را وارد کن.',
              en: 'This can’t be undone. Enter your password to confirm.',
            })}
          </p>
          <form class="cx-inline-form" onSubmit={deleteAccount}>
            <input
              class="input"
              type="password"
              dir="ltr"
              autocomplete="current-password"
              aria-label={L(lang, { fa: 'رمز عبور برای تأیید', en: 'Password to confirm' })}
              placeholder={L(lang, { fa: 'رمز عبور برای تأیید', en: 'Password to confirm' })}
              value={delPw}
              onInput={(e) => setDelPw((e.target as HTMLInputElement).value)}
            />
            <button type="submit" class="btn btn-danger" disabled={!delPw}>
              {L(lang, { fa: 'حذف دائمی', en: 'Delete forever' })}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
