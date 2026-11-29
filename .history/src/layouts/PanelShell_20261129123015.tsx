import type { ComponentChildren } from 'preact';
import { useStore } from '../state/store';
import { tr, formatMoneyCents } from '../i18n';
import {
  BoltIcon,
  HomeIcon,
  MegaphoneIcon,
  PhoneIcon,
  MonitorIcon,
  PackageIcon,
  WalletIcon,
  UserIcon,
  ShieldIcon,
  SearchIcon,
  SunIcon,
  MoonIcon,
  GlobeIcon,
} from '../components/Icons';
import { NotificationsPopover } from '../components/NotificationsPopover';

export function PanelShell({ children }: { children: ComponentChildren }) {
  const {
    route,
    navigate,
    user,
    bootstrap,
    lang,
    currency,
    theme,
    afnPerUsd,
    setLang,
    toggleCurrency,
    toggleTheme,
    setCmdOpen,
  } = useStore();

  const isAdmin = user?.role === 'owner' || user?.role === 'admin';
  const balCents = bootstrap?.wallet?.balanceCents ?? 0;
  const pts = bootstrap?.wallet?.pointsBalance ?? 0;

  const isRoute = (target: string) => {
    if (target === '/panel') return route === '/panel' || route === '/panel/';
    return route.startsWith(target);
  };

  const navItems = [
    { path: '/panel', label: tr(lang, 'nav_home'), icon: <HomeIcon size={18} /> },
    { path: '/panel/social', label: tr(lang, 'social_title'), icon: <MegaphoneIcon size={18} /> },
    { path: '/panel/numbers', label: tr(lang, 'vn_title'), icon: <PhoneIcon size={18} /> },
    { path: '/panel/digital', label: tr(lang, 'digital_title'), icon: <MonitorIcon size={18} /> },
    { path: '/panel/orders', label: tr(lang, 'nav_orders'), icon: <PackageIcon size={18} /> },
    { path: '/panel/wallet', label: tr(lang, 'nav_wallet'), icon: <WalletIcon size={18} /> },
    { path: '/panel/profile', label: tr(lang, 'nav_profile'), icon: <UserIcon size={18} /> },
  ];

  const mobileTabs = [
    { path: '/panel', label: tr(lang, 'nav_home'), icon: <HomeIcon size={18} /> },
    { path: '/panel/social', label: lang === 'fa' ? 'اجتماعی' : 'Social', icon: <MegaphoneIcon size={18} /> },
    { path: '/panel/numbers', label: lang === 'fa' ? 'شماره' : 'Numbers', icon: <PhoneIcon size={18} /> },
    { path: '/panel/orders', label: tr(lang, 'nav_orders'), icon: <PackageIcon size={18} /> },
    { path: isAdmin ? '/admin' : '/panel/wallet', label: isAdmin ? tr(lang, 'nav_admin') : tr(lang, 'nav_wallet'), icon: isAdmin ? <ShieldIcon size={18} /> : <WalletIcon size={18} /> },
  ];

  return (
    <div class="panel-shell">
      <aside class="panel-sidebar">
        <button
          type="button"
          class="sidebar-brand"
          style={{ border: 'none', background: 'transparent', textAlign: 'start' }}
          onClick={() => navigate('/')}
        >
          <span class="brand-mark">
            <BoltIcon size={20} />
          </span>
          <span>
            <span class="brand-title">{tr(lang, 'brand')}</span>
            <span class="brand-sub">{tr(lang, 'brand_sub')}</span>
          </span>
        </button>

        <nav class="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button
              key={item.path}
              type="button"
              class={`sidebar-item ${isRoute(item.path) ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          {isAdmin && (
            <button
              type="button"
              class={`sidebar-item admin-link ${isRoute('/admin') ? 'active' : ''}`}
              style={{ marginTop: '8px' }}
              onClick={() => navigate('/admin')}
            >
              <ShieldIcon size={18} />
              <span>{tr(lang, 'nav_admin')}</span>
            </button>
          )}
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-bal-label">{tr(lang, 'balance')}</div>
          <div class="sidebar-bal-val">{formatMoneyCents(balCents, currency, afnPerUsd, lang)}</div>
          <div class="sidebar-sync-note">
            {pts.toLocaleString()} {tr(lang, 'pts')} · {currency === 'AFN' ? 'AFG' : 'USD'}
          </div>
        </div>
      </aside>

      <div class="panel-main-col">
        <header class="panel-topbar">
          <button type="button" class="cmd-trigger" onClick={() => setCmdOpen(true)}>
            <SearchIcon size={15} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {tr(lang, 'search_ph')}
            </span>
            <span class="cmd-kbd">⌘K</span>
          </button>

          <div class="topbar-actions">
            <button
              type="button"
              class="pill-control"
              aria-label={lang === 'fa' ? 'تغییر واحد پول' : 'Switch currency'}
              onClick={toggleCurrency}
            >
              {currency === 'AFN' ? 'AFG' : 'USD'}
            </button>

            <button
              type="button"
              class="pill-control"
              aria-label={lang === 'fa' ? 'تغییر زبان' : 'Switch language'}
              onClick={() => setLang(lang === 'fa' ? 'en' : 'fa')}
            >
              <GlobeIcon size={14} />
              <span>{lang === 'fa' ? 'EN' : 'فا'}</span>
            </button>

            <button
              type="button"
              class="icon-btn"
              aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>

            <NotificationsPopover />

            <button type="button" class="balance-pill" onClick={() => navigate('/panel/wallet')}>
              <WalletIcon size={15} />
              <span>{formatMoneyCents(balCents, currency, afnPerUsd, lang)}</span>
            </button>
          </div>
        </header>

        <main class="panel-content">{children}</main>
      </div>

      <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
        {mobileTabs.map((tab) => (
          <button
            key={tab.path}
            type="button"
            class={`mobile-nav-btn ${isRoute(tab.path) ? 'active' : ''}`}
            onClick={() => navigate(tab.path)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

