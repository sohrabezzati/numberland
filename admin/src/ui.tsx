import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useApp } from './state';

/** Admin UI kit — small, dependency-free, theme- and direction-aware (logical CSS only). */

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ComponentChildren }) {
  return (
    <header class="a-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div class="a-head-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, actions, children, class: k, pad = true }: { title?: string; actions?: ComponentChildren; children: ComponentChildren; class?: string; pad?: boolean }) {
  return (
    <section class={cx('a-card', !pad && 'a-card--flush', k)}>
      {(title || actions) && (
        <div class="a-card-head">
          {title && <h2>{title}</h2>}
          {actions && <div class="a-card-actions">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ComponentChildren; hint?: ComponentChildren; tone?: 'good' | 'warn' | 'bad' | 'info' }) {
  return (
    <div class={cx('a-stat', tone && `a-stat--${tone}`)}>
      <span class="a-stat-label">{label}</span>
      <strong class="a-stat-value">{value}</strong>
      {hint && <span class="a-stat-hint">{hint}</span>}
    </div>
  );
}

export function Badge({ tone = 'muted', children }: { tone?: 'good' | 'warn' | 'bad' | 'info' | 'muted' | 'accent'; children: ComponentChildren }) {
  return <span class={`a-badge a-badge--${tone}`}>{children}</span>;
}

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft'; busy?: boolean; small?: boolean; disabled?: boolean; type?: 'button' | 'submit' };
export function Btn({ variant = 'soft', busy, small, children, class: k, disabled, type = 'button', ...rest }: BtnProps) {
  return (
    <button {...rest} type={type} class={cx('a-btn', `a-btn--${variant}`, small && 'a-btn--sm', busy && 'is-busy', k as string)} disabled={disabled || busy}>
      {busy && <span class="a-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, hint, children, wide }: { label: string; hint?: ComponentChildren; children: ComponentChildren; wide?: boolean }) {
  return (
    <label class={cx('a-field', wide && 'a-field--wide')}>
      <span class="a-field-label">{label}</span>
      {children}
      {hint && <span class="a-field-hint">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <label class={cx('a-toggle', disabled && 'is-disabled')}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span class="a-toggle-track" aria-hidden="true" />
      {label && <span>{label}</span>}
    </label>
  );
}

export function Empty({ title, sub }: { title: string; sub?: string }) {
  return (
    <div class="a-empty">
      <strong>{title}</strong>
      {sub && <span>{sub}</span>}
    </div>
  );
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const { t } = useApp();
  if (totalPages <= 1) return null;
  return (
    <nav class="a-pager" aria-label={t('صفحه‌بندی', 'Pagination')}>
      <Btn small disabled={page <= 0} onClick={() => onPage(page - 1)}>
        {t('قبلی', 'Previous')}
      </Btn>
      <span class="a-num">
        {page + 1} / {totalPages}
      </span>
      <Btn small disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>
        {t('بعدی', 'Next')}
      </Btn>
    </nav>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div class="a-modal-wrap" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class={cx('a-modal', wide && 'a-modal--wide')} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div class="a-modal-head">
          <h2>{title}</h2>
          <button type="button" class="a-icon-btn" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <div class="a-modal-body">{children}</div>
        {footer && <div class="a-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Async-data hook with reload; keeps the previous data while refreshing. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const { fail } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = async () => {
    const id = ++seq.current;
    setLoading(true);
    try {
      const d = await fn();
      if (id === seq.current) setData(d);
    } catch (e) {
      if (id === seq.current) fail(e);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  };
  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, loading, reload, setData };
}

/** Runs an action with a busy key + toast on success. */
export function useAction() {
  const { toast, fail } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async <T,>(key: string, fn: () => Promise<T>, okText?: string): Promise<T | undefined> => {
    setBusy(key);
    try {
      const r = await fn();
      if (okText) toast(okText);
      return r;
    } catch (e) {
      fail(e);
      return undefined;
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}

export function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

// ---------- formatting ----------

export const usd = (cents: number) => `$${(Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const usd4 = (v: number) => `$${Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
export const num = (n: number) => Number(n || 0).toLocaleString('en-US');

export function useFmtDate() {
  const { lang } = useApp();
  return (sec: number | null | undefined) =>
    sec ? new Date(Number(sec) * 1000).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
}

export function useAgo() {
  const { t } = useApp();
  return (sec: number | null | undefined) => {
    if (!sec) return t('هرگز', 'never');
    const d = Math.max(0, Math.floor(Date.now() / 1000) - Number(sec));
    if (d < 60) return t(`${d} ثانیه پیش`, `${d}s ago`);
    if (d < 3600) return t(`${Math.floor(d / 60)} دقیقه پیش`, `${Math.floor(d / 60)}m ago`);
    if (d < 86400) return t(`${Math.floor(d / 3600)} ساعت پیش`, `${Math.floor(d / 3600)}h ago`);
    return t(`${Math.floor(d / 86400)} روز پیش`, `${Math.floor(d / 86400)}d ago`);
  };
}

export const statusTone = (s: string | null | undefined): 'good' | 'warn' | 'bad' | 'info' | 'muted' => {
  const v = String(s || '').toLowerCase();
  if (/^(ok|published|complete|completed|approved|delivered|active|enabled)$/.test(v)) return 'good';
  if (/(fail|reject|error|blocked|cancel)/.test(v)) return 'bad';
  if (/(partial|pending|review|draft|out_of_stock|processing|running|skipped)/.test(v)) return 'warn';
  if (/archived/.test(v)) return 'muted';
  return 'info';
};
