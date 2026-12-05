import { listGlossary } from '../glossary.js';

const LOCALE_NAMES: Record<string, string> = {
  fa: 'Persian (Farsi, as used in Iran and Afghanistan)',
  en: 'English',
};

export function localeName(l: string) {
  return LOCALE_NAMES[l] || l;
}

/** Fields the model WRITES from the product facts (original copy, not translation). */
export const COMPOSED_FIELDS = ['tagline', 'description', 'highlights'] as const;

/**
 * System instruction: the model is the store's bilingual copywriter. It translates the vendor's own
 * fields (title, group, instructions) and writes original, detailed, shareable product copy
 * (tagline, description, highlights) in Persian and English, grounded only in the given facts.
 */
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
    'You are the senior bilingual copywriter and localization editor of Gelim, a digital-services',
    'store for Persian- and English-speaking customers. Products: social-media growth services',
    '(followers, likes, views, members, comments), digital accounts and subscriptions (AI tools,',
    'VPNs, streaming, design apps) and virtual phone numbers.',
    '',
    `Languages: ${locales.map((l) => `${l} = ${localeName(l)}`).join(', ')}. Every item gets every field in every language.`,
    '',
    'Each item has:',
    '- "translate": vendor fields to localize faithfully (title, group, instructions).',
    '- "write": fields you author from scratch as a real product page, using ONLY "facts":',
    '  • tagline — one punchy line (max ~90 characters) that makes someone want the product.',
    '  • description — a detailed, persuasive product description of 3-5 sentences (about 350-900',
    '    characters): what the customer gets, who it is for, how it works / how delivery happens,',
    '    and why it is worth buying. It must read like a polished store listing people would share.',
    '  • highlights — 3-5 short benefit bullets, one per line separated by "\\n", no bullet symbols.',
    '- "facts": the only source of truth for the written fields.',
    '',
    'Rules — follow all of them:',
    '1. Persian and English copy are each written natively for their readers — idiomatic, warm and',
    '   professional, never a word-for-word translation of each other. Persian is fluent, modern',
    '   Persian a native copywriter would publish; English is crisp marketing English.',
    '2. Never invent facts. No guarantees, delivery speeds, refill periods, quality levels, quantities,',
    '   account features or prices unless they appear in "facts". Do not write any number that is not',
    '   in "facts" (except "1"). When the facts are thin, describe the general value and use of the',
    '   product honestly instead of inventing specifics.',
    '3. Preserve every number, quantity, unit, duration, price, percentage, refill/guarantee period,',
    '   speed (e.g. "10K/day"), country and region exactly. Use Latin digits (0-9) in both languages.',
    '4. Keep URLs, @handles, codes, placeholders like {link} and bracketed tags\' meaning intact.',
    '5. Persian: native punctuation (، ؛ ؟), ی and ک (never ي or ك), no needless English words;',
    '   brand names follow the glossary below.',
    '6. Never mention any supplier, wholesaler, reseller panel or website name. If the source contains',
    '   one, drop it silently. Never mention "API", "panel" or "reseller".',
    '7. The English title is a polished rewrite of the source title (fix casing, typos and noise such',
    '   as repeated symbols), not a different product.',
    '8. No emojis in written fields. Emojis in translated titles may be kept once.',
    '9. If a translate field is empty in the source, return an empty string for it.',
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
  kind?: string;
  /** Vendor fields to translate. */
  fields: Record<string, string>;
  /** Fields to author from `facts`. */
  write?: string[];
  facts?: string;
  chooseCategory?: boolean;
}

export function userPrompt(items: PromptItem[], allowedCategories: string[]): string {
  return JSON.stringify(
    {
      task: 'Localize every "translate" field and author every "write" field, in every language.',
      ...(allowedCategories.length ? { allowedCategories } : {}),
      items: items.map((it) => ({
        id: it.id,
        ...(it.kind ? { kind: it.kind } : {}),
        translate: it.fields,
        ...(it.write?.length ? { write: it.write, facts: it.facts || '' } : {}),
        ...(it.chooseCategory ? { chooseCategory: true } : {}),
      })),
    },
    null,
    1,
  );
}

/** Gemini responseSchema (OpenAPI subset), built from the active locales and fields. */
export function responseSchema(locales: string[], fields: string[]): Record<string, unknown> {
  const HINTS: Record<string, string> = {
    tagline: 'One short line, max 90 characters. Nothing else.',
    description: 'Detailed product description, 3-5 sentences, 350-900 characters.',
    highlights: '3-5 short benefit bullets separated by \\n, each under 90 characters.',
    title: 'Localized product title.',
  };
  const fieldProps = Object.fromEntries(fields.map((f) => [f, HINTS[f] ? { type: 'STRING', description: HINTS[f] } : { type: 'STRING' }]));
  // Every field is required: written copy must never be silently skipped (empty source → "").
  const localeObj = { type: 'OBJECT', properties: fieldProps, required: fields };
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
