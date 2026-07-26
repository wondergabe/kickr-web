import type { Metadata } from "next";
import { CmsShell } from "@/components/cms/CmsShell";

// The CMS is private: never indexed, never in a sitemap. Child pages inherit
// this unless they explicitly override robots — don't.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// The chrome itself (header, brand, nav, sign-out) lives in CmsShell, shared
// with the /seo layout — see src/components/cms/CmsShell.tsx for why the two
// operator surfaces get their own shell rather than reusing admin/layout.tsx.
export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return <CmsShell>{children}</CmsShell>;
}
