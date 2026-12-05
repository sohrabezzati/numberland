import type { ComponentType } from 'preact';
import { useState } from 'preact/hooks';
import { BrandMark } from '../../src/components/brand/BrandMark';
import { useApp } from './state';
import { cx } from './ui';
import { Login } from './screens/Login';
import { Dashboard } from './screens/Dashboard';
import { Vendors } from './screens/Vendors';
import { Translation } from './screens/Translation';
import { Catalog } from './screens/Catalog';
import { Categories } from './screens/Categories';
import { Deposits } from './screens/Deposits';
import { Orders } from './screens/Orders';
import { Users } from './screens/Users';
import { Promos } from './screens/Promos';
import { Broadcast } from './screens/Broadcast';
import { Settings } from './screens/Settings';
import { Audit } from './screens/Audit';
import { Numbers } from './screens/Numbers';

interface NavItem {
  path: string;
  fa: string;
  en: string;
  icon: string;
  view: ComponentType;
  ownerOnly?: boolean;
}

const NAV: Array<{ group: [string, string]; items: NavItem[] }> = [
  {
    group: ['نمای کلی', 'Overview'],
    items: [{ path: '/', fa: 'داشبورد', en: 'Dashboard', icon: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z', view: Dashboard }],
  },
  {
    group: ['کاتالوگ', 'Catalog'],
    items: [
      { path: '/catalog', fa: 'محصولات', en: 'Products', icon: 'M4 6h16M4 12h16M4 18h10', view: Catalog },
      { path: '/categories', fa: 'دسته‌بندی‌ها', en: 'Categories', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', view: Categories },
      { path: '/numbers', fa: 'شماره‌های مجازی', en: 'Virtual numbers', icon: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m4 16h2', view: Numbers },
      { path: '/vendors', fa: 'تأمین‌کنندگان', en: 'Vendors & sync', icon: 'M4 7h16l-2 13H6zM8 7V5a4 4 0 0 1 8 0v2', view: Vendors },
      { path: '/translation', fa: 'ترجمه هوشمند', en: 'AI translation', icon: 'M4 5h9M8.5 3v2m3 0c-1 4-4 7-7.5 8.5M6 9c1.5 2 3.5 3.5 6 4.5M13 21l4-10 4 10m-6.5-3h5', view: Translation },
    ],
  },
  {
    group: ['عملیات', 'Operations'],
    items: [
      { path: '/orders', fa: 'سفارش‌ها', en: 'Orders', icon: 'M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM4 6h16M9 11h6', view: Orders },
      { path: '/deposits', fa: 'واریزها', en: 'Deposits', icon: 'M12 3v12m0 0-4-4m4 4 4-4M4 21h16', view: Deposits },
      { path: '/users', fa: 'کاربران', en: 'Users', icon: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6m13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8', view: Users },
      { path: '/promos', fa: 'کدهای هدیه', en: 'Promo codes', icon: 'M20 12v8H4v-8M2 7h20v5H2zM12 22V7m0 0H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7m0 0h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7', view: Promos },
      { path: '/broadcast', fa: 'اطلاع‌رسانی', en: 'Broadcast', icon: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1m13-3a5 5 0 0 1 0 8', view: Broadcast },
    ],
  },
  {
    group: ['سیستم', 'System'],
    items: [
      { path: '/settings', fa: 'تنظیمات و امنیت', en: 'Settings & security', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6m7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2.2-1.3L14.4 3h-4l-.4 2.4a7 7 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7 7 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3', view: Settings },
      { path: '/audit', fa: 'گزارش فعالیت', en: 'Audit log', icon: 'M9 5h11M9 12h11M9 19h11M4 5h.01M4 12h.01M4 19h.01', view: Audit },
    ],
  },
];

function NavIcon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Shell() {
  const { me, booting, route, go, t, lang, setLang, theme, setTheme, logout, toasts } = useApp();
  const [navOpen, setNavOpen] = useState(false);

  const toastLayer = (
    <div class="a-toasts" role="status" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} class={`a-toast a-toast--${x.tone}`}>
          {x.text}
        </div>
      ))}
    </div>
  );

  if (booting) {
    return (
      <div class="a-boot">
        <BrandMark size={44} />
      </div>
    );
  }
  if (!me || me.mfa !== 'ok') {
    return (
      <>
        <Login />
        {toastLayer}
      </>
    );
  }

  const all = NAV.flatMap((g) => g.items);
  const base = '/' + (route.split('/')[1] || '');
  const current = all.find((i) => i.path === base) || all[0];
  const View = current.view;

  return (
    <div class={cx('a-shell', navOpen && 'nav-open')}>
      <aside class="a-side" aria-label={t('منوی اصلی', 'Main menu')}>
        <div class="a-side-brand">
          <BrandMark size={30} />
          <div>
            <strong>{t('گلیم', 'Gelim')}</strong>
            <span>{t('پنل مدیریت', 'Admin console')}</span>
          </div>
        </div>
        <nav class="a-nav">
          {NAV.map((g) => (
            <div class="a-nav-group" key={g.group[1]}>
              <span class="a-nav-title">{lang === 'fa' ? g.group[0] : g.group[1]}</span>
              {g.items.map((i) => (
                <a
                  key={i.path}
                  href={i.path}
                  class={cx('a-nav-link', current.path === i.path && 'active')}
                  aria-current={current.path === i.path ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setNavOpen(false);
                    go(i.path);
                  }}
                >
                  <NavIcon d={i.icon} />
                  <span>{lang === 'fa' ? i.fa : i.en}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div class="a-side-foot">
          <div class="a-me">
            <span class="a-avatar" aria-hidden="true">
              {(me.user.name || '?').slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{me.user.name}</strong>
              <span>{me.user.role === 'owner' ? t('مالک', 'Owner') : t('مدیر', 'Admin')}</span>
            </div>
          </div>
          <button type="button" class="a-link-btn" onClick={() => void logout()}>
            {t('خروج', 'Sign out')}
          </button>
        </div>
      </aside>
      <div class="a-scrim" onClick={() => setNavOpen(false)} />
      <div class="a-main">
        <div class="a-topbar">
          <button type="button" class="a-icon-btn a-menu-btn" aria-label={t('منو', 'Menu')} onClick={() => setNavOpen(true)}>
            <NavIcon d="M4 6h16M4 12h16M4 18h16" />
          </button>
          <span class="a-topbar-title">{lang === 'fa' ? current.fa : current.en}</span>
          <div class="a-topbar-tools">
            <div class="a-seg" role="group" aria-label={t('زبان', 'Language')}>
              <button type="button" class={cx(lang === 'fa' && 'on')} onClick={() => setLang('fa')}>
                فا
              </button>
              <button type="button" class={cx(lang === 'en' && 'on')} onClick={() => setLang('en')}>
                EN
              </button>
            </div>
            <button
              type="button"
              class="a-icon-btn"
              aria-label={theme === 'dark' ? t('حالت روشن', 'Light mode') : t('حالت تیره', 'Dark mode')}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              <NavIcon d={theme === 'dark' ? 'M12 3v2m0 14v2M5.6 5.6l1.4 1.4m10 10 1.4 1.4M3 12h2m14 0h2M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8' : 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8'} />
            </button>
          </div>
        </div>
        <main class="a-content" key={current.path}>
          <View />
        </main>
      </div>
      {toastLayer}
    </div>
  );
}
