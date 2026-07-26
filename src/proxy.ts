import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import {
  isProtectedAdminPath,
  loginRedirectUrl,
  DEFAULT_POST_LOGIN_PATH,
  CMS_LOGIN_PATH,
  DEFAULT_CMS_PATH,
  cmsLoginRedirectUrl,
} from "@/lib/auth/adminGuard";
import { resolveHostRouting, isPortalPath, isCmsPath } from "@/lib/routing/hosts";

/**
 * Proxy — Next.js 16's renamed Middleware (see node_modules/next/dist/docs
 * .../16-proxy.md). It does two jobs:
 *
 *  1. Splits the two domains, driven entirely by the request's Host header (no
 *     env var — `NEXT_PUBLIC_*` inlining into middleware is unreliable). The
 *     `portal.` subdomain serves the portal and bounces marketing paths to the
 *     apex; the apex serves marketing and bounces portal paths to the subdomain.
 *     Local dev and previews stay single-host: unchanged original behavior.
 *  2. Gates the `/admin` zone: an unauthenticated visitor is redirected to
 *     /login with returnTo preserved (spec A1), refreshing the Supabase session
 *     on the way through.
 *
 * The gate is an optimistic first line of defense; every /admin server component
 * and data-access call re-checks authorization at the source (RLS + DB helpers).
 *
 * Supabase is touched only where a session actually matters — the portal zone.
 * On the marketing apex the proxy returns immediately, so public pages never
 * incur an auth lookup.
 */
export async function proxy(request: NextRequest) {
  const routing = resolveHostRouting(request.headers.get("host") ?? "");
  const { pathname } = request.nextUrl;

  if (routing.mode === "cms") {
    // Only the CMS zone lives here; everything else belongs to the apex.
    if (pathname !== "/" && !isCmsPath(pathname)) {
      return NextResponse.redirect(hostSwap(request, routing.apexHost));
    }
    const gatePath = pathname === "/" ? DEFAULT_CMS_PATH : pathname;
    const { response, user } = await updateSession(request);

    if (gatePath !== CMS_LOGIN_PATH && !user) {
      return NextResponse.redirect(cmsLoginRedirectUrl(gatePath, request.nextUrl));
    }
    if (pathname === "/") {
      const rewrite = NextResponse.rewrite(new URL(DEFAULT_CMS_PATH, request.url));
      response.cookies.getAll().forEach((cookie) => rewrite.cookies.set(cookie));
      return rewrite;
    }
    return response;
  }

  if (routing.mode === "portal") {
    // The CMS is not served here, and a redirect would advertise where it is.
    if (isCmsPath(pathname)) return new NextResponse(null, { status: 404 });
    // Marketing content doesn't live on the portal subdomain — send it home.
    if (pathname !== "/" && !isPortalPath(pathname)) {
      return NextResponse.redirect(hostSwap(request, routing.apexHost));
    }
    // The portal root lands on the dashboard (which gates to /login when signed
    // out). Everything else in the portal zone gates on its own path.
    const gatePath = pathname === "/" ? DEFAULT_POST_LOGIN_PATH : pathname;
    const { response, user } = await updateSession(request);

    if (isProtectedAdminPath(gatePath) && !user) {
      return NextResponse.redirect(loginRedirectUrl(gatePath, request.nextUrl));
    }
    if (pathname === "/") {
      const rewrite = NextResponse.rewrite(
        new URL(DEFAULT_POST_LOGIN_PATH, request.url),
      );
      // Carry any refreshed-session cookies from updateSession onto the rewrite.
      response.cookies.getAll().forEach((cookie) => rewrite.cookies.set(cookie));
      return rewrite;
    }
    return response;
  }

  if (routing.mode === "apex") {
    // The CMS is not served here, and a redirect would advertise where it is.
    if (isCmsPath(pathname)) return new NextResponse(null, { status: 404 });
    // Public marketing host. The portal has its own subdomain — redirect there.
    if (isPortalPath(pathname)) {
      return NextResponse.redirect(hostSwap(request, routing.portalHost));
    }
    return NextResponse.next();
  }

  // Single-host mode (local dev, previews, unrecognised hosts): the original
  // behavior — Supabase is consulted only on the protected /admin zone, widened
  // to also gate the CMS zone so dev and previews still protect /cms and /seo.
  if (!isProtectedAdminPath(pathname) && !isCmsPath(pathname)) {
    return NextResponse.next();
  }
  const { response, user } = await updateSession(request);
  if (pathname !== CMS_LOGIN_PATH && !user) {
    return NextResponse.redirect(
      isCmsPath(pathname)
        ? cmsLoginRedirectUrl(pathname, request.nextUrl)
        : loginRedirectUrl(pathname, request.nextUrl),
    );
  }
  return response;
}

/** Same URL (path + query preserved), swapped onto a different host. */
function hostSwap(request: NextRequest, host: string): URL {
  const url = new URL(request.nextUrl);
  url.host = host;
  return url;
}

export const config = {
  // Run on real page routes across both hosts (needed so the portal subdomain
  // can route its own root), but skip Next internals and any file with an
  // extension — static assets, sitemaps, robots, the AASA file — so those are
  // served directly without a proxy pass.
  matcher: ["/((?!_next/|.*\\.).*)"],
};
