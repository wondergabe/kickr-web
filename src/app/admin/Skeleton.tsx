import { cn } from "@/lib/cn";

/** Neutral shimmer block for the portal's loading states. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-lg bg-foreground/8 motion-safe:animate-pulse",
        className,
      )}
    />
  );
}
