import type { Metadata } from "next";
import { CmsShell } from "@/components/cms/CmsShell";

// The SEO editor is an operator-only surface — never indexed, never in a
// sitemap. Child pages inherit this unless they explicitly override robots —
// don't. This mirrors src/app/cms/(authenticated)/layout.tsx, which the SEO
// route sat directly under (as /admin/seo) before the CMS isolation branch
// moved it to its own top-level /seo route: it must keep the same guarantees
// it had there, just reached through a different layout.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Shares the CMS's chrome (header, brand, nav, sign-out) via CmsShell rather
// than duplicating it — see src/components/cms/CmsShell.tsx. Without this,
// /seo rendered with no header, no sign-out, and no way back even though
// the authenticated CMS layout links to it.
export default function SeoLayout({ children }: { children: React.ReactNode }) {
  return <CmsShell>{children}</CmsShell>;
}
