/*
 * A small, consistent line-icon set — 24×24, `currentColor` stroke, rounded
 * caps/joins — so feature tiles read as one crafted system instead of emoji.
 * Color comes from the parent (e.g. IconTile's `text-brand`).
 */
import { cn } from "@/lib/cn";

type IconProps = { className?: string };

function Svg({
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-6 w-6", className)}
    >
      {children}
    </svg>
  );
}

/** Calendar with a check — "games that actually run". */
export function IconCalendarCheck(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4.5" width="18" height="16" rx="3.5" />
      <path d="M3 9.5h18" />
      <path d="M8 2.5v4M16 2.5v4" />
      <path d="M8.5 14.75l2.25 2.25 4.75-4.75" />
    </Svg>
  );
}

/** Lightning bolt — "book and play in a tap". */
export function IconBolt(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13z" />
    </Svg>
  );
}

/** Two figures — "everyone gets a game, all levels". */
export function IconUsers(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3 19.5a6 6 0 0 1 12 0" />
      <path d="M16.5 5.4a3.25 3.25 0 0 1 0 5.9" />
      <path d="M17 14.2a6 6 0 0 1 4 5.3" />
    </Svg>
  );
}

/** Card — "payments handled". */
export function IconCard(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.5" y="5" width="19" height="14" rx="3.5" />
      <path d="M2.5 9.75h19" />
      <path d="M6 15h4" />
    </Svg>
  );
}

/** Circular arrows — "rosters & refunds, automatic". */
export function IconRefresh(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20.5 11.5a8.5 8.5 0 0 0-14.7-5.2L3 9" />
      <path d="M3 4v5h5" />
      <path d="M3.5 12.5a8.5 8.5 0 0 0 14.7 5.2L21 15" />
      <path d="M21 20v-5h-5" />
    </Svg>
  );
}

/** Bars — "dead-hours insights". */
export function IconChart(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 20.5h17" />
      <path d="M6.5 20V13M12 20V7.5M17.5 20v-5" />
    </Svg>
  );
}

/** Location pin — app "Nearby" tab. */
export function IconPin(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 21s7-6.3 7-11a7 7 0 0 0-14 0c0 4.7 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </Svg>
  );
}

/** List — app "My games" tab. */
export function IconList(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8 6h12M8 12h12M8 18h12" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </Svg>
  );
}

/** Single figure — app "Profile" tab. */
export function IconUser(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </Svg>
  );
}

/** Soccer pitch — app "Games" tab + venue tiles. */
export function IconPitch(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
      <path d="M12 5.5v13" />
      <circle cx="12" cy="12" r="2.25" />
      <path d="M2.5 9h2.5v6H2.5M21.5 9H19v6h2.5" />
    </Svg>
  );
}

/** Folded map — app "Nearby" tab. */
export function IconMap(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z" />
      <path d="M9 4v14M15 6v14" />
    </Svg>
  );
}

/** Calendar grid — app "My Games" tab. */
export function IconCalendarGrid(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="4.5" width="18" height="16" rx="3" />
      <path d="M3 9h18M8 2.5v4M16 2.5v4" />
      <path d="M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2" />
    </Svg>
  );
}

/** Heart outline — "favorite / save a game". */
export function IconHeart(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 20.5C6 16.5 3 12.8 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 3.6-3 7.3-9 11.3z" />
    </Svg>
  );
}

/** Navigation arrow — distance indicator. */
export function IconNavArrow(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M21 3 3 10.5l7.5 2.5L13 20.5 21 3z" />
    </Svg>
  );
}

/** Chevron down — filter chips. */
export function IconChevronDown(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 9.5 12 15l6-5.5" />
    </Svg>
  );
}

/** Plus — "create a game". */
export function IconPlus(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  );
}

/** Check — trust points, confirmations. */
export function IconCheck(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5 12.5l4.5 4.5L19 6.5" />
    </Svg>
  );
}
