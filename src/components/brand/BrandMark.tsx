import { useId } from 'preact/hooks';
import { MARK, MARK_MICRO, TILE, WORDMARK } from './geometry';

type MarkProps = {
  /** Rendered size in CSS px. Picks the optical master: ≤ 20 → micro, otherwise detailed. */
  size?: number;
  class?: string;
  /** `tile` = app-icon tile (default); `glyph` = bare mark in currentColor. */
  variant?: 'tile' | 'glyph';
  /** Animate the weave (loading screens). */
  animated?: boolean;
  title?: string;
};

/**
 * The Gelim woven-G mark, optically sized:
 *  - ≤ 20px: 16-grid micro master — one heavy pixel-snapped strand, no gap.
 *  - 21–55px: woven master + rim highlight and embossed strand edge.
 *  - ≥ 56px: adds the tile's micro-grid and ambient light.
 * Gradient/clip ids come from useId(), so any number can share a page.
 */
export function BrandMark({ size = 36, class: cls, variant = 'tile', animated = false, title }: MarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (k: string) => `gm-${uid}-${k}`;
  const micro = size <= 20;
  const rich = size >= 56;
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const };
  const classes = ['gelim-mark', animated && 'is-animated', cls].filter(Boolean).join(' ');

  if (variant === 'glyph') {
    return (
      <svg class={classes} width={size} height={size} viewBox={micro ? '0 0 16 16' : '0 0 32 32'} fill="currentColor" {...a11y}>
        {micro ? (
          <polygon points={MARK_MICRO.g} />
        ) : (
          <>
            <polygon class="gm-warp" points={MARK.warp} />
            <polygon class="gm-warp" points={MARK.warpTail} />
            <polygon class="gm-weft" points={MARK.weft} />
          </>
        )}
      </svg>
    );
  }

  if (micro) {
    return (
      <svg class={classes} width={size} height={size} viewBox="0 0 16 16" shape-rendering="crispEdges" {...a11y}>
        <defs>
          <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color={TILE.top} />
            <stop offset="1" stop-color={TILE.mid} />
          </linearGradient>
        </defs>
        <rect width="16" height="16" rx="3.5" fill={`url(#${id('bg')})`} shape-rendering="geometricPrecision" />
        <polygon points={MARK_MICRO.g} fill="#fff" />
      </svg>
    );
  }

  return (
    <svg class={classes} width={size} height={size} viewBox="0 0 32 32" {...a11y}>
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color={TILE.top} />
          <stop offset="0.62" stop-color={TILE.mid} />
          <stop offset="1" stop-color={TILE.deep} />
        </linearGradient>
        <radialGradient id={id('glow')} cx="0.18" cy="0.08" r="0.9">
          <stop offset="0" stop-color="#fff" stop-opacity="0.34" />
          <stop offset="0.55" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity="0.6" />
          <stop offset="0.45" stop-color="#fff" stop-opacity="0" />
          <stop offset="1" stop-color={TILE.deep} stop-opacity="0.5" />
        </linearGradient>
        {rich && (
          <>
            <pattern id={id('grid')} width="2" height="2" patternUnits="userSpaceOnUse">
              <path d="M2 0H0V2" fill="none" stroke="#fff" stroke-width="0.08" />
            </pattern>
            <radialGradient id={id('fade')} cx="0.2" cy="0.1" r="1">
              <stop offset="0" stop-color="#fff" stop-opacity="0.9" />
              <stop offset="0.8" stop-color="#fff" stop-opacity="0" />
            </radialGradient>
            <mask id={id('gridmask')}>
              <rect width="32" height="32" fill={`url(#${id('fade')})`} />
            </mask>
          </>
        )}
      </defs>
      <rect width="32" height="32" rx="7.5" fill={`url(#${id('bg')})`} />
      {rich && <rect width="32" height="32" rx="7.5" fill={`url(#${id('grid')})`} mask={`url(#${id('gridmask')})`} opacity="0.5" />}
      <rect width="32" height="32" rx="7.5" fill={`url(#${id('glow')})`} />
      {/* Embossed under-edge: the strands cast a hairline of deep sky below themselves. */}
      <g fill={TILE.deep} opacity="0.55" transform="translate(0 0.7)">
        <polygon points={MARK.warp} />
        <polygon points={MARK.warpTail} />
        <polygon points={MARK.weft} />
      </g>
      <g class="gm-strands">
        <polygon class="gm-warp" points={MARK.warp} fill="#e0f2fe" />
        <polygon class="gm-warp" points={MARK.warpTail} fill="#e0f2fe" />
        <polygon class="gm-weft" points={MARK.weft} fill="#fff" />
      </g>
      <rect x="0.4" y="0.4" width="31.2" height="31.2" rx="7.1" fill="none" stroke={`url(#${id('rim')})`} stroke-width="0.8" />
    </svg>
  );
}

/** Outlined, custom-kerned "Gelim" wordmark in currentColor. Height = cap height × 1.03. */
export function Wordmark({ height = 18, class: cls }: { height?: number; class?: string }) {
  const h = WORDMARK.bottom - WORDMARK.top;
  const w = Math.round((WORDMARK.width / h) * height);
  return (
    <svg class={['gelim-wordmark', cls].filter(Boolean).join(' ')} width={w} height={height} viewBox={`0 ${WORDMARK.top} ${WORDMARK.width} ${h}`} fill="currentColor" role="img" aria-label="Gelim">
      <path d={WORDMARK.d} />
    </svg>
  );
}

/**
 * Brand name for headers/footers: the outlined wordmark wherever the brand is written in Latin,
 * the live text (گلیم) for Persian and Arabic so the brand never switches script mid-page.
 */
export function BrandName({ lang, text, height = 18, class: cls }: { lang: string; text: string; height?: number; class?: string }) {
  if (lang === 'fa' || lang === 'ar') return <span class={cls}>{text}</span>;
  return (
    <span class={cls}>
      <Wordmark height={height} />
    </span>
  );
}
