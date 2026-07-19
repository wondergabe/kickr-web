import { cn } from "@/lib/cn";

const headingCls = "mt-2 text-xl font-bold tracking-tight text-foreground";

/**
 * The direct-answer callout — a 1–2 sentence, plain-prose answer to the page's
 * implied question, positioned right after the H1 (or under an H2/H3). Kept as a
 * single readable `<p>` so AI engines can lift the sentence whole; never fragment
 * the answer across styled spans.
 */
export function QuickAnswer({
  heading,
  headingLevel = "h2",
  eyebrow = "Quick answer",
  children,
  className,
}: {
  /** Optional heading that phrases the question this block answers. */
  heading?: string;
  headingLevel?: "h2" | "h3";
  /** Small kicker above the answer. Pass `null` to omit. */
  eyebrow?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <aside
      className={cn(
        "rounded-card border border-brand/20 bg-brand/[0.06] p-5 sm:p-6",
        className,
      )}
    >
      {eyebrow && (
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-600">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
          {eyebrow}
        </p>
      )}
      {heading &&
        (headingLevel === "h3" ? (
          <h3 className={headingCls}>{heading}</h3>
        ) : (
          <h2 className={headingCls}>{heading}</h2>
        ))}
      <p className="mt-2 text-lg leading-relaxed text-foreground/90">{children}</p>
    </aside>
  );
}
