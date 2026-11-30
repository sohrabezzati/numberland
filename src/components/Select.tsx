import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import type { ComponentChildren } from 'preact';
import { CheckIcon, ChevronDownIcon } from './Icons';
import { haptic } from '../telegram';

export interface SelectOption {
  value: string;
  label: string;
  /** Secondary text on the right of the row (e.g. a count). */
  hint?: string;
  /** Per-option language/direction, e.g. native language names. */
  lang?: string;
  dir?: 'ltr' | 'rtl';
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** Shown when no option matches `value`. */
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** `field` = full-width form control; `pill` = compact header control. */
  variant?: 'field' | 'pill';
  /** Custom trigger content (the pill variant shows e.g. a globe + badge). */
  trigger?: ComponentChildren;
  class?: string;
  /** Minimum menu width in px (defaults to the trigger width). */
  menuWidth?: number;
}

let uid = 0;
const GAP = 6;
const MAX_H = 320;

/**
 * Accessible custom select (button + listbox) replacing the native <select>, whose OS menu can't be styled.
 * The menu is portalled to <body> with fixed positioning so sheets/cards with overflow never clip it.
 */
export function Select({
  value,
  options,
  onChange,
  placeholder,
  id,
  ariaLabel,
  disabled,
  variant = 'field',
  trigger,
  class: className = '',
  menuWidth,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxH: number; up: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const baseId = useRef(`sel-${++uid}`).current;

  const selectedIdx = options.findIndex((o) => o.value === value);
  const selected = selectedIdx >= 0 ? options[selectedIdx] : undefined;

  const place = () => {
    const b = btnRef.current?.getBoundingClientRect();
    if (!b) return;
    const below = window.innerHeight - b.bottom - GAP - 8;
    const above = b.top - GAP - 8;
    const up = below < Math.min(MAX_H, 200) && above > below;
    const width = Math.max(b.width, menuWidth || 0);
    const rtl = document.documentElement.dir === 'rtl';
    // Align to the trigger's start edge, then keep the menu inside the viewport.
    let left = rtl ? b.right - width : b.left;
    left = Math.min(Math.max(8, left), window.innerWidth - width - 8);
    setPos({ top: up ? b.top - GAP : b.bottom + GAP, left, width, maxH: Math.min(MAX_H, up ? above : below), up });
  };

  const openMenu = (at?: number) => {
    if (disabled) return;
    place();
    setActive(at ?? (selectedIdx >= 0 ? selectedIdx : firstEnabled(options, 0, 1)));
    setOpen(true);
    haptic('light');
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  };

  const commit = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    haptic('selection');
    close();
    if (o.value !== value) onChange(o.value);
  };

  // Focus the list when it opens; keep the active row in view.
  useLayoutEffect(() => {
    if (open) listRef.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`#${baseId}-o${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // Outside click closes; scroll/resize keep the menu attached to its trigger.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !listRef.current?.contains(t)) close(false);
    };
    const onMove = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      place();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  const typeahead = (key: string) => {
    const now = Date.now();
    typed.current = { text: (now - typed.current.at > 600 ? '' : typed.current.text) + key.toLowerCase(), at: now };
    const q = typed.current.text;
    const start = Math.max(active, 0);
    for (let k = 1; k <= options.length; k++) {
      const i = (start + (q.length === 1 ? k : k - 1)) % options.length;
      if (!options[i].disabled && options[i].label.toLowerCase().startsWith(q)) return i;
    }
    return -1;
  };

  const onTriggerKey = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      openMenu(e.key === 'ArrowUp' ? firstEnabled(options, options.length - 1, -1) : undefined);
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const i = typeahead(e.key);
      if (i >= 0) openMenu(i);
    }
  };

  const onListKey = (e: KeyboardEvent) => {
    const n = options.length;
    if (e.key === 'ArrowDown') setActive((i) => firstEnabled(options, Math.min(i + 1, n - 1), 1, i));
    else if (e.key === 'ArrowUp') setActive((i) => firstEnabled(options, Math.max(i - 1, 0), -1, i));
    else if (e.key === 'Home') setActive(firstEnabled(options, 0, 1));
    else if (e.key === 'End') setActive(firstEnabled(options, n - 1, -1));
    else if (e.key === 'Enter' || e.key === ' ') commit(active);
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') return close(false);
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const i = typeahead(e.key);
      if (i >= 0) setActive(i);
    } else return;
    e.preventDefault();
  };

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        type="button"
        class={`ui-select ui-select-${variant} ${open ? 'is-open' : ''} ${className}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${baseId}-list` : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onTriggerKey}
      >
        {trigger ?? (
          <span class={`ui-select-value ${selected ? '' : 'is-placeholder'}`}>
            <bdi lang={selected?.lang} dir={selected?.dir}>{selected?.label ?? placeholder ?? ''}</bdi>
          </span>
        )}
        <span class="ui-select-chevron" aria-hidden="true">
          <ChevronDownIcon size={variant === 'pill' ? 13 : 16} />
        </span>
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={`${baseId}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel ? undefined : id}
            aria-activedescendant={active >= 0 ? `${baseId}-o${active}` : undefined}
            class={`ui-select-menu ${pos.up ? 'is-up' : ''}`}
            dir={document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'}
            style={{
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              minWidth: `${pos.width}px`,
              maxHeight: `${pos.maxH}px`,
              transform: pos.up ? 'translateY(-100%)' : undefined,
            }}
            onKeyDown={onListKey}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                id={`${baseId}-o${i}`}
                role="option"
                aria-selected={o.value === value}
                aria-disabled={o.disabled || undefined}
                class={`ui-select-option ${i === active ? 'is-active' : ''} ${o.value === value ? 'is-selected' : ''}`}
                onPointerMove={() => !o.disabled && active !== i && setActive(i)}
                onClick={() => commit(i)}
              >
                {/* <bdi> keeps each label's own direction while every row aligns to the menu's edge. */}
                <span class="ui-select-option-label">
                  <bdi lang={o.lang} dir={o.dir}>{o.label}</bdi>
                </span>
                {o.hint && <span class="ui-select-option-hint">{o.hint}</span>}
                <span class="ui-select-check" aria-hidden="true">
                  {o.value === value && <CheckIcon size={15} />}
                </span>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}

/** First enabled index from `from` stepping by `step`; falls back to `fallback`. */
function firstEnabled(options: SelectOption[], from: number, step: 1 | -1, fallback = -1): number {
  for (let i = from; i >= 0 && i < options.length; i += step) if (!options[i].disabled) return i;
  return fallback;
}
