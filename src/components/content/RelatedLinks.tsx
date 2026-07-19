import Link from "next/link";
import { cn } from "@/lib/cn";

export type RelatedLink = { href: string; label: string };

const titleCls = "text-sm font-semibold uppercase tracking-wide text-muted";

/**
 * A contextual internal-link block — the bi-directional "up to the parent hub"
 * and "across to siblings" links that keep the site tightly interlinked. Renders
 * a labelled `<nav>` of real `<a>`s with descriptive anchor text (never "click
 * here"). Pass the anchor text you want crawlers to read as each link's `label`.
 */
export function RelatedLinks({
  title = "Related",
  titleLevel = "h2",
  links,
  className,
}: {
  title?: string;
  titleLevel?: "h2" | "h3";
  links: RelatedLink[];
  className?: string;
}) {
  return (
    <nav
      aria-label={title}
      className={cn(
        "rounded-card border border-border bg-card p-6 shadow-soft",
        className,
      )}
    >
      {titleLevel === "h3" ? (
        <h3 className={titleCls}>{title}</h3>
      ) : (
        <h2 className={titleCls}>{title}</h2>
      )}
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="inline-flex items-center gap-1.5 rounded font-medium text-brand transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <span aria-hidden="true" className="text-brand/60">
                →
              </span>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
