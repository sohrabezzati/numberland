import { createContext } from 'preact';
import { useContext, useState, useEffect, useCallback } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { BootstrapData, CurrencyCode, LangCode, ThemeMode, User } from '../types';
import { api, getTelegramWebApp, isTelegramMiniApp } from '../api/client';
import { isRtl, localizeError } from '../i18n';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastState {
  message: string;
  type: ToastType;
  action?: { label: string; path: string };
}

export interface AppStore {
  route: string;
  navigate: (path: string) => void;
  authChecked: boolean;
  user: User | null;
  bootstrap: BootstrapData | null;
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
}

const StoreCtx = createContext<AppStore | null>(null);

function readLs(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ComponentChildren }) {
  const [route, setRoute] = useState<string>(() => {
    const p = window.location.pathname || '/';
    return isTelegramMiniApp() && p === '/' ? '/panel' : p;
  });
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [lang, setLangState] = useState<LangCode>(() => (readLs('yt_lang', 'fa') as LangCode) || 'fa');
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => (readLs('yt_cur', 'AFN') === 'USD' ? 'USD' : 'AFN'));
  const [theme, setThemeState] = useState<ThemeMode>(() => (readLs('yt_theme', 'light') === 'dark' ? 'dark' : 'light'));
  const [toast, setToast] = useState<ToastState | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);

  const dismissToast = useCallback(() => setToast(null), []);

  const showToast = useCallback((msg: string, type: ToastType = 'info', action?: { label: string; path: string }) => {
    const next: ToastState = { message: msg, type, action };
    setToast(next);
    setTimeout(() => setToast((cur) => (cur === next ? null : cur)), action ? 5200 : 3400);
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

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
    try { localStorage.setItem('yt_lang', lang); } catch {}
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('yt_theme', theme); } catch {}
  }, [theme]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await api.get<BootstrapData>('/api/bootstrap');
      setBootstrap(data);
      setUser(data.user);
      if (data.user.lang) setLangState(data.user.lang);
      if (data.user.currency) setCurrencyState(data.user.currency);
      return data;
    } catch {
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
          const data = await refreshBootstrap();
          if (data?.user) setUser(data.user);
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
  }, [refreshBootstrap]);

  const setLang = useCallback(
    (next: LangCode) => {
      setLangState(next);
      if (user) api.post('/api/prefs', { lang: next }).catch(() => {});
    },
    [user]
  );

  const toggleCurrency = useCallback(() => {
    setCurrencyState((prev) => {
      const next: CurrencyCode = prev === 'AFN' ? 'USD' : 'AFN';
      try { localStorage.setItem('yt_cur', next); } catch {}
      if (user) api.post('/api/prefs', { currency: next }).catch(() => {});
      return next;
    });
  }, [user]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const logout = useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setUser(null);
    setBootstrap(null);
    navigate('/');
  }, [navigate]);

  const afnPerUsd = bootstrap?.config?.afnPerUsd || 70;

  return (
    <StoreCtx.Provider
      value={{
        route,
        navigate,
        authChecked,
        user,
        bootstrap,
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
      }}
    >
      {children}
    </StoreCtx.Provider>
  );
}

export function useStore(): AppStore {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be inside StoreProvider');
  return ctx;
}

