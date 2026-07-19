/*
 * The two line-icons the portal uses, kept local to the admin area so this
 * feature doesn't depend on the marketing kit's `components/ui/icons`. If that
 * icon set lands in the shared design system, these can re-export from it.
 * 24×24, currentColor stroke, rounded caps — color comes from the parent.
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

/** Soccer pitch — facility tiles. */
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

/** Location pin — venue city/address. */
export function IconPin(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M12 21s7-6.3 7-11a7 7 0 0 0-14 0c0 4.7 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </Svg>
  );
}
