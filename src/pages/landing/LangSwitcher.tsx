import { useStore } from '../../state/store';
import { L, LANGUAGES } from '../../i18n';
import type { LangCode } from '../../types';
import { GlobeIcon, ChevronDownIcon } from '../../components/Icons';

/** Compact five-language picker for the public pages (native <select> for accessibility). */
export function LangSwitcher({ tone = 'default' }: { tone?: 'default' | 'onDark' }) {
  const { lang, setLang } = useStore();
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  return (
    <label class={`landing-lang ${tone === 'onDark' ? 'landing-lang--dark' : ''}`}>
      <GlobeIcon size={15} />
      <span class="landing-lang-badge" aria-hidden="true">{current.badge}</span>
      <ChevronDownIcon size={13} />
      <select
        aria-label={L(lang, { fa: 'زبان', en: 'Language', ar: 'اللغة', ru: 'Язык', tr: 'Dil' })}
        value={lang}
        onChange={(e) => setLang((e.target as HTMLSelectElement).value as LangCode)}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code} dir={l.rtl ? 'rtl' : 'ltr'}>
            {l.native}
          </option>
        ))}
      </select>
    </label>
  );
}
