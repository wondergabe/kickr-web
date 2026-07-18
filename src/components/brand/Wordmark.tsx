import Link from "next/link";
import { cn } from "@/lib/cn";

const sizes = {
  sm: "text-xl",
  md: "text-2xl",
  lg: "text-3xl",
} as const;

/**
 * The kickr wordmark. Text-based for now; the real KickrMark SVG (ported from
 * the iOS Canvas logo) is a Phase C task. Links home unless `asLink={false}`.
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
  const inner = (
    <span className={cn("font-extrabold tracking-tight", sizes[size], className)}>
      kickr<span className="text-brand">.</span>
    </span>
  );

  if (!asLink) return inner;

  return (
    <Link href="/" aria-label="kickr — home" className="inline-flex items-center">
      {inner}
    </Link>
  );
}
