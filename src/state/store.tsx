import { createContext } from 'preact';
import { useContext, useState, useEffect, useCallback, useMemo } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { BootstrapData, CurrencyCode, LangCode, ThemeMode, User } from '../types';
import { api, ApiError, getTelegramWebApp, isTelegramMiniApp, telegramSignIn } from '../api/client';
import { isRtl, localizeError, normalizeLang } from '../i18n';
import {
  applyChromeColors,
  bindBackButton,
  disableSwipeToClose,
  haptic,
  initViewport,
  subscribe,
  tgApp,
} from '../telegram';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastState {
  message: string;
  type: ToastType;
  action?: { label: string; path: string };
}

export interface AppStore {
  route: string;
  navigate: (path: string) => void;
  goBack: () => void;
  authChecked: boolean;
  user: User | null;
  bootstrap: BootstrapData | null;
  bootstrapError: string | null;
  lang: LangCode;
  currency: CurrencyCode;
  theme: ThemeMode;
  afnPerUsd: number;
  toast: ToastState | null;
  cmdOpen: boolean;
  setCmdOpen: (v: boolean) => void;
  showToast: (msg: string, type?: ToastType, action?: { label: string; path: string }) => void;
  showError: (err: unknown) => void;
  dismissToast: () => void;
  setLang: (l: LangCode) => void;
  toggleCurrency: () => void;
  toggleTheme: () => void;
  refreshBootstrap: () => Promise<BootstrapData | null>;
  logout: () => Promise<void>;
  setUserDirect: (u: User | null) => void;
  /** Lets a page claim the Telegram BackButton (e.g. to close an open detail view). */
  setBackOverride: (fn: (() => void) | null) => void;
}

const StoreCtx = createContext<AppStore | null>(null);

function readLs(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeLs(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** First-load language: saved choice, else Telegram's language, else English. */
function initialLang(): LangCode {
  const saved = readLs('yt_lang', '');
  if (saved) return normalizeLang(saved);
  const tgLang = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { language_code?: string } } } } })
    .Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
  // Then the browser's language, so a Persian visitor from search lands on Persian.
  return normalizeLang(tgLang || (typeof navigator !== 'undefined' ? navigator.language : '') || 'en');
}

/** Theme: explicit user choice wins; otherwise follow Telegram's color scheme. */
function initialTheme(): ThemeMode {
  const manual = readLs('yt_theme_manual', '') === '1';
  if (manual) return readLs('yt_theme', 'light') === 'dark' ? 'dark' : 'light';
  const scheme = tgApp()?.colorScheme;
  if (scheme) return scheme === 'dark' ? 'dark' : 'light';
  return readLs('yt_theme', 'light') === 'dark' ? 'dark' : 'light';
}

function startParam(): string {
  const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { start_param?: string } } } }).Telegram?.WebApp;
  return String(tg?.initDataUnsafe?.start_param || '');
}

/**
 * Mini App opened from a payment return (startapp=hesab_<orderId>_<txId>): rewrite the URL into
 * the wallet page's own auto-verify form before the first render.
 */
function applyHesabStartParam() {
  const m = /^hesab_(\d+)(?:_([A-Za-z0-9_-]+))?$/.exec(startParam());
  if (!m || window.location.search.includes('hesab=')) return;
  const q = new URLSearchParams({ hesab: 'success', orderId: m[1] });
  if (m[2]) q.set('data', JSON.stringify({ transaction_id: m[2] }));
  window.history.replaceState({}, '', `/panel/wallet?${q}`);
}

const ROOT_ROUTES = new Set(['/', '/panel', '/panel/']);

export function StoreProvider({ children }: { children: ComponentChildren }) {
  const [route, setRoute] = useState<string>(() => {
    if (isTelegramMiniApp()) applyHesabStartParam();
    const p = window.location.pathname || '/';
    return isTelegramMiniApp() && p === '/' ? '/panel' : p;
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [lang, setLangState] = useState<LangCode>(initialLang);
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => (readLs('yt_cur', 'AFN') === 'USD' ? 'USD' : 'AFN'));
  const [theme, setThemeState] = useState<ThemeMode>(initialTheme);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [backOverride, setBackOverrideState] = useState<(() => void) | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  const showToast = useCallback((msg: string, type: ToastType = 'info', action?: { label: string; path: string }) => {
    const next: ToastState = { message: msg, type, action };
    setToast(next);
    if (type === 'success') haptic('success');
    else if (type === 'error') haptic('error');
    else if (type === 'warning') haptic('warning');
    setTimeout(() => setToast((cur) => (cur === next ? null : cur)), action ? 5200 : type === 'error' ? 4600 : 3400);
  }, []);

  const showError = useCallback(
    (err: unknown) => {
      const fb = localizeError(err, lang);
      showToast(fb.message, 'error', fb.action);
    },
    [lang, showToast]
  );

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
    }
    setRoute(path);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const goBack = useCallback(() => {
    if (window.history.length > 1) window.history.back();
    else navigate('/panel');
  }, [navigate]);

  const setBackOverride = useCallback((fn: (() => void) | null) => {
    // Wrap in a thunk so useState doesn't treat the handler as an updater.
    setBackOverrideState(() => fn);
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === 'Escape') setCmdOpen(false);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Telegram chrome: viewport/safe-area CSS vars, swipe handling, theme sync.
  useEffect(() => {
    const offViewport = initViewport();
    disableSwipeToClose();
    const offTheme = subscribe('themeChanged', () => {
      if (readLs('yt_theme_manual', '') === '1') return;
      const scheme = tgApp()?.colorScheme;
      if (scheme) setThemeState(scheme === 'dark' ? 'dark' : 'light');
    });
    return () => {
      offViewport();
      offTheme();
    };
  }, []);

  // Native Telegram BackButton: visible on every non-root screen (or when a page claims it).
  useEffect(() => {
    const path = route.split('?')[0];
    const visible = Boolean(backOverride) || cmdOpen || !ROOT_ROUTES.has(path);
    const handler = () => {
      if (cmdOpen) setCmdOpen(false);
      else if (backOverride) backOverride();
      else goBack();
    };
    return bindBackButton(visible, handler);
  }, [route, backOverride, cmdOpen, goBack]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
    writeLs('yt_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    writeLs('yt_theme', theme);
    // Wait for the theme's CSS variables to apply before reading --canvas.
    requestAnimationFrame(() => applyChromeColors(theme));
  }, [theme]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await api.get<BootstrapData>('/api/bootstrap');
      setBootstrap(data);
      setUser(data.user);
      setBootstrapError(null);
      if (data.user.lang) setLangState(normalizeLang(data.user.lang));
      if (data.user.currency) setCurrencyState(data.user.currency);
      return data;
    } catch (err) {
      setBootstrapError(err instanceof ApiError ? err.code || 'ERROR' : 'NETWORK');
      return null;
    }
  }, []);

  useEffect(() => {
    const tg = getTelegramWebApp();
    if (tg) {
      tg.ready?.();
      tg.expand?.();
    }
    (async () => {
      try {
        if (tg) {
          // Verified Telegram sign-in (account is created on first open), then load everything.
          try {
            await telegramSignIn();
          } catch (err) {
            setBootstrapError(err instanceof ApiError ? err.code || 'ERROR' : 'NETWORK');
            return;
          }
          const data = await refreshBootstrap();
          if (data?.user) setUser(data.user);
          // Deep links: t.me/<bot>/app?startapp=wallet | orders | order_<id> (ref_* is handled server-side).
          const sp = startParam();
          const target = sp === 'wallet' ? '/panel/wallet' : sp === 'orders' || /^order_/.test(sp) ? '/panel/orders' : null;
          if (target && data?.user) navigate(target);
        } else {
          const res = await api.get<{ user: User | null }>('/api/auth/me');
          if (res.user) {
            setUser(res.user);
            await refreshBootstrap();
          }
        }
      } catch {
        setUser(null);
      } finally {
        setAuthChecked(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshBootstrap]);

  const setLang = useCallback(
    (next: LangCode) => {
      setLangState(next);
      haptic('selection');
      if (user) api.post('/api/prefs', { lang: next }).catch(() => {});
    },
    [user]
  );

  const toggleCurrency = useCallback(() => {
    setCurrencyState((prev) => {
      const next: CurrencyCode = prev === 'AFN' ? 'USD' : 'AFN';
      writeLs('yt_cur', next);
      if (user) api.post('/api/prefs', { currency: next }).catch(() => {});
      return next;
    });
    haptic('selection');
  }, [user]);

  const toggleTheme = useCallback(() => {
    writeLs('yt_theme_manual', '1');
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
    haptic('selection');
  }, []);

  const logout = useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setUser(null);
    setBootstrap(null);
    navigate('/');
  }, [navigate]);

  const afnPerUsd = bootstrap?.config?.afnPerUsd || 70;

  // Memoized so consumers only re-render when something they can observe actually changed.
  const value = useMemo<AppStore>(
    () => ({
      route,
      navigate,
      goBack,
      authChecked,
      user,
      bootstrap,
      bootstrapError,
      lang,
      currency,
      theme,
      afnPerUsd,
      toast,
      cmdOpen,
      setCmdOpen,
      showToast,
      showError,
      dismissToast,
      setLang,
      toggleCurrency,
      toggleTheme,
      refreshBootstrap,
      logout,
      setUserDirect: setUser,
      setBackOverride,
    }),
    [
      route,
      navigate,
      goBack,
      authChecked,
      user,
      bootstrap,
      bootstrapError,
      lang,
      currency,
      theme,
      afnPerUsd,
      toast,
      cmdOpen,
      showToast,
      showError,
      dismissToast,
      setLang,
      toggleCurrency,
      toggleTheme,
      refreshBootstrap,
      logout,
      setBackOverride,
    ]
  );

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): AppStore {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be inside StoreProvider');
  return ctx;
}
