/**
 * Building blocks of the Virtual Numbers page: app avatar, the app picker (sheet body), the rental
 * period cards and the operator chips. Selection controls are real radio inputs (visually hidden),
 * so they work in every webview, keep native keyboard support (arrow keys move within the group)
 * and announce correctly to screen readers. Styles: src/styles/customer.css (`.vn-*`).
 */
import { useMemo, useState } from 'preact/hooks';
import { L, appName, formatMoneyCents } from '../../i18n';
import type { LangCode } from '../../types';
import { CheckIcon, CloseIcon, SearchIcon } from '../../components/Icons';
import { EmptyArt } from '../../components/brand/EmptyArt';
import { ProductLogo } from '../../components/ProductLogo';
import { durationLabel } from './customerUi';

type Money = { currency: Parameters<typeof formatMoneyCents>[1]; afnPerUsd: number; lang: LangCode };
export interface AppService {
  code: string;
  name: string;
  emoji: string;
}

export function AppAvatar({ service, size = 36 }: { service: AppService; lang?: LangCode; size?: number }) {
  return <ProductLogo name={service.name} emoji={service.emoji} size={size} />;
}

function AppTile({ s, active, lang, onPick }: { s: AppService; active: boolean; lang: LangCode; onPick: (code: string) => void }) {
  const local = appName(s.name, lang);
  return (
    <button type="button" class={`vn-app ${active ? 'is-active' : ''}`} aria-pressed={active} onClick={() => onPick(s.code)}>
      <AppAvatar service={s} lang={lang} />
      <span class="vn-app-text">
        <span class="vn-app-name" dir="auto">{local}</span>
        {local !== s.name && <span class="vn-app-sub" dir="ltr">{s.name}</span>}
      </span>
      {active && (
        <span class="vn-app-check" aria-hidden="true">
          <CheckIcon size={12} />
        </span>
      )}
    </button>
  );
}

const PAGE = 90;

/** Sheet body: pinned search, popular apps, then every app A–Z (paged for speed). */
export function AppPicker({
  services,
  popular,
  current,
  lang,
  onPick,
}: {
  services: AppService[];
  popular: AppService[];
  current: string;
  lang: LangCode;
  onPick: (code: string) => void;
}) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const query = q.trim().toLowerCase();

  const sorted = useMemo(
    () => [...services].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })),
    [services],
  );
  const results = useMemo(() => {
    if (!query) return sorted;
    const scored: Array<[number, AppService]> = [];
    for (const s of sorted) {
      const en = s.name.toLowerCase();
      const local = appName(s.name, lang).toLowerCase();
      const code = s.code.toLowerCase();
      const score =
        en === query || local === query || code === query ? 0 : en.startsWith(query) || local.startsWith(query) ? 1 : en.includes(query) || local.includes(query) ? 2 : -1;
      if (score >= 0) scored.push([score, s]);
    }
    return scored.sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  }, [sorted, query, lang]);

  const count = services.length.toLocaleString('en-US');
  return (
    <div class="vn-picker">
      <div class="vn-picker-search" role="search">
        <SearchIcon size={16} />
        <input
          class="input"
          type="search"
          enterKeyHint="search"
          aria-label={L(lang, { fa: 'جستجوی اپ', en: 'Search apps' })}
          placeholder={L(lang, { fa: `جستجو در ${count} اپ (فارسی یا انگلیسی)…`, en: `Search ${count} apps…` })}
          value={q}
          onInput={(e) => {
            setQ((e.target as HTMLInputElement).value);
            setLimit(PAGE);
          }}
        />
        {q && (
          <button type="button" class="vn-picker-clear" aria-label={L(lang, { fa: 'پاک کردن', en: 'Clear' })} onClick={() => setQ('')}>
            <CloseIcon size={14} />
          </button>
        )}
      </div>

      {!query && popular.length > 0 && (
        <section class="vn-picker-section" aria-labelledby="vn-pop">
          <h3 id="vn-pop" class="vn-picker-title">{L(lang, { fa: 'پرطرفدارها', en: 'Popular' })}</h3>
          <div class="vn-app-grid is-popular">
            {popular.slice(0, 12).map((s) => (
              <AppTile key={s.code} s={s} active={s.code === current} lang={lang} onPick={onPick} />
            ))}
          </div>
        </section>
      )}

      <section class="vn-picker-section" aria-labelledby="vn-all">
        <h3 id="vn-all" class="vn-picker-title" aria-live="polite">
          {query
            ? L(lang, { fa: `${results.length.toLocaleString('en-US')} نتیجه`, en: `${results.length.toLocaleString('en-US')} results` })
            : L(lang, { fa: 'همه اپ‌ها (الفبایی)', en: 'All apps A–Z' })}
        </h3>
        {results.length === 0 ? (
          <div class="empty-state compact cx-empty">
            <EmptyArt kind="search" compact />
            <p>{L(lang, { fa: 'اپی با این نام پیدا نشد. نام انگلیسی را امتحان کن.', en: 'No app found. Try another spelling.' })}</p>
          </div>
        ) : (
          <>
            <div class="vn-app-grid">
              {results.slice(0, limit).map((s) => (
                <AppTile key={s.code} s={s} active={s.code === current} lang={lang} onPick={onPick} />
              ))}
            </div>
            {results.length > limit && (
              <button type="button" class="btn btn-soft vn-more" onClick={() => setLimit(limit + PAGE * 2)}>
                {L(lang, {
                  fa: `نمایش بیشتر (${(results.length - limit).toLocaleString('en-US')} اپ دیگر)`,
                  en: `Show more (${(results.length - limit).toLocaleString('en-US')} left)`,
                })}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export interface RentOptionView {
  hours: number;
  retailCents: number;
  stock: number;
}

/** Rental period as radio cards: duration, total price, per-day price, "best value" badge. */
export function RentPeriodPicker({ options, value, onChange, money }: { options: RentOptionView[]; value: number | null; onChange: (h: number) => void; money: Money }) {
  const { lang } = money;
  const perDay = (o: RentOptionView) => o.retailCents / Math.max(1, o.hours / 24);
  const best = options.length > 1 ? options.reduce((a, b) => (perDay(b) < perDay(a) ? b : a), options[0]).hours : null;
  const fmt = (c: number) => formatMoneyCents(Math.round(c), money.currency, money.afnPerUsd, lang);
  return (
    <fieldset class="vn-field">
      <legend class="vn-field-title">{L(lang, { fa: 'مدت اجاره', en: 'Rental period' })}</legend>
      <div class="vn-period-grid">
        {options.map((o) => {
          const on = value === o.hours;
          return (
            <label key={o.hours} class={`vn-period ${on ? 'is-active' : ''}`}>
              <input class="sr-only" type="radio" name="vn-period" value={o.hours} checked={on} onChange={() => onChange(o.hours)} />
              {best === o.hours && <span class="vn-badge">{L(lang, { fa: 'به‌صرفه‌ترین', en: 'Best value' })}</span>}
              <span class="vn-period-len">{durationLabel(o.hours, lang)}</span>
              <span class="vn-period-price num">{fmt(o.retailCents)}</span>
              <span class="vn-period-day num">
                {o.hours > 24
                  ? L(lang, { fa: `روزی ${fmt(perDay(o))}`, en: `${fmt(perDay(o))}/day` })
                  : L(lang, { fa: 'مناسب کار کوتاه', en: 'Best for quick use' })}
              </span>
              <span class="vn-tick" aria-hidden="true">
                <CheckIcon size={11} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

const OPERATOR_NAMES: Record<string, string> = {
  tmobile: 'T-Mobile', att: 'AT&T', o2: 'O2', ee: 'EE', mts: 'MTS', mtn: 'MTN', kpn: 'KPN', tim: 'TIM', sfr: 'SFR',
  lycamobile: 'Lycamobile', vodafone: 'Vodafone', telkomsel: 'Telkomsel', indosat: 'Indosat', xl: 'XL', byu: 'by.U',
  red_bull_mobile: 'Red Bull Mobile', a2_mobile: 'A2 Mobile', e_telko: 'E-Telko', nju: 'nju', plush: 'Plush',
};
export function operatorLabel(code: string) {
  const k = code.toLowerCase();
  if (OPERATOR_NAMES[k]) return OPERATOR_NAMES[k];
  return k
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => (w.length <= 3 && /\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

const OP_VISIBLE = 8;

/** Optional operator choice as radio chips; "Any operator" first and recommended. */
export function OperatorPicker({ operators, value, onChange, lang }: { operators: string[]; value: string; onChange: (v: string) => void; lang: LangCode }) {
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...operators].sort((a, b) => operatorLabel(a).localeCompare(operatorLabel(b))), [operators]);
  // Keep the chosen operator visible even when the list is collapsed.
  const shown = all ? sorted : sorted.filter((o, i) => i < OP_VISIBLE || o === value);
  const chip = (code: string, label: string, hint?: string) => {
    const on = value === code;
    return (
      <label key={code || 'any'} class={`vn-chip ${on ? 'is-active' : ''} ${code ? '' : 'is-any'}`}>
        <input class="sr-only" type="radio" name="vn-operator" value={code} checked={on} onChange={() => onChange(code)} />
        {on && <CheckIcon size={12} />}
        <span>{label}</span>
        {hint && <span class="vn-chip-hint">{hint}</span>}
      </label>
    );
  };
  return (
    <fieldset class="vn-field">
      <legend class="vn-field-title">
        {L(lang, { fa: 'اپراتور', en: 'Operator' })}
        <span class="vn-field-sub">{L(lang, { fa: 'اختیاری', en: 'Optional' })}</span>
      </legend>
      <div class="vn-chips">
        {chip('', L(lang, { fa: 'هر اپراتوری', en: 'Any operator' }), L(lang, { fa: 'پیشنهادی', en: 'Recommended' }))}
        {shown.map((o) => chip(o, operatorLabel(o)))}
        {sorted.length > OP_VISIBLE && (
          <button type="button" class="vn-chip is-more" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? L(lang, { fa: 'کمتر', en: 'Less' }) : L(lang, { fa: `+${sorted.length - OP_VISIBLE} دیگر`, en: `+${sorted.length - OP_VISIBLE} more` })}
          </button>
        )}
      </div>
      {value && (
        <p class="vn-field-note">
          {L(lang, {
            fa: 'با انتخاب اپراتور خاص، موجودی ممکن است کمتر باشد.',
            en: 'Picking a specific operator may mean fewer numbers are available.',
          })}
        </p>
      )}
    </fieldset>
  );
}
