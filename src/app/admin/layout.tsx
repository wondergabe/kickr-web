import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { KickrMark } from "@/components/brand/KickrMark";
import { Container } from "@/components/ui/Container";
import { SignOutButton } from "./SignOutButton";
import { isOperator } from "./claims/data";

// The facility portal is private: never indexed, never in a sitemap. Child
// pages inherit this unless they explicitly override robots — don't.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The proxy guarantees a session on /admin/*; the email is for the header.
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    operator,
  ] = await Promise.all([supabase.auth.getUser(), isOperator(supabase)]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl backdrop-saturate-150 supports-[backdrop-filter]:bg-background/60">
        <Container>
          <div className="flex h-16 items-center justify-between gap-4">
            <Link
              href="/admin"
              aria-label="kickr portal — home"
              className="inline-flex items-center gap-2.5"
            >
              <KickrMark size={32} title={null} />
              <span className="text-2xl font-extrabold lowercase tracking-[-0.045em]">
                kickr
              </span>
              <span className="mt-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand-600">
                Portal
              </span>
            </Link>

            <div className="flex items-center gap-3">
              {operator ? (
                <Link
                  href="/admin/claims"
                  className="hidden text-sm font-medium text-muted transition-colors hover:text-foreground sm:block"
                >
                  Claims
                </Link>
              ) : null}
              {operator ? (
                <Link
                  href="/admin/facilities/verify"
                  className="hidden text-sm font-medium text-muted transition-colors hover:text-foreground sm:block"
                >
                  Verify
                </Link>
              ) : null}
              {operator ? (
                <Link
                  href="/admin/seo"
                  className="hidden text-sm font-medium text-muted transition-colors hover:text-foreground sm:block"
                >
                  SEO
                </Link>
              ) : null}
              {operator ? (
                <Link
                  href="/admin/cms"
                  className="hidden text-sm font-medium text-muted transition-colors hover:text-foreground sm:block"
                >
                  Pages
                </Link>
              ) : null}
              {user?.email ? (
                <span
                  className="hidden max-w-56 truncate text-sm text-muted sm:block"
                  title={user.email}
                >
                  {user.email}
                </span>
              ) : null}
              <SignOutButton />
            </div>
          </div>
        </Container>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-border/60 py-6">
        <Container className="flex flex-wrap items-center justify-between gap-2 text-sm text-secondary">
          <span>kickr facility portal</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="/" className="hover:text-foreground">
              getkickr.com
            </Link>
          </div>
        </Container>
      </footer>
    </div>
  );
}
