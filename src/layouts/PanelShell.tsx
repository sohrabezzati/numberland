import type { ComponentChildren } from 'preact';
import { useStore } from '../state/store';
import { tr, L, LANGUAGES, formatMoneyCents, fmtNum } from '../i18n';
import type { LangCode } from '../types';
import {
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
  StarIcon,
} from '../components/Icons';
import { NotificationsPopover } from '../components/NotificationsPopover';
import { haptic } from '../telegram';
import { Select } from '../components/Select';
import appIcon from '../../assets/yektap-icon-512.png';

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
  const balanceText = formatMoneyCents(balCents, currency, afnPerUsd, lang);
  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[1];

  const isRoute = (target: string) => {
    if (target === '/panel') return route === '/panel' || route === '/panel/' || route.startsWith('/panel?');
    return route.startsWith(target);
  };

  /** Tab/sidebar navigation: tactile tick on change; re-tapping the active tab scrolls to top. */
  const go = (path: string) => {
    if (isRoute(path) && route.split('?')[0].replace(/\/+$/, '') === path) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    haptic('selection');
    navigate(path);
  };

  const openSearch = () => {
    setCmdOpen(true);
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

  // Thumb-zone tabs. Digital is reachable from Home; Profile (language / currency / theme) and
  // Admin live in the top bar so every page stays reachable on phones.
  const mobileTabs = [
    { path: '/panel', label: tr(lang, 'nav_home'), icon: <HomeIcon size={20} /> },
    { path: '/panel/social', label: L(lang, { fa: 'اجتماعی', en: 'Social', ar: 'التواصل', ru: 'Соцсети', tr: 'Sosyal' }), icon: <MegaphoneIcon size={20} /> },
    { path: '/panel/numbers', label: L(lang, { fa: 'شماره', en: 'Numbers', ar: 'الأرقام', ru: 'Номера', tr: 'Numaralar' }), icon: <PhoneIcon size={20} /> },
    { path: '/panel/orders', label: tr(lang, 'nav_orders'), icon: <PackageIcon size={20} /> },
    { path: '/panel/wallet', label: tr(lang, 'nav_wallet'), icon: <WalletIcon size={20} /> },
  ];

  const themeLabel =
    theme === 'dark'
      ? L(lang, { fa: 'روشن کردن پوسته', en: 'Switch to light mode', ar: 'التبديل إلى الوضع الفاتح', ru: 'Включить светлую тему', tr: 'Açık temaya geç' })
      : L(lang, { fa: 'تیره کردن پوسته', en: 'Switch to dark mode', ar: 'التبديل إلى الوضع الداكن', ru: 'Включить тёмную тему', tr: 'Koyu temaya geç' });

  return (
    <div class="panel-shell">
      <aside class="panel-sidebar">
        <button type="button" class="sidebar-brand" onClick={() => navigate('/')}>
          <img class="brand-mark" src={appIcon} alt="" width={38} height={38} />
          <span>
            <span class="brand-title">{tr(lang, 'brand')}</span>
            <span class="brand-sub">{tr(lang, 'brand_sub')}</span>
          </span>
        </button>

        <nav class="sidebar-nav" aria-label={L(lang, { fa: 'منوی اصلی', en: 'Main navigation', ar: 'القائمة الرئيسية', ru: 'Главное меню', tr: 'Ana menü' })}>
          {navItems.map((item) => {
            const on = isRoute(item.path);
            return (
              <button
                key={item.path}
                type="button"
                class={`sidebar-item ${on ? 'active' : ''}`}
                aria-current={on ? 'page' : undefined}
                onClick={() => go(item.path)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              class={`sidebar-item admin-link ${isRoute('/admin') ? 'active' : ''}`}
              aria-current={isRoute('/admin') ? 'page' : undefined}
              onClick={() => go('/admin')}
            >
              <ShieldIcon size={18} />
              <span>{tr(lang, 'nav_admin')}</span>
            </button>
          )}
        </nav>

        <button type="button" class="sidebar-footer" onClick={() => go('/panel/wallet')}>
          <span class="sidebar-bal-label">{tr(lang, 'balance')}</span>
          <span class="sidebar-bal-val">
            <span class="num">{balanceText}</span>
          </span>
          <span class="sidebar-sync-note">
            <StarIcon size={12} />
            <span>
              <span class="num">{fmtNum(pts)}</span> {tr(lang, 'pts')}
            </span>
          </span>
        </button>
      </aside>

      <div class="panel-main-col">
        <header class="panel-topbar">
          <button
            type="button"
            class="topbar-brand"
            aria-label={tr(lang, 'brand')}
            onClick={() => go('/panel')}
          >
            <img class="brand-mark" src={appIcon} alt="" width={38} height={38} />
          </button>

          <button type="button" class="cmd-trigger" onClick={openSearch} aria-label={tr(lang, 'search_ph')} aria-haspopup="dialog">
            <SearchIcon size={16} />
            <span class="cmd-label">{tr(lang, 'search_ph')}</span>
            <kbd class="cmd-kbd" aria-hidden="true">
              ⌘K
            </kbd>
          </button>

          <div class="topbar-actions">
            <button
              type="button"
              class="pill-control cur-switch hide-sm"
              aria-label={L(lang, { fa: 'تغییر واحد پول', en: 'Switch currency', ar: 'تغيير العملة', ru: 'Сменить валюту', tr: 'Para birimini değiştir' })}
              onClick={toggleCurrency}
            >
              <span class={`cur-opt ${currency === 'AFN' ? 'active' : ''}`}>AFG</span>
              <span class={`cur-opt ${currency === 'USD' ? 'active' : ''}`}>USD</span>
            </button>

            <Select
              variant="pill"
              class="pill-control hide-sm"
              ariaLabel={L(lang, { fa: 'زبان', en: 'Language', ar: 'اللغة', ru: 'Язык', tr: 'Dil' })}
              value={lang}
              onChange={(v) => setLang(v as LangCode)}
              options={LANGUAGES.map((l) => ({ value: l.code, label: l.native, lang: l.code, dir: l.rtl ? 'rtl' : 'ltr' }))}
              menuWidth={168}
              trigger={
                <>
                  <GlobeIcon size={14} />
                  <span>{currentLang.badge}</span>
                </>
              }
            />

            <button type="button" class="icon-btn hide-sm" aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
            </button>

            <NotificationsPopover />

            {isAdmin && (
              <button
                type="button"
                class={`icon-btn show-sm ${isRoute('/admin') ? 'active' : ''}`}
                aria-label={tr(lang, 'nav_admin')}
                aria-current={isRoute('/admin') ? 'page' : undefined}
                onClick={() => go('/admin')}
              >
                <ShieldIcon size={17} />
              </button>
            )}

            <button
              type="button"
              class={`icon-btn show-sm ${isRoute('/panel/profile') ? 'active' : ''}`}
              aria-label={tr(lang, 'nav_profile')}
              aria-current={isRoute('/panel/profile') ? 'page' : undefined}
              onClick={() => go('/panel/profile')}
            >
              <UserIcon size={17} />
            </button>

            <button
              type="button"
              class="balance-pill"
              aria-label={`${tr(lang, 'balance')}: ${balanceText}`}
              onClick={() => go('/panel/wallet')}
            >
              <WalletIcon size={15} />
              <span class="num">{balanceText}</span>
            </button>
          </div>
        </header>

        <main class="panel-content">{children}</main>
      </div>

      <nav class="mobile-bottom-nav" aria-label={L(lang, { fa: 'منوی پایین', en: 'Tab bar', ar: 'شريط التنقل', ru: 'Панель вкладок', tr: 'Sekme çubuğu' })}>
        {mobileTabs.map((tab) => {
          const on = isRoute(tab.path);
          return (
            <button
              key={tab.path}
              type="button"
              class={`mobile-nav-btn ${on ? 'active' : ''}`}
              aria-current={on ? 'page' : undefined}
              onClick={() => go(tab.path)}
            >
              <span class="mobile-nav-ico">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
