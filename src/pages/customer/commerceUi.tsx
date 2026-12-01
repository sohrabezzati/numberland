/**
 * Small presentation helpers shared by the commerce pages (Social, Digital, Wallet).
 * Styles live in src/styles/commerce.css (`.cm-*`).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LangCode } from '../../types';
import { L } from '../../i18n';
import { haptic } from '../../telegram';
import { CheckIcon, CopyIcon } from '../../components/Icons';
import { EmptyArt, type EmptyArtKind } from '../../components/brand/EmptyArt';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** Maps a semantic tone onto the shared semantic badges (panels.css). */
export const TONE_BADGE: Record<Tone, string> = {
  success: 'badge-success',
  warning: 'badge-warning',
  danger: 'badge-danger',
  info: 'badge-info',
  neutral: 'badge-neutral',
};

const DATE_LOCALE: Record<LangCode, string> = { fa: 'fa', en: 'en-GB', ar: 'ar', ru: 'ru-RU', tr: 'tr-TR' };

/** Short date + time for ledgers and order cards. Accepts unix seconds or milliseconds. */
export function fmtDateTime(ts: number | undefined | null, lang: LangCode): string {
  const n = Number(ts || 0);
  if (!n) return '';
  const ms = n < 1e12 ? n * 1000 : n;
  try {
    return new Date(ms).toLocaleString(DATE_LOCALE[lang] || 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      numberingSystem: 'latn',
    } as Intl.DateTimeFormatOptions);
  } catch {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
  }
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older Telegram webviews: fall back to a hidden textarea.
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/** Tracks which item was copied last, so its button can flip to "Copied" for a moment. */
export function useCopy(resetMs = 1600) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async (text: string, id: string = text): Promise<boolean> => {
    const ok = await writeClipboard(text);
    if (ok) {
      haptic('success');
      setCopiedId(id);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopiedId(null), resetMs);
    } else {
      haptic('error');
    }
    return ok;
  };
  return { copiedId, copy };
}

export function copyLabels(lang: LangCode) {
  return {
    copy: L(lang, { fa: 'کپی', en: 'Copy', ar: 'نسخ', ru: 'Копировать', tr: 'Kopyala' }),
    copied: L(lang, { fa: 'کپی شد', en: 'Copied', ar: 'تم النسخ', ru: 'Скопировано', tr: 'Kopyalandı' }),
  };
}

/** Copy button that flips to a check + "Copied" state; announces the change to screen readers. */
export function CopyButton({
  lang,
  copied,
  onCopy,
  ariaLabel,
  iconOnly = false,
}: {
  lang: LangCode;
  copied: boolean;
  onCopy: () => void;
  ariaLabel?: string;
  iconOnly?: boolean;
}) {
  const t = copyLabels(lang);
  return (
    <button
      type="button"
      class={`copy-btn cm-copy-btn ${copied ? 'is-copied' : ''} ${iconOnly ? 'is-icon' : ''}`}
      aria-label={ariaLabel || t.copy}
      onClick={onCopy}
    >
      {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      {!iconOnly && <span aria-live="polite">{copied ? t.copied : t.copy}</span>}
      {iconOnly && (
        <span class="sr-only" aria-live="polite">
          {copied ? t.copied : ''}
        </span>
      )}
    </button>
  );
}

/** Placeholder cards shown while a catalog loads. */
export function SkeletonCards({ count = 4, grid = false, label }: { count?: number; grid?: boolean; label: string }) {
  return (
    <div class={grid ? 'cm-skel-grid' : 'cm-skel-list'} role="status" aria-busy="true">
      <span class="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} class="cm-skel-card" aria-hidden="true">
          <div class="cm-skel-row">
            <span class="skeleton skeleton-circle" />
            <div class="cm-skel-lines">
              <span class="skeleton skeleton-text cm-skel-short" />
              <span class="skeleton skeleton-text" />
            </div>
          </div>
          <span class="skeleton skeleton-text cm-skel-wide" />
        </div>
      ))}
    </div>
  );
}

/** Friendly empty / error state with an optional call to action. */
export function EmptyState({
  icon,
  art,
  title,
  body,
  action,
  compact = false,
}: {
  icon?: ComponentChildren;
  /** Illustration for the state; takes precedence over `icon`. */
  art?: EmptyArtKind;
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
  compact?: boolean;
}) {
  return (
    <div class={`empty-state cm-empty ${compact ? 'compact' : 'card'}`}>
      {art ? (
        <EmptyArt kind={art} compact={compact} />
      ) : icon && (
        <span class="empty-state-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <p class="empty-state-title">{title}</p>
      {body && <p class="empty-state-text">{body}</p>}
      {action && (
        <button type="button" class="btn btn-navy cm-empty-cta" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
