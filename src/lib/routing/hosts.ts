/**
 * Pure host-routing helpers for the two-domain split (marketing apex + portal
 * subdomain). No I/O and no env dependency — the decision is derived entirely
 * from the request's Host header, so it can't silently fail the way a
 * build-time-inlined `NEXT_PUBLIC_*` var can inside middleware.
 *
 * The rule: a host beginning `portal.` is the portal; local dev, Vercel preview
 * URLs, and raw IPs stay single-host (original behavior: marketing at `/`,
 * portal at `/admin`); every other host is treated as the marketing apex.
 */

export type HostRouting =
  | { mode: "single" }
  | { mode: "portal"; apexHost: string }
  | { mode: "apex"; portalHost: string }
  | { mode: "cms"; apexHost: string };

const PORTAL_PREFIX = "portal.";
const CMS_PREFIX = "cms.";

/** Strip any `:port` suffix and lowercase, so `Portal.Getkickr.com:443` matches. */
function normalizeHost(host: string): string {
  return host.split(":")[0].toLowerCase();
}

/**
 * Hosts that never participate in the split: local dev, Vercel preview URLs, and
 * raw IPs. On these the app keeps its original single-host behavior so previews
 * and `localhost` work untouched (the portal lives at `/admin`, no cross-host
 * redirects — there's only one host to serve).
 */
function isNonSplitHost(h: string): boolean {
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".vercel.app") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(h)
  );
}

/**
 * Classify an incoming request by its Host header.
 *
 * - `portal` — host starts with `portal.`; serve the portal, push marketing
 *   paths back to the apex (the host with `portal.` removed).
 * - `apex`   — any other real host; serve marketing, push portal paths to the
 *   `portal.` subdomain (a leading `www.` is dropped first).
 * - `single` — local dev, previews, or IPs: original single-host behavior.
 */
export function resolveHostRouting(host: string): HostRouting {
  const h = normalizeHost(host);
  if (!h || isNonSplitHost(h)) return { mode: "single" };

  if (h.startsWith(CMS_PREFIX)) {
    return { mode: "cms", apexHost: h.slice(CMS_PREFIX.length) };
  }

  if (h.startsWith(PORTAL_PREFIX)) {
    return { mode: "portal", apexHost: h.slice(PORTAL_PREFIX.length) };
  }

  const apexBase = h.startsWith("www.") ? h.slice(4) : h;
  return { mode: "apex", portalHost: PORTAL_PREFIX + apexBase };
}

/**
 * True for paths that belong to the portal zone — the sign-in surfaces and the
 * whole `/admin` tree. Everything else is treated as marketing.
 */
export function isPortalPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname.startsWith("/auth/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  );
}

/**
 * True for paths that belong to the CMS zone — the surfaces that author the
 * public website. Served ONLY on the `cms.` host; 404 everywhere else.
 *
 * `/cms/login` is a static segment and therefore wins over `/cms/[slug]`, which
 * means `login` is a reserved CMS page slug. See the test in
 * `src/proxy.server.test.ts` that pins this.
 */
export function isCmsPath(pathname: string): boolean {
  return (
    pathname === "/cms" ||
    pathname.startsWith("/cms/") ||
    pathname === "/seo" ||
    pathname.startsWith("/seo/")
  );
}
