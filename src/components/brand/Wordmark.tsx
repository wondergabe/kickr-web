import Link from "next/link";
import { cn } from "@/lib/cn";
import { KickrMark } from "./KickrMark";

// Per size: the mark tile (px), the wordmark text class, and the gap between them.
const sizes = {
  sm: { mark: 26, text: "text-xl", gap: "gap-2" },
  md: { mark: 32, text: "text-2xl", gap: "gap-2.5" },
  lg: { mark: 40, text: "text-3xl", gap: "gap-3" },
} as const;

/**
 * The kickr lockup: the app-icon mark next to the "kickr" wordmark. The mark
 * carries the ball-as-period, so the text is a plain lowercase "kickr". Links
 * home unless `asLink={false}`.
 */
export function Wordmark({
  size = "md",
  asLink = true,
  className,
}: {
  size?: keyof typeof sizes;
  asLink?: boolean;
  className?: string;
}) {
  const s = sizes[size];
  const inner = (
    <span className={cn("inline-flex items-center", s.gap, className)}>
      <KickrMark size={s.mark} title={null} />
      {/* Wordmark: Display 800, tracking −4.5%, lowercase (brand guide §06). */}
      <span className={cn("font-extrabold lowercase tracking-[-0.045em]", s.text)}>
        kickr
      </span>
    </span>
  );

  if (!asLink) return inner;

  return (
    <Link href="/" aria-label="kickr — home" className="inline-flex items-center">
      {inner}
    </Link>
  );
}
