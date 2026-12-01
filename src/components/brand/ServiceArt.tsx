import { useId } from 'preact/hooks';

export type ServiceArtId =
  | 'social'
  | 'numbers'
  | 'premium'
  | 'digital_accounts'
  | 'sim_credit'
  | 'wallet'
  | 'account'
  | 'secure'
  | 'delivery';

/**
 * Layered duotone service glyphs on a 40-unit grid, drawn in currentColor so the
 * surrounding accent class (accent-violet / -sky / -amber / -emerald / -rose) tints them
 * in both themes. Where one element crosses another, a mask cuts a 1.5u gap —
 * the same over/under weave as the Gelim mark.
 */
export function ServiceArt({ id, size = 36 }: { id: ServiceArtId; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const m = (k: string) => `sa-${uid}-${k}`;
  const svg = (children: preact.ComponentChildren) => (
    <svg class="service-art" width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      {children}
    </svg>
  );

  switch (id) {
    case 'social':
      // Growth: three rising bars, a trend strand woven over them, a follower node at the turn.
      return svg(
        <>
          <defs>
            <mask id={m('trend')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M6 24 15.5 16l5.5 4.5L33.5 8" stroke="#000" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
              <circle cx="15.5" cy="16" r="5" fill="#000" />
            </mask>
          </defs>
          <path d="M5 33.5h30" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.6" stroke-linecap="round" />
          <g mask={`url(#${m('trend')})`}>
            <rect x="7" y="23" width="6.5" height="9" rx="2" fill="currentColor" fill-opacity="0.3" />
            <rect x="16.75" y="17" width="6.5" height="15" rx="2" fill="currentColor" fill-opacity="0.55" />
            <rect x="26.5" y="11" width="6.5" height="21" rx="2" fill="currentColor" fill-opacity="0.85" />
          </g>
          <path d="M6 24 15.5 16l5.5 4.5L33.5 8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M27.5 7.2h6.8V14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="15.5" cy="16" r="3" fill="currentColor" />
        </>,
      );

    case 'numbers':
      // A handset, and an SMS bubble arriving over it with the code dots punched out.
      return svg(
        <>
          <defs>
            <mask id={m('bubble')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <rect x="15.5" y="16.5" width="23" height="16" rx="5.5" fill="#000" />
            </mask>
            <mask id={m('dots')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="22.5" cy="24.5" r="1.7" fill="#000" />
              <circle cx="27" cy="24.5" r="1.7" fill="#000" />
              <circle cx="31.5" cy="24.5" r="1.7" fill="#000" />
            </mask>
          </defs>
          <g mask={`url(#${m('bubble')})`}>
            <rect x="6" y="3.5" width="19" height="33" rx="5" fill="currentColor" fill-opacity="0.18" />
            <rect x="6" y="3.5" width="19" height="33" rx="5" stroke="currentColor" stroke-width="2.4" />
            <path d="M13 7.5h5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M10.5 13.5h10M10.5 18h6" stroke="currentColor" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round" />
          </g>
          <g mask={`url(#${m('dots')})`}>
            <path d="M23 18h10a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4h-6.5l-3.8 3.2a.6.6 0 0 1-1-.5V31A4 4 0 0 1 17 27v-5a4 4 0 0 1 4-4z" fill="currentColor" />
          </g>
        </>,
      );

    case 'premium':
      // A chamfered octagon badge (flat-weave geometry) holding a star, with a spark.
      return svg(
        <>
          <defs>
            <mask id={m('star')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M30.5 2.5 32 7l4.5 1.5L32 10l-1.5 4.5L29 10l-4.5-1.5L29 7z" fill="#000" stroke="#000" stroke-width="3" stroke-linejoin="round" />
            </mask>
          </defs>
          <g mask={`url(#${m('star')})`}>
            <path d="M13.5 5h13L35 13.5v13L26.5 35h-13L5 26.5v-13z" fill="currentColor" fill-opacity="0.2" />
            <path d="M13.5 5h13L35 13.5v13L26.5 35h-13L5 26.5v-13z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
            <path d="M14.8 9.5h10.4l5.3 5.3v10.4l-5.3 5.3H14.8l-5.3-5.3V14.8z" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.2" stroke-linejoin="round" />
          </g>
          <path d="m20 12.6 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
          <path d="M30.5 2.5 32 7l4.5 1.5L32 10l-1.5 4.5L29 10l-4.5-1.5L29 7z" fill="currentColor" />
        </>,
      );

    case 'digital_accounts':
      // A credential card stacked on a second one, with a key woven over the corner.
      return svg(
        <>
          <defs>
            <mask id={m('key')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="25" cy="28" r="7.5" fill="#000" />
              <path d="M30 28h8.5" stroke="#000" stroke-width="7" stroke-linecap="round" />
            </mask>
            <mask id={m('hole')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="25" cy="28" r="2" fill="#000" />
            </mask>
          </defs>
          <g mask={`url(#${m('key')})`}>
            <rect x="9" y="5" width="27" height="18" rx="4" fill="currentColor" fill-opacity="0.28" />
            <rect x="3.5" y="10" width="27" height="19" rx="4" fill="currentColor" fill-opacity="0.16" />
            <rect x="3.5" y="10" width="27" height="19" rx="4" stroke="currentColor" stroke-width="2.4" />
            <circle cx="11" cy="18" r="3" fill="currentColor" />
            <path d="M8 24.5c.8-1.8 2-2.6 3-2.6s2.2.8 3 2.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
            <path d="M18 16.5h7.5M18 21h4.5" stroke="currentColor" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round" />
          </g>
          <g mask={`url(#${m('hole')})`}>
            <circle cx="25" cy="28" r="5" fill="currentColor" />
          </g>
          <path d="M29.5 28h7.5M34.5 28v3.2M37 28v2.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
        </>,
      );

    case 'sim_credit':
      // A SIM with its chamfered corner, a contact chip grid and a top-up badge woven over it.
      return svg(
        <>
          <defs>
            <mask id={m('badge')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="30.5" cy="30.5" r="8.5" fill="#000" />
            </mask>
            <mask id={m('chip')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M14 22.5h12M20 16.5v12" stroke="#000" stroke-width="1.4" />
            </mask>
            <mask id={m('plus')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M30.5 26.5v8M26.5 30.5h8" stroke="#000" stroke-width="2.4" stroke-linecap="round" />
            </mask>
          </defs>
          <g mask={`url(#${m('badge')})`}>
            <path d="M10 3.5h13.5L31 11v22.5a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3v-27a3 3 0 0 1 3-3z" fill="currentColor" fill-opacity="0.18" />
            <path d="M10 3.5h13.5L31 11v22.5a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3v-27a3 3 0 0 1 3-3z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
            <g mask={`url(#${m('chip')})`}>
              <rect x="13" y="15.5" width="14" height="14" rx="3" fill="currentColor" />
            </g>
          </g>
          <g mask={`url(#${m('plus')})`}>
            <circle cx="30.5" cy="30.5" r="6.5" fill="currentColor" />
          </g>
        </>,
      );

    case 'wallet':
      return svg(
        <>
          <defs>
            <mask id={m('clasp')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <rect x="24" y="18.5" width="15" height="10" rx="3.5" fill="#000" />
            </mask>
          </defs>
          <path d="M9 11.5 26.5 5a2 2 0 0 1 2.7 1.9V11" stroke="currentColor" stroke-opacity="0.45" stroke-width="2.2" stroke-linejoin="round" />
          <g mask={`url(#${m('clasp')})`}>
            <rect x="4" y="11" width="31" height="24" rx="5" fill="currentColor" fill-opacity="0.18" />
            <rect x="4" y="11" width="31" height="24" rx="5" stroke="currentColor" stroke-width="2.4" />
          </g>
          <rect x="25.5" y="20" width="12" height="7" rx="2.5" fill="currentColor" />
          <path d="M9 17h9" stroke="currentColor" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round" />
        </>,
      );

    case 'account':
      return svg(
        <>
          <defs>
            <mask id={m('plus')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="30" cy="29" r="8.5" fill="#000" />
            </mask>
          </defs>
          <g mask={`url(#${m('plus')})`}>
            <circle cx="17" cy="13" r="7" fill="currentColor" fill-opacity="0.2" />
            <circle cx="17" cy="13" r="7" stroke="currentColor" stroke-width="2.4" />
            <path d="M4.5 35c1.4-6.6 6.4-10 12.5-10s11.1 3.4 12.5 10" fill="currentColor" fill-opacity="0.2" />
            <path d="M4.5 35c1.4-6.6 6.4-10 12.5-10s11.1 3.4 12.5 10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          </g>
          <defs>
            <mask id={m('cross')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M30 25.8v6.4M26.8 29h6.4" stroke="#000" stroke-width="2.2" stroke-linecap="round" />
            </mask>
          </defs>
          <circle cx="30" cy="29" r="6.5" fill="currentColor" mask={`url(#${m('cross')})`} />
        </>,
      );

    case 'secure':
      // Sign-in: a chamfered shield with a keyhole, an inner guard line, and a check woven over the edge.
      return svg(
        <>
          <defs>
            <mask id={m('ok')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="30.5" cy="30.5" r="8.5" fill="#000" />
            </mask>
            <mask id={m('hole')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <circle cx="18" cy="17" r="2.6" fill="#000" />
              <path d="M18 18.5v5.5" stroke="#000" stroke-width="2.6" stroke-linecap="round" />
            </mask>
            <mask id={m('tick')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="m27.3 30.6 2.2 2.2 4.4-4.6" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </mask>
          </defs>
          <g mask={`url(#${m('ok')})`}>
            <path d="M18 3.5 31.5 8v11.5c0 8.3-5.7 14.6-13.5 17-7.8-2.4-13.5-8.7-13.5-17V8z" fill="currentColor" fill-opacity="0.18" />
            <path d="M18 3.5 31.5 8v11.5c0 8.3-5.7 14.6-13.5 17-7.8-2.4-13.5-8.7-13.5-17V8z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
            <path d="M18 8.6 26.8 11.5v8c0 5.4-3.6 9.6-8.8 11.4" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.3" stroke-linecap="round" />
            <g mask={`url(#${m('hole')})`}>
              <rect x="12.5" y="12" width="11" height="15" rx="3.5" fill="currentColor" />
            </g>
          </g>
          <circle cx="30.5" cy="30.5" r="6.5" fill="currentColor" mask={`url(#${m('tick')})`} />
        </>,
      );

    case 'delivery':
    default:
      // Instant delivery: a bolt woven through a parcel's tape line.
      return svg(
        <>
          <defs>
            <mask id={m('bolt')} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
              <rect width="40" height="40" fill="#fff" />
              <path d="M23 3 12 21h8l-3 16 12-20h-8z" fill="#000" stroke="#000" stroke-width="4" stroke-linejoin="round" />
            </mask>
          </defs>
          <g mask={`url(#${m('bolt')})`}>
            <path d="M6 12.5 20 6l14 6.5v15L20 34 6 27.5z" fill="currentColor" fill-opacity="0.18" />
            <path d="M6 12.5 20 6l14 6.5v15L20 34 6 27.5z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" />
            <path d="M6 12.5 20 19l14-6.5M20 19v15" stroke="currentColor" stroke-opacity="0.45" stroke-width="2" stroke-linejoin="round" />
          </g>
          <path d="M23 3 12 21h8l-3 16 12-20h-8z" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linejoin="round" />
        </>,
      );
  }
}

/**
 * Waiting-for-SMS state: the handset with signal rings radiating and a bubble whose
 * dots type in sequence. Animation lives in brand.css (.sms-wait) and stops under
 * prefers-reduced-motion.
 */
export function SmsWaitArt({ size = 40 }: { size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const mid = `sw-${uid}`;
  return (
    <svg class="sms-wait" width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <mask id={mid} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
          <rect width="40" height="40" fill="#fff" />
          <rect x="16" y="15.5" width="23.5" height="15" rx="5.5" fill="#000" />
        </mask>
      </defs>
      <circle class="sw-ring" cx="13" cy="20" r="10" stroke="currentColor" stroke-width="1.4" />
      <circle class="sw-ring is-late" cx="13" cy="20" r="10" stroke="currentColor" stroke-width="1.4" />
      <g mask={`url(#${mid})`}>
        <rect x="5.5" y="5" width="15" height="30" rx="4.5" fill="currentColor" fill-opacity="0.16" />
        <rect x="5.5" y="5" width="15" height="30" rx="4.5" stroke="currentColor" stroke-width="2.2" />
        <path d="M11 9h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </g>
      <rect x="18" y="17.5" width="19.5" height="11" rx="4.5" fill="currentColor" fill-opacity="0.2" />
      <rect x="18" y="17.5" width="19.5" height="11" rx="4.5" stroke="currentColor" stroke-width="1.8" />
      <circle class="sw-dot" cx="23" cy="23" r="1.6" fill="currentColor" />
      <circle class="sw-dot is-2" cx="27.75" cy="23" r="1.6" fill="currentColor" />
      <circle class="sw-dot is-3" cx="32.5" cy="23" r="1.6" fill="currentColor" />
    </svg>
  );
}
