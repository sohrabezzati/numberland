import type { LangCode } from './types';

/** Open Graph locale per UI language (Dari/Persian content uses fa_IR, the locale crawlers recognise). */
const OG_LOCALE: Record<LangCode, string> = { fa: 'fa_IR', en: 'en_US', ar: 'ar_AR', ru: 'ru_RU', tr: 'tr_TR' };

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/**
 * Keep the document head in the visitor's language: <title>, description, Open Graph / Twitter
 * text and og:locale (with the other languages as alternates). Search engines render the SPA,
 * so this is what they index for each language.
 */
export function setPageMeta(lang: LangCode, { title, description, index = true }: { title: string; description?: string; index?: boolean }) {
  document.title = title;
  upsertMeta('name', 'robots', index ? 'index, follow' : 'noindex, follow');
  upsertMeta('property', 'og:title', title);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('property', 'og:locale', OG_LOCALE[lang]);
  if (description) {
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:description', description);
  }
}
