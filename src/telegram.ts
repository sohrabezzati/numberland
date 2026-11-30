/**
 * Thin, typed wrapper around the Telegram Mini App SDK (window.Telegram.WebApp).
 * Every helper is a safe no-op outside Telegram or on older clients lacking a feature.
 */

type Unsub = () => void;
type InvoiceStatus = 'paid' | 'cancelled' | 'failed' | 'pending';

interface Insets {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
}

export interface TgWebApp {
  initData?: string;
  version?: string;
  platform?: string;
  colorScheme?: 'light' | 'dark';
  viewportStableHeight?: number;
  safeAreaInset?: Insets;
  contentSafeAreaInset?: Insets;
  ready?: () => void;
  expand?: () => void;
  openLink?: (url: string, opts?: { try_instant_view?: boolean }) => void;
  openTelegramLink?: (url: string) => void;
  openInvoice?: (url: string, cb?: (status: InvoiceStatus) => void) => void;
  isVersionAtLeast?: (v: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  disableVerticalSwipes?: () => void;
  onEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  offEvent?: (event: string, handler: (...args: unknown[]) => void) => void;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  Serverless?: {
    call: (
      name: string,
      input: Record<string, unknown>,
      cb: (err: { message?: string; type?: string; parameters?: { code?: string } } | null, result?: unknown) => void
    ) => void;
  };
}

/** The raw WebApp object whenever the SDK script is present (even outside Telegram). */
export function rawWebApp(): TgWebApp | null {
  return (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp || null;
}

/** The WebApp object only when actually running inside Telegram with init data. */
export function tgApp(): TgWebApp | null {
  const tg = rawWebApp();
  return tg && tg.initData ? tg : null;
}

function supports(v: string): boolean {
  const tg = tgApp();
  try {
    return Boolean(tg?.isVersionAtLeast?.(v));
  } catch {
    return false;
  }
}

export type HapticKind = 'success' | 'error' | 'warning' | 'light' | 'medium' | 'heavy' | 'soft' | 'rigid' | 'selection';

/**
 * Tactile feedback. Conventions used across the app:
 * - 'selection' — tab / segment / option changes;
 * - 'light'     — opening a sheet, popover or search;
 * - 'soft'      — copy to clipboard, minor confirmations;
 * - 'success' | 'warning' | 'error' — outcomes (toasts fire these automatically).
 */
export function haptic(kind: HapticKind) {
  const h = tgApp()?.HapticFeedback;
  if (!h || !supports('6.1')) return;
  try {
    if (kind === 'success' || kind === 'error' || kind === 'warning') h.notificationOccurred(kind);
    else if (kind === 'selection') h.selectionChanged();
    else h.impactOccurred(kind);
  } catch {
    /* ignore */
  }
}

/** Ask Telegram to confirm before the user closes the Mini App (e.g. during a payment). */
export function setClosingConfirmation(enabled: boolean) {
  const tg = tgApp();
  if (!tg || !supports('6.2')) return;
  try {
    if (enabled) tg.enableClosingConfirmation?.();
    else tg.disableClosingConfirmation?.();
  } catch {
    /* ignore */
  }
}

/** Opens a Telegram Stars invoice link natively and resolves with its final status. */
export function openInvoice(url: string): Promise<InvoiceStatus> {
  const tg = tgApp();
  return new Promise((resolve) => {
    if (!tg?.openInvoice || !supports('6.1')) {
      if (tg?.openTelegramLink) tg.openTelegramLink(url);
      else window.open(url, '_blank', 'noopener');
      resolve('pending');
      return;
    }
    try {
      tg.openInvoice(url, (status) => resolve(status || 'pending'));
    } catch {
      resolve('failed');
    }
  });
}

export function openExternalLink(url: string) {
  const tg = tgApp();
  if (tg?.openLink) tg.openLink(url);
  else window.open(url, '_blank', 'noopener');
}

export function subscribe(event: string, handler: (...args: unknown[]) => void): Unsub {
  const tg = tgApp();
  if (!tg?.onEvent) return () => {};
  tg.onEvent(event, handler);
  return () => tg.offEvent?.(event, handler);
}

/**
 * Marks <html> with `tg-native` while running in Telegram with our theme matching Telegram's colour
 * scheme, so tokens.css can adopt the user's Telegram background colours (--tg-theme-*).
 */
export function syncTelegramTheme(theme: 'light' | 'dark') {
  const tg = tgApp();
  const native = Boolean(tg && tg.colorScheme === theme);
  document.documentElement.classList.toggle('tg-native', native);
}

/** Paints Telegram's header/background to match the app theme. */
export function applyChromeColors(theme: 'light' | 'dark') {
  syncTelegramTheme(theme);
  const tg = tgApp();
  if (!tg || !supports('6.1')) return;
  const css = getComputedStyle(document.documentElement);
  const bg = css.getPropertyValue('--canvas').trim() || (theme === 'dark' ? '#0b1120' : '#f6f9fc');
  const bar = css.getPropertyValue('--surface').trim() || bg;
  // Telegram only accepts #RRGGBB (or theme keys); skip values it would reject.
  const isHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
  try {
    if (isHex(bg)) {
      tg.setHeaderColor?.(bg);
      tg.setBackgroundColor?.(bg);
    }
    if (supports('7.10') && isHex(bar)) tg.setBottomBarColor?.(bar);
  } catch {
    /* ignore */
  }
}

/**
 * Mirrors Telegram's stable viewport height and safe-area insets into CSS variables:
 * --app-height, --safe-top, --safe-bottom (device + Telegram content insets).
 */
export function initViewport(): Unsub {
  const root = document.documentElement;
  const sync = () => {
    const tg = tgApp();
    const h = tg?.viewportStableHeight;
    root.style.setProperty('--app-height', h && h > 0 ? `${h}px` : '100dvh');
    const top = Number(tg?.safeAreaInset?.top || 0) + Number(tg?.contentSafeAreaInset?.top || 0);
    const bottom = Number(tg?.safeAreaInset?.bottom || 0) + Number(tg?.contentSafeAreaInset?.bottom || 0);
    root.style.setProperty('--safe-top', `${top}px`);
    root.style.setProperty('--safe-bottom', `${bottom}px`);
  };
  sync();
  const offs = [
    subscribe('viewportChanged', sync),
    subscribe('safeAreaChanged', sync),
    subscribe('contentSafeAreaChanged', sync),
    subscribe('themeChanged', () => {
      const current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      applyChromeColors(current);
    }),
  ];
  window.addEventListener('resize', sync);
  return () => {
    offs.forEach((off) => off());
    window.removeEventListener('resize', sync);
  };
}

/** Prevents the swipe-down-to-close gesture from fighting with scrollable content. */
export function disableSwipeToClose() {
  const tg = tgApp();
  if (tg && supports('7.7')) {
    try {
      tg.disableVerticalSwipes?.();
    } catch {
      /* ignore */
    }
  }
}

/** Shows Telegram's native BackButton while `visible`, invoking `onBack` when pressed. */
export function bindBackButton(visible: boolean, onBack: () => void): Unsub {
  const bb = tgApp()?.BackButton;
  if (!bb || !supports('6.1')) return () => {};
  if (!visible) {
    bb.hide();
    return () => {};
  }
  bb.onClick(onBack);
  bb.show();
  return () => {
    bb.offClick(onBack);
  };
}
