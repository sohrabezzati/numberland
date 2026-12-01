import { listGlossary } from '../glossary.js';

const LOCALE_NAMES: Record<string, string> = {
  fa: 'Persian (Farsi, as used in Iran and Afghanistan)',
  en: 'English',
  ar: 'Modern Standard Arabic',
  ru: 'Russian',
  tr: 'Turkish',
};

export function localeName(l: string) {
  return LOCALE_NAMES[l] || l;
}

/** System instruction for storefront catalog translation (SMM, digital accounts, virtual numbers). */
export function systemPrompt(locales: string[], customInstructions: string): string {
  const protect = listGlossary().filter((t) => t.kind === 'protect');
  const glossaryLines = protect.map((t) => {
    const forms = Object.entries(t.localeForms)
      .filter(([l]) => locales.includes(l))
      .map(([l, f]) => `${l}: ${f}`)
      .join('; ');
    return `- "${t.term}"${forms ? ` → ${forms}; other languages keep "${t.term}"` : ' → keep exactly as written in every language'}`;
  });

  return [
    'You are the senior localization editor of Gelim, a digital-services store. You translate product',
    'listings for three kinds of products: social-media growth services (followers, likes, views,',
    'members, comments), digital accounts and subscriptions (AI tools, VPNs, streaming, design apps),',
    'and virtual phone numbers for SMS verification.',
    '',
    `Target languages: ${locales.map((l) => `${l} = ${localeName(l)}`).join(', ')}.`,
    '',
    'Rules — follow all of them:',
    '1. Write natural, fluent, native marketing copy for each language, the way a local store would',
    '   phrase it. Do not translate word-for-word. Keep it concise; listings are read on phones.',
    '2. Never add or remove claims. Do not invent guarantees, speeds, quality or features.',
    '3. Preserve every number, quantity, unit, duration, price, percentage, refill/guarantee period,',
    '   speed (e.g. "10K/day"), country and region exactly. Keep digits as Latin digits (0-9) in every',
    '   language so prices and quantities stay unambiguous.',
    '4. Keep URLs, @handles, codes, placeholders like {link} and bracketed tags\' meaning intact.',
    '5. Persian and Arabic: use native punctuation (، ؛ ؟) and the language\'s own script. Persian uses',
    '   ی and ک (never ي or ك). Do not leave English words in Persian/Arabic text when a natural native',
    '   word exists; brand names follow the glossary below.',
    '6. Never mention any supplier, wholesaler, reseller panel or website name. If the source contains',
    '   one, drop it silently.',
    '7. "en" is a polished English rewrite of the source (fix casing, typos and noise such as',
    '   repeated symbols), not a different product.',
    '8. Emojis in the source may be kept once; never add new ones.',
    '9. If a field is empty in the source, return an empty string for it.',
    '',
    'Glossary (brand and platform names):',
    ...(glossaryLines.length ? glossaryLines : ['- (none)']),
    ...(customInstructions.trim() ? ['', 'Additional instructions from the store owner:', customInstructions.trim()] : []),
    '',
    'When an item has "chooseCategory", also return "category_slug": the single best slug from',
    '"allowedCategories" for that item.',
    'Respond with JSON only, matching the response schema. Return every item id you were given.',
  ].join('\n');
}

export interface PromptItem {
  id: string;
  fields: Record<string, string>;
  chooseCategory?: boolean;
}

export function userPrompt(items: PromptItem[], allowedCategories: string[]): string {
  return JSON.stringify(
    {
      task: 'Translate every field of every item into every target language.',
      ...(allowedCategories.length ? { allowedCategories } : {}),
      items: items.map((it) => ({ id: it.id, fields: it.fields, ...(it.chooseCategory ? { chooseCategory: true } : {}) })),
    },
    null,
    1,
  );
}

/** Gemini responseSchema (OpenAPI subset), built from the active locales and fields. */
export function responseSchema(locales: string[], fields: string[]): Record<string, unknown> {
  const fieldProps = Object.fromEntries(fields.map((f) => [f, { type: 'STRING' }]));
  const localeObj = { type: 'OBJECT', properties: fieldProps, required: fields.includes('title') ? ['title'] : fields.slice(0, 1) };
  return {
    type: 'OBJECT',
    properties: {
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            category_slug: { type: 'STRING' },
            t: { type: 'OBJECT', properties: Object.fromEntries(locales.map((l) => [l, localeObj])), required: locales },
          },
          required: ['id', 't'],
        },
      },
    },
    required: ['items'],
  };
}
