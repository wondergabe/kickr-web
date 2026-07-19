import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { isProtectedAdminPath, loginRedirectUrl } from "@/lib/auth/adminGuard";

/**
 * Proxy — Next.js 16's renamed Middleware (see node_modules/next/dist/docs
 * .../16-proxy.md). Runs only on /admin routes (see `config.matcher`): it
 * refreshes the Supabase session and gates the zone. An unauthenticated visitor
 * to any /admin route is redirected to /login with returnTo preserved (spec A1).
 *
 * This is an optimistic first line of defense; every /admin server component and
 * data-access call re-checks authorization at the source (RLS + the DB helpers).
 */
export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);

  if (isProtectedAdminPath(request.nextUrl.pathname) && !user) {
    return NextResponse.redirect(
      loginRedirectUrl(request.nextUrl.pathname, request.nextUrl),
    );
  }

  return response;
}

export const config = {
  // Scope the proxy to the admin zone only — the public marketing site stays
  // static and never triggers a Supabase auth call.
  matcher: ["/admin", "/admin/:path*"],
};
