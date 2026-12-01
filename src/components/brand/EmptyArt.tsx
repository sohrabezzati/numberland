import { useId } from 'preact/hooks';

export type EmptyArtKind =
  | 'orders'
  | 'wallet'
  | 'points'
  | 'inbox'
  | 'search'
  | 'error'
  | 'soon'
  | 'accounts'
  | 'numbers';

/** Accent per scene — all existing tokens, so both themes follow automatically. */
const ACCENT: Record<EmptyArtKind, string> = {
  orders: 'var(--sky-500)',
  wallet: 'var(--emerald)',
  points: 'var(--violet)',
  inbox: 'var(--sky-500)',
  search: 'var(--sky-500)',
  error: 'var(--danger)',
  soon: 'var(--violet)',
  accounts: 'var(--emerald)',
  numbers: 'var(--sky-500)',
};

/**
 * Empty / error state illustrations on a 120×90 stage. Every scene shares one frame
 * (soft plate, woven micro-grid fading out from the centre, ground shadow) and the same
 * material language: surface cards with a hairline edge and a 2px base lip, one accent.
 * Colours are CSS variables only (see .empty-art in brand.css).
 */
export function EmptyArt({ kind, compact = false }: { kind: EmptyArtKind; compact?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = (k: string) => `ea-${uid}-${k}`;
  const w = compact ? 96 : 128;
  return (
    <svg
      class={`empty-art${compact ? ' is-compact' : ''}`}
      width={w}
      height={(w * 90) / 120}
      viewBox="0 0 120 90"
      fill="none"
      aria-hidden="true"
      style={{ '--art-acc': ACCENT[kind] } as Record<string, string>}
    >
      <defs>
        <pattern id={id('grid')} width="8" height="8" patternUnits="userSpaceOnUse" x="4" y="1">
          <path d="M8 0H0V8" class="ea-gridline" />
        </pattern>
        <radialGradient id={id('fade')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#fff" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <mask id={id('mask')} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="90">
          <ellipse cx="60" cy="44" rx="58" ry="44" fill={`url(#${id('fade')})`} />
        </mask>
      </defs>
      <rect x="10" y="4" width="100" height="80" rx="26" class="ea-plate" />
      <rect x="10" y="4" width="100" height="80" rx="26" fill={`url(#${id('grid')})`} mask={`url(#${id('mask')})`} />
      <ellipse cx="60" cy="81" rx="30" ry="3.5" class="ea-ground" />
      <Scene kind={kind} id={id} />
    </svg>
  );
}

/** Surface card: hairline edge + 2px darker base lip (the site's physical-card language). */
function Card({ x, y, w, h, r = 6 }: { x: number; y: number; w: number; h: number; r?: number }) {
  return (
    <>
      <rect x={x} y={y + 2} width={w} height={h} rx={r} class="ea-lip" />
      <rect x={x} y={y} width={w} height={h} rx={r} class="ea-card" />
    </>
  );
}

function Scene({ kind, id }: { kind: EmptyArtKind; id: (k: string) => string }) {
  switch (kind) {
    case 'orders':
      return (
        <>
          <path d="M18 66c14 0 16-22 34-22h20c14 0 18-20 32-20" class="ea-track" />
          <circle cx="18" cy="66" r="3.5" class="ea-node" />
          <Card x={38} y={36} w={44} h={34} r={5} />
          <rect x={35} y={28} width={50} height={11} rx={4} class="ea-card" />
          <rect x={56} y={28} width={8} height={42} class="ea-acc-soft" />
          <rect x={56} y={28} width={8} height={11} class="ea-acc" />
          <path d="M44 60h8M44 64h5" class="ea-ink-line" />
          <circle cx="104" cy="24" r="7" class="ea-acc" />
          <circle cx="104" cy="24" r="2.6" class="ea-cut" />
        </>
      );

    case 'wallet':
      return (
        <>
          <Card x={30} y={14} w={58} h={36} r={7} />
          <path d="M38 24h22M38 31h14" class="ea-ink-line" />
          <path d="M72 24h8" class="ea-acc-line" />
          <Card x={22} y={34} w={68} h={40} r={9} />
          <rect x={22} y={34} width={68} height={10} rx={9} class="ea-acc-soft" />
          <rect x={70} y={48} width={26} height={14} rx={5} class="ea-acc" />
          <circle cx="78" cy="55" r="2.4" class="ea-cut" />
          <circle cx="98" cy="22" r="10" class="ea-acc" />
          <path d="M98 17.5v9M93.5 22h9" class="ea-cut-line" />
        </>
      );

    case 'points':
      return (
        <>
          <Card x={36} y={42} w={48} h={30} r={5} />
          <Card x={32} y={31} w={56} h={13} r={4} />
          <rect x={56} y={31} width={8} height={41} class="ea-acc" />
          <path d="M60 31c-3-9-14-11-14-4 0 4 8 4 14 4zm0 0c3-9 14-11 14-4 0 4-8 4-14 4z" class="ea-acc-stroke" />
          <path d="m24 20 1.6 4.4L30 26l-4.4 1.6L24 32l-1.6-4.4L18 26l4.4-1.6z" class="ea-acc" />
          <path d="m97 14 1.2 3.3 3.3 1.2-3.3 1.2L97 23l-1.2-3.3-3.3-1.2 3.3-1.2z" class="ea-acc" opacity="0.7" />
          <path d="m99 52 1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" class="ea-acc" opacity="0.5" />
        </>
      );

    case 'inbox':
      return (
        <>
          <path d="M26 36a14 14 0 0 0 0 20M18 31a22 22 0 0 0 0 30" class="ea-wave" />
          <path d="M94 36a14 14 0 0 1 0 20M102 31a22 22 0 0 1 0 30" class="ea-wave" />
          <path d="M60 18c-11 0-18 8-18 19v11l-5 8h46l-5-8V37c0-11-7-19-18-19z" class="ea-lip" transform="translate(0 2)" />
          <path d="M60 18c-11 0-18 8-18 19v11l-5 8h46l-5-8V37c0-11-7-19-18-19z" class="ea-card" />
          <path d="M53 60a7 7 0 0 0 14 0" class="ea-card" />
          <rect x="57" y="13" width="6" height="6" rx="2" class="ea-card" />
          <circle cx="78" cy="26" r="10" class="ea-acc" />
          <path d="m73.5 26 3 3 6-6" class="ea-cut-line" />
        </>
      );

    case 'search':
      return (
        <>
          <Card x={20} y={20} w={64} h={17} r={6} />
          <circle cx="29" cy="28.5" r="4" class="ea-acc-soft" />
          <path d="M38 26.5h22M38 31h14" class="ea-ink-line" />
          <Card x={28} y={44} w={64} h={17} r={6} />
          <circle cx="37" cy="52.5" r="4" class="ea-ink-soft" />
          <path d="M46 50.5h22M46 55h12" class="ea-ink-line" />
          <path d="m89 64 10 10" class="ea-handle" />
          <circle cx="80" cy="55" r="13" class="ea-glass" />
          <circle cx="80" cy="55" r="13" class="ea-acc-ring" />
          <path d="M73 50a8 8 0 0 1 6-4" class="ea-glint" />
        </>
      );

    case 'error':
      // Two strands of the weave that fail to meet — the broken interlock.
      return (
        <>
          <defs>
            <mask id={id('cut')} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="90">
              <rect width="120" height="90" fill="#fff" />
              <path d="m60 33 12 12-12 12-12-12z" fill="#000" stroke="#000" stroke-width="6" stroke-linejoin="round" />
            </mask>
          </defs>
          <g mask={`url(#${id('cut')})`}>
            <path d="M14 58h22l9-9h10" class="ea-strand" />
            <path d="M106 32H84l-9 9H65" class="ea-strand" />
          </g>
          <path d="m60 33 12 12-12 12-12-12z" class="ea-acc" />
          <path d="M60 39.5v6.5" class="ea-cut-line" />
          <circle cx="60" cy="50.5" r="1.6" class="ea-cut" />
          <path d="m40 34 3-4M80 60l-3 4M37 41l-4 1M83 53l4-1" class="ea-acc-line" />
        </>
      );

    case 'soon':
      return (
        <>
          <Card x={34} y={20} w={52} h={40} r={7} />
          <Card x={28} y={28} w={52} h={40} r={7} />
          <Card x={22} y={36} w={52} h={40} r={7} />
          <rect x={30} y={44} width={14} height={14} rx={4} class="ea-acc-soft" />
          <path d="M50 48h16M50 54h10M30 66h30" class="ea-ink-line" />
          <circle cx="88" cy="28" r="13" class="ea-acc" />
          <path d="M88 21.5V28l4.5 3" class="ea-cut-line" />
        </>
      );

    case 'accounts':
      return (
        <>
          <defs>
            <mask id={id('key')} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="90">
              <rect width="120" height="90" fill="#fff" />
              <circle cx="84" cy="62" r="13" fill="#000" />
              <path d="M94 62h18" stroke="#000" stroke-width="11" stroke-linecap="round" />
            </mask>
          </defs>
          <g mask={`url(#${id('key')})`}>
            <Card x={30} y={14} w={62} h={38} r={7} />
            <Card x={20} y={24} w={66} h={44} r={8} />
            <circle cx="36" cy="42" r="7" class="ea-acc-soft" />
            <path d="M28 57c2-4 5-6 8-6s6 2 8 6" class="ea-acc-line" />
            <path d="M52 38h24M52 45h16M52 56h10" class="ea-ink-line" />
          </g>
          <circle cx="84" cy="62" r="9" class="ea-acc" />
          <circle cx="84" cy="62" r="3" class="ea-cut" />
          <path d="M93 62h15M103 62v5M108 62v4" class="ea-acc-key" />
        </>
      );

    case 'numbers':
    default:
      return (
        <>
          <Card x={34} y={12} w={34} h={64} r={8} />
          <path d="M46 18h10" class="ea-ink-line" />
          <rect x={40} y={26} width={22} height={6} rx={3} class="ea-ink-soft" />
          <rect x={40} y={36} width={16} height={6} rx={3} class="ea-ink-soft" />
          <path d="M72 30h24a8 8 0 0 1 8 8v6a8 8 0 0 1-8 8H82l-6 5v-5h-4a8 8 0 0 1-8-8v-6a8 8 0 0 1 8-8z" class="ea-dashed" />
          <circle cx="78" cy="41" r="2" class="ea-acc" />
          <circle cx="85" cy="41" r="2" class="ea-acc" opacity="0.6" />
          <circle cx="92" cy="41" r="2" class="ea-acc" opacity="0.3" />
          <path d="M28 34a9 9 0 0 1 0-13M23 38a16 16 0 0 1 0-21" class="ea-wave" />
        </>
      );
  }
}
