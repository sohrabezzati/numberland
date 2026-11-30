import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { CloseIcon } from './Icons';
import { useScrollLock } from '../hooks/useScrollLock';
import { useStore } from '../state/store';
import { L } from '../i18n';
import { haptic } from '../telegram';

interface SheetProps {
  open: boolean;
  title: string;
  /** Optional one-line description under the title. */
  subtitle?: string;
  onClose: () => void;
  children: ComponentChildren;
  /** Optional sticky footer (e.g. primary action buttons). */
  footer?: ComponentChildren;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Dialog focus management: moves focus into `ref` on open (or to `initialFocus`), traps Tab inside,
 * closes on Escape, and restores focus to the previously focused element on close.
 */
export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onClose?: () => void,
  initialFocus?: RefObject<HTMLElement | null>
) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const target = initialFocus?.current || ref.current;
      target?.focus({ preventScroll: true });
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && closeRef.current) {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      const nodes = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => n.offsetParent !== null || n === document.activeElement
      );
      if (nodes.length === 0) {
        e.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus({ preventScroll: true });
      }
    };
  }, [open]);
}

export function Sheet({ open, title, subtitle, onClose, children, footer }: SheetProps) {
  const { lang } = useStore();
  const panelRef = useRef<HTMLDivElement>(null);
  useScrollLock(open);
  useDialogFocus(panelRef, open, onClose);

  useEffect(() => {
    if (open) haptic('light');
  }, [open]);

  if (!open) return null;

  return (
    <div
      class="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        class="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
      >
        <span class="sheet-grabber" aria-hidden="true" />
        <div class="sheet-head">
          <div class="grow">
            <h2 id="sheet-title">{title}</h2>
            {subtitle && <p class="sheet-sub">{subtitle}</p>}
          </div>
          <button
            type="button"
            class="icon-btn"
            onClick={onClose}
            aria-label={L(lang, { fa: 'بستن', en: 'Close', ar: 'إغلاق', ru: 'Закрыть', tr: 'Kapat' })}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <div class="sheet-body">{children}</div>
        {footer && <div class="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}
