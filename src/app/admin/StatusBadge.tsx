import { cn } from "@/lib/cn";

/**
 * Small tinted status pill for portal tables and cards. Covers facility
 * statuses (draft/active/archived) and slot statuses (open/closed/booked).
 */
const styles: Record<string, string> = {
  active: "bg-brand/10 text-brand-600",
  open: "bg-brand/10 text-brand-600",
  draft: "bg-amber-500/10 text-amber-700",
  closed: "bg-foreground/8 text-muted",
  archived: "bg-foreground/8 text-muted",
  booked: "bg-accent/10 text-accent",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize",
        styles[status] ?? "bg-foreground/8 text-muted",
        className,
      )}
    >
      {status}
    </span>
  );
}
