import Link from "next/link";
import { cn } from "@/lib/cn";

export type HubItem = {
  href: string;
  title: string;
  description?: string;
  meta?: React.ReactNode;
};

export type HubPagination = {
  page: number;
  totalPages: number;
  /** Build the href for a given page number (page 1 = the unpaginated base). */
  hrefForPage: (page: number) => string;
};

/** Compact page list: 1 … p-1 p p+1 … N, no gaps of 1. */
function pageWindow(current: number, total: number): (number | "gap")[] {
  const keep = new Set(
    [1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total),
  );
  const out: (number | "gap")[] = [];
  let prev = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push("gap");
    out.push(n);
    prev = n;
  }
  return out;
}

function pageLinkCls(active = false) {
  return cn(
    "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
    active
      ? "bg-brand text-white"
      : "border border-border bg-card text-foreground hover:border-brand/40 hover:text-brand",
  );
}

function Pagination({ page, totalPages, hrefForPage }: HubPagination) {
  return (
    <nav
      aria-label="Pagination"
      className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
    >
      {page > 1 && (
        <Link href={hrefForPage(page - 1)} rel="prev" className={pageLinkCls()}>
          <span aria-hidden="true">←</span>
          <span className="sr-only">Previous page</span>
        </Link>
      )}
      {pageWindow(page, totalPages).map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
            …
          </span>
        ) : (
          <Link
            key={p}
            href={hrefForPage(p)}
            aria-current={p === page ? "page" : undefined}
            className={pageLinkCls(p === page)}
          >
            {p}
          </Link>
        ),
      )}
      {page < totalPages && (
        <Link href={hrefForPage(page + 1)} rel="next" className={pageLinkCls()}>
          <span aria-hidden="true">→</span>
          <span className="sr-only">Next page</span>
        </Link>
      )}
    </nav>
  );
}

/**
 * A paginated index of links — the anti-orphan component. Every child entity
 * (facility, neighbourhood, city) is a real `<a>` in a list, and pagination keeps
 * large sets reachable, so nothing sits beyond the crawl. Titles are plain text,
 * not headings, so the component never imposes a heading level on its page.
 */
export function HubIndex({
  items,
  pagination,
  columns = 3,
  className,
}: {
  items: HubItem[];
  pagination?: HubPagination;
  columns?: 2 | 3;
  className?: string;
}) {
  return (
    <div className={className}>
      <ul
        className={cn(
          "grid gap-4",
          columns === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="group flex h-full flex-col rounded-card border border-border bg-card p-5 shadow-soft transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <span className="font-semibold text-foreground group-hover:text-brand">
                {item.title}
              </span>
              {item.description && (
                <span className="mt-1 text-sm text-muted">{item.description}</span>
              )}
              {item.meta && (
                <span className="mt-3 text-xs font-medium text-secondary">
                  {item.meta}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {pagination && pagination.totalPages > 1 && <Pagination {...pagination} />}
    </div>
  );
}
