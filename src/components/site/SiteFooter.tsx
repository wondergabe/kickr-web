import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { Container } from "@/components/ui/Container";

// NOTE: /privacy, /terms and /support are intentionally omitted until the
// legal pages exist (Phase D). We link only to routes that resolve — no dead
// links in the footer.
const columns: { heading: string; links: { label: string; href: string }[] }[] = [
  {
    heading: "Product",
    links: [
      { label: "For players", href: "/" },
      { label: "For facilities", href: "/facilities" },
    ],
  },
  {
    heading: "Company",
    links: [{ label: "Contact", href: "mailto:hello@getkickr.com" }],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/70">
      <Container className="py-12">
        <div className="flex flex-col gap-10 md:flex-row md:justify-between">
          <div className="max-w-xs">
            <Wordmark />
            <p className="mt-3 text-sm text-muted">
              Reliable pickup soccer for players, and a booking engine that keeps
              facility fields full. All levels welcome.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:gap-16">
            {columns.map((col) => (
              <div key={col.heading}>
                <h3 className="text-sm font-semibold text-foreground">
                  {col.heading}
                </h3>
                <ul className="mt-3 space-y-2">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-muted transition-colors hover:text-brand"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 border-t border-border/70 pt-6 text-sm text-muted">
          <p>© {new Date().getFullYear()} kickr. All levels welcome.</p>
        </div>
      </Container>
    </footer>
  );
}
