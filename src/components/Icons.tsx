/**
 * Icon set: 24×24 grid, round caps/joins, currentColor. Stroke weight is optically balanced by size
 * (2px ≤ 18px, 1.85px above) so 15–22px icons read with the same weight.
 * Directional icons (chevrons, arrows, log-out) carry `icon-dir` and are mirrored in RTL by CSS.
 */
type IconProps = { size?: number; className?: string };

const svgBase = (size = 18, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: size > 18 ? 1.85 : 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  focusable: 'false' as const,
  class: className,
});

const dirClass = (className?: string) => (className ? `icon-dir ${className}` : 'icon-dir');

export const BoltIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)} fill="currentColor" stroke="none">
    <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z" />
  </svg>
);

export const HomeIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
  </svg>
);

export const GridIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const PackageIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M12 2 3 7v10l9 5 9-5V7l-9-5z" />
    <path d="m3 7 9 5 9-5" />
    <path d="M12 12v10" />
  </svg>
);

export const WalletIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="2" y="5" width="20" height="15" rx="2.5" />
    <path d="M16 12h4" />
    <path d="M6 5V4a2 2 0 0 1 2-2h9" />
  </svg>
);

export const UserIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

export const ShieldIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M12 2 4 5v6c0 5 3.4 9.5 8 11 4.6-1.5 8-6 8-11V5l-8-3z" />
  </svg>
);

export const SearchIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const BellIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M10.3 21a2 2 0 0 0 3.4 0" />
  </svg>
);

export const SunIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const MoonIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" />
  </svg>
);

export const GlobeIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z" />
  </svg>
);

export const PlusIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CopyIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="9" y="9" width="12" height="12" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export const CheckIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const RefreshIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);

export const CloseIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const ChevronDownIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const GiftIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    <path d="M7.5 8a2.5 2.5 0 1 1 2.5-2.5V8H7.5zM16.5 8a2.5 2.5 0 1 0-2.5-2.5V8h2.5z" />
  </svg>
);

export const LockIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 1 1 8 0v4" />
  </svg>
);

export const LogOutIcon = ({ size = 17, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

export const MegaphoneIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2z" />
    <path d="M16 9.5a4.5 4.5 0 0 1 0 5" />
    <path d="M19 7a8 8 0 0 1 0 10" />
  </svg>
);

export const PhoneIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M11 18h2" />
  </svg>
);

export const StarIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1L12 2z" />
  </svg>
);

export const MonitorIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="2" y="4" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 18v3" />
  </svg>
);

export const SimIcon = ({ size = 20, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M6 2h8l4 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
    <rect x="8" y="10" width="8" height="8" rx="1" />
  </svg>
);

export const ArrowUpRightIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
);

export const ChevronEndIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const ChevronStartIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="m15 6-6 6 6 6" />
  </svg>
);

export const ArrowEndIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const ClockIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const InfoIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);

export const AlertIcon = ({ size = 16, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
);

export const InboxIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M22 12h-6l-2 3h-4l-2-3H2" />
    <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z" />
  </svg>
);

export const ExternalLinkIcon = ({ size = 15, className }: IconProps) => (
  <svg {...svgBase(size, dirClass(className))}>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

export function ServiceCategoryIcon({
  id,
  size = 22,
}: {
  id: 'social' | 'numbers' | 'premium' | 'digital_accounts' | 'sim_credit';
  size?: number;
}) {
  if (id === 'social') return <MegaphoneIcon size={size} />;
  if (id === 'numbers') return <PhoneIcon size={size} />;
  if (id === 'premium') return <StarIcon size={size} />;
  if (id === 'digital_accounts') return <MonitorIcon size={size} />;
  return <SimIcon size={size} />;
}

export function PlatformIcon({ id, size = 14 }: { id: string; size?: number }) {
  const s = svgBase(size);
  switch (id) {
    case 'telegram':
      return (
        <svg {...s}>
          <path d="m21 4-9 17-3-7-7-3 19-7z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg {...s}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
        </svg>
      );
    case 'youtube':
      return (
        <svg {...s}>
          <rect x="2" y="5" width="20" height="14" rx="4" />
          <path d="m10 9 5 3-5 3V9z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg {...s}>
          <path d="M14 4v11a4 4 0 1 1-3-3.9" />
          <path d="M14 4c1 2.4 3 4 5 4" />
        </svg>
      );
    case 'twitter':
      return (
        <svg {...s}>
          <path d="M4 4l16 16M20 4 4 20" />
        </svg>
      );
    case 'facebook':
      return (
        <svg {...s}>
          <path d="M15 3h-3a4 4 0 0 0-4 4v3H5v4h3v7h4v-7h3l1-4h-4V7a1 1 0 0 1 1-1h2V3z" />
        </svg>
      );
    default:
      return <GlobeIcon size={size} />;
  }
}

export const EyeIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

export const EyeOffIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.9 3.8M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
  </svg>
);

export const MailIcon = ({ size = 18, className }: IconProps) => (
  <svg {...svgBase(size, className)}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4 7 8 6 8-6" />
  </svg>
);

/** Google's multicolour "G" (brand mark — fixed colours, not currentColor). */
export const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
