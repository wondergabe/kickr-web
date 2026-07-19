import { cn } from "@/lib/cn";

/**
 * Pill badge. With `dot`, shows a small brand-green status dot — used for the
 * "Pickup soccer, sorted" style eyebrow chips. With `live`, the dot gently
 * pulses (a "happening now" cue) — motion is disabled under reduced-motion.
 */
export function Badge({
  dot = false,
  live = false,
  className,
  children,
}: {
  dot?: boolean;
  live?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const showDot = dot || live;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted shadow-soft",
        className,
      )}
    >
      {showDot &&
        (live ? (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-60 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
          </span>
        ) : (
          <span className="h-2 w-2 rounded-full bg-brand" />
        ))}
      {children}
    </span>
  );
}
