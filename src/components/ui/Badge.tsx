import { cn } from "@/lib/cn";

/**
 * Pill badge. With `dot`, shows a small brand-green status dot — used for the
 * "Pickup soccer, sorted" style eyebrow chips.
 */
export function Badge({
  dot = false,
  className,
  children,
}: {
  dot?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted shadow-soft",
        className,
      )}
    >
      {dot && <span className="h-2 w-2 rounded-full bg-brand" />}
      {children}
    </span>
  );
}
