import Link from "next/link";
import { cn } from "@/lib/cn";

export type Crumb = {
  label: string;
  /** Omit on the final (current-page) crumb. */
  href?: string;
};

/**
 * A breadcrumb trail — `<nav aria-label="Breadcrumb">` wrapping an ordered list,
 * with the last crumb marked `aria-current="page"`. Renders only the visible
 * trail; the matching `BreadcrumbList` JSON-LD is owned by the SEO layer.
 */
export function Breadcrumbs({
  items,
  className,
}: {
  items: Crumb[];
  className?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="flex items-center gap-x-1.5">
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="rounded font-medium text-muted transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={isLast ? "font-semibold text-foreground" : "text-muted"}
                >
                  {item.label}
                </span>
              )}
              {!isLast && (
                <span aria-hidden="true" className="select-none text-secondary/70">
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
