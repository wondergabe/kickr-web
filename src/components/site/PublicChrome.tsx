"use client";

import { usePathname } from "next/navigation";

// Routes that carry their own chrome instead of the marketing header/footer:
// the portal's sign-in surfaces and its /admin tree, plus the CMS zone's own
// /cms and /seo trees (which include the CMS's own sign-in surface,
// /cms/login). Without /cms and /seo here, the marketing SiteHeader/SiteFooter
// rendered on every CMS route — including a "Log in" button on /cms/login
// that pointed at the portal's /login instead of the CMS's own sign-in, and
// doubled chrome on authenticated CMS pages, which already have their own
// shell.
const PORTAL_PREFIXES = [
  "/admin",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/cms",
  "/seo",
];

/**
 * Wraps the marketing chrome (SiteHeader/SiteFooter) and removes it on portal
 * and CMS routes, where `app/admin/layout.tsx` and the CMS's own layout
 * provide their own shells. The root layout stays the single source of the
 * <html>/<body> skeleton.
 */
export function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPortal = PORTAL_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (isPortal) return null;
  return <>{children}</>;
}
