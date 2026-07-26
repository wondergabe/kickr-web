import Link from "next/link";
import { KickrMark } from "@/components/brand/KickrMark";
import { Container } from "@/components/ui/Container";
import { SignOutButton } from "@/app/cms/(authenticated)/SignOutButton";

// The shared chrome for the authenticated CMS operator surfaces: the block
// builder (`/cms`) and the SEO editor (`/seo`). Both are operator-only, both
// need the same header (brand, nav between the two, sign-out), and neither
// should duplicate this markup — a header change (e.g. a new nav link) must
// only need to happen once.
//
// Deliberately its own shell rather than reusing admin/layout.tsx: that
// header exists to navigate the facility portal (Claims, Verify, ...), which
// has nothing to do with authoring the public website. Giving the CMS zone
// its own shell keeps the two operator surfaces from bleeding into each
// other's navigation.
export function CmsShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <Container>
          <div className="flex h-16 items-center justify-between gap-4">
            <Link href="/cms" aria-label="kickr CMS — home" className="inline-flex items-center gap-2.5">
              <KickrMark size={32} title={null} />
              <span className="text-2xl font-extrabold lowercase tracking-[-0.045em]">kickr</span>
              <span className="mt-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand-600">
                CMS
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/seo" className="hidden text-sm font-medium text-muted hover:text-foreground sm:block">
                SEO
              </Link>
              <SignOutButton />
            </div>
          </div>
        </Container>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
