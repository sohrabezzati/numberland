import { createContext } from 'preact';
import { useCallback, useContext, useEffect, useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { ApiError, api, setAuthLostHandler } from './api';

export type Lang = 'fa' | 'en';
export type Theme = 'light' | 'dark';
export type Mfa = 'ok' | 'required' | 'enroll';

export interface Me {
  user: { id: number; name: string; email: string | null; role: 'owner' | 'admin' };
  mfa: Mfa;
  totpEnabled: boolean;
  recoveryCodesLeft: number;
}

interface Toast {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  me: Me | null;
  booting: boolean;
  refreshMe: () => Promise<Me | null>;
  logout: () => Promise<void>;
  isOwner: boolean;
  route: string;
  go: (path: string) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  fail: (err: unknown) => void;
  toasts: Toast[];
  /** fa/en text picker. */
  t: (fa: string, en: string) => string;
}

const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

const ls = (k: string, fb: string) => {
  try {
    return localStorage.getItem(k) || fb;
  } catch {
    return fb;
  }
};

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [lang, setLangState] = useState<Lang>(() => (ls('gelim_admin_lang', 'fa') === 'en' ? 'en' : 'fa'));
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = ls('gelim_admin_theme', '');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [me, setMe] = useState<Me | null>(null);
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState(() => location.pathname || '/');
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const h = document.documentElement;
    h.lang = lang;
    h.dir = lang === 'fa' ? 'rtl' : 'ltr';
    h.dataset.theme = theme;
  }, [lang, theme]);

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('gelim_admin_lang', l);
    } catch {}
  };
  const setTheme = (t: Theme) => {
    setThemeState(t);
    try {
      localStorage.setItem('gelim_admin_theme', t);
    } catch {}
  };

  const t = useCallback((fa: string, en: string) => (lang === 'fa' ? fa : en), [lang]);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((x) => [...x, { id, text, tone }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), tone === 'error' ? 6000 : 3200);
  }, []);
  const fail = useCallback((err: unknown) => toast(err instanceof Error ? err.message : String(err), 'error'), [toast]);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api.get<Me>('/auth/me');
      setMe(m);
      return m;
    } catch {
      setMe(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshMe().finally(() => setBooting(false));
    setAuthLostHandler((err: ApiError) => {
      if (err.code === 'MFA_REQUIRED' || err.code === 'MFA_ENROLL') void refreshMe();
      else setMe(null);
    });
    const onPop = () => setRoute(location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [refreshMe]);

  const go = useCallback((path: string) => {
    if (path !== location.pathname) history.pushState(null, '', path);
    setRoute(path);
    window.scrollTo(0, 0);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setMe(null);
    go('/');
  }, [go]);

  const value = useMemo<Ctx>(
    () => ({ lang, setLang, theme, setTheme, me, booting, refreshMe, logout, isOwner: me?.user.role === 'owner', route, go, toast, fail, toasts, t }),
    [lang, theme, me, booting, refreshMe, logout, route, go, toast, fail, toasts, t],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
