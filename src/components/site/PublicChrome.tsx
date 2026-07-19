"use client";

import { usePathname } from "next/navigation";

// Routes that carry their own chrome instead of the marketing header/footer.
const PORTAL_PREFIXES = [
  "/admin",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

/**
 * Wraps the marketing chrome (SiteHeader/SiteFooter) and removes it on portal
 * routes, where `app/admin/layout.tsx` provides the portal's own shell. The
 * root layout stays the single source of the <html>/<body> skeleton.
 */
export function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPortal = PORTAL_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  if (isPortal) return null;
  return <>{children}</>;
}
