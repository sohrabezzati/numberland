import { useStore } from '../../state/store';
import { L, LANGUAGES } from '../../i18n';
import type { LangCode } from '../../types';
import { GlobeIcon } from '../../components/Icons';
import { Select } from '../../components/Select';

/** Compact five-language picker for the public pages. */
export function LangSwitcher({ tone = 'default' }: { tone?: 'default' | 'onDark' }) {
  const { lang, setLang } = useStore();
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
  return (
    <Select
      variant="pill"
      class={`landing-lang ${tone === 'onDark' ? 'landing-lang--dark' : ''}`}
      ariaLabel={L(lang, { fa: 'زبان', en: 'Language', ar: 'اللغة', ru: 'Язык', tr: 'Dil' })}
      value={lang}
      onChange={(v) => setLang(v as LangCode)}
      options={LANGUAGES.map((l) => ({ value: l.code, label: l.native, lang: l.code, dir: l.rtl ? 'rtl' : 'ltr' }))}
      menuWidth={168}
      trigger={
        <>
          <GlobeIcon size={15} />
          <span class="landing-lang-badge">{current.badge}</span>
        </>
      }
    />
  );
}
