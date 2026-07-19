import { cn } from "@/lib/cn";

export type QA = { q: string; a: string };

/**
 * An accessible FAQ built on native <details>/<summary> — keyboard-operable and
 * open-by-default-friendly with zero client JS. The default disclosure marker is
 * hidden in favor of a rotating chevron.
 */
export function FAQ({ items, className }: { items: QA[]; className?: string }) {
  return (
    <div
      className={cn(
        "divide-y divide-border overflow-hidden rounded-card border border-border bg-card",
        className,
      )}
    >
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
            <span>{item.q}</span>
            <svg
              className="h-5 w-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 9l6 6 6-6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </summary>
          <p className="-mt-1 px-6 pb-5 text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
