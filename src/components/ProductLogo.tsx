import { useState } from 'preact/hooks';
import { GoogleIcon, PlatformIcon } from './Icons';

/**
 * One logo rule for every product on the platform:
 *   1. the product's own image (vendor logo) when it has one and it loads;
 *   2. otherwise the brand tile of a recognised platform (Telegram, Instagram, WhatsApp, …);
 *   3. otherwise the first letter of the name on a tile tinted by a stable per-name hue.
 * Styles: src/styles/theme-controls.css (`.p-logo`).
 */
export type BrandId = 'telegram' | 'instagram' | 'youtube' | 'tiktok' | 'twitter' | 'facebook' | 'whatsapp' | 'google';

const BRAND_RULES: Array<[BrandId, RegExp]> = [
  ['telegram', /telegram|تلگرام|\btg\b/i],
  ['whatsapp', /whats\s?app|واتس/i],
  ['instagram', /instagram|insta\b|اینستا|threads/i],
  ['youtube', /youtube|یوتیوب|یوتوب/i],
  ['tiktok', /tik\s?tok|douyin|تیک\s?تاک|تیکتاک/i],
  ['twitter', /twitter|\bx\s*\(|^x$|توییتر|تویتر|ایکس/i],
  ['facebook', /facebook|فیسبوک|فیس‌بوک|\bfb\b/i],
  ['google', /google|gmail|گوگل|جیمیل/i],
];

/** Best-effort brand from any product text (title, group, platform slug). */
export function guessBrand(...texts: Array<string | null | undefined>): BrandId | null {
  const t = texts.filter(Boolean).join(' ');
  if (!t) return null;
  for (const [id, re] of BRAND_RULES) if (re.test(t)) return id;
  return null;
}

function hueOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

/** First visible letter/digit of a name (skips emoji, punctuation and brackets). */
export function initialOf(name: string) {
  const m = name.match(/[\p{L}\p{N}]/u);
  return (m ? m[0] : '?').toUpperCase();
}

function WhatsAppGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" />
      <path d="M9.2 8.6c.2 2.6 2.4 4.9 5.2 5.4l1.1-1.2-1.7-.9-.8.7c-.9-.4-1.8-1.3-2.2-2.2l.7-.8-.9-1.7z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ProductLogo({
  name,
  src,
  brand,
  emoji,
  size = 40,
  class: cls = '',
}: {
  name: string;
  src?: string | null;
  /** Explicit brand; otherwise guessed from `name`. Pass `null` to disable guessing. */
  brand?: BrandId | null;
  emoji?: string | null;
  size?: number;
  class?: string;
}) {
  const [broken, setBroken] = useState(false);
  const style = { '--p-size': `${size}px`, '--p-hue': String(hueOf(name || '?')) };
  if (src && !broken) {
    return (
      <span class={`p-logo is-image ${cls}`} style={style} aria-hidden="true">
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />
      </span>
    );
  }
  const b = brand === undefined ? guessBrand(name) : brand;
  if (b) {
    const g = Math.round(size * 0.5);
    return (
      <span class={`p-logo is-brand brand-${b} ${cls}`} style={style} aria-hidden="true">
        {b === 'google' ? <GoogleIcon size={g} /> : b === 'whatsapp' ? <WhatsAppGlyph size={g} /> : <PlatformIcon id={b} size={g} />}
      </span>
    );
  }
  return (
    <span class={`p-logo is-letter ${cls}`} style={style} aria-hidden="true">
      {emoji || initialOf(name || '?')}
    </span>
  );
}
