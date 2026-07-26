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
import {
  gateConfig,
  checkPassphrase,
  issueGateCookie,
  verifyGateCookie,
  CMS_GATE_COOKIE,
  CMS_GATE_FIELD,
  GATE_TTL_MS,
} from "@/lib/auth/cmsGate";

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
  // Next's filesystem router matches routes against the *decoded* pathname
  // (node_modules/next/dist/server/lib/router-utils/filesystem.js), but
  // `request.nextUrl.pathname` is never decoded — `/%63ms/pages` stays
  // `/%63ms/pages`. Left alone, that mismatch lets a percent-encoded path
  // slip past every classifier below (isCmsPath, isPortalPath, ...) while
  // Next still resolves and serves the decoded route. Decode exactly once,
  // here, and use this value for every classification / redirect-target
  // decision from this point on — Next decodes once too, so single-decoding
  // keeps the two in agreement (double-decoding would let `/%2563ms` through
  // as the mirror-image bug). The *outgoing* request (`NextResponse.next()`,
  // and `response` from `updateSession`) still carries the original,
  // undecoded `request` through untouched, so legitimately percent-encoded
  // characters in a real CMS page slug keep resolving.
  const decodedPathname = decodePathnameSafe(pathname);

  if (routing.mode === "cms") {
    // LAYER 1, before anything else — including the off-zone redirects below,
    // so an ungated visitor learns nothing about what is or isn't served here.
    const layer1 = await cmsEdgeGate(request, decodedPathname);
    if (layer1.challenge) return layer1.challenge;

    // Only the CMS zone lives here; everything else belongs to the apex.
    if (decodedPathname !== "/" && !isCmsPath(decodedPathname)) {
      return redirectToHost(request, routing.apexHost);
    }
    const gatePath = decodedPathname === "/" ? DEFAULT_CMS_PATH : decodedPathname;
    const { response, user } = await updateSession(request);

    if (gatePath !== CMS_LOGIN_PATH && !user) {
      return layer1.slide(
        NextResponse.redirect(cmsLoginRedirectUrl(gatePath, request.nextUrl)),
      );
    }
    if (decodedPathname === "/") {
      const rewrite = NextResponse.rewrite(new URL(DEFAULT_CMS_PATH, request.url));
      response.cookies.getAll().forEach((cookie) => rewrite.cookies.set(cookie));
      return layer1.slide(rewrite);
    }
    return layer1.slide(response);
  }

  if (routing.mode === "portal") {
    // The CMS is not served here, and a redirect would advertise where it is.
    if (isCmsPath(decodedPathname)) return new NextResponse(null, { status: 404 });
    // Marketing content doesn't live on the portal subdomain — send it home.
    if (decodedPathname !== "/" && !isPortalPath(decodedPathname)) {
      return redirectToHost(request, routing.apexHost);
    }
    // The portal root lands on the dashboard (which gates to /login when signed
    // out). Everything else in the portal zone gates on its own path.
    const gatePath =
      decodedPathname === "/" ? DEFAULT_POST_LOGIN_PATH : decodedPathname;
    const { response, user } = await updateSession(request);

    if (isProtectedAdminPath(gatePath) && !user) {
      return NextResponse.redirect(loginRedirectUrl(gatePath, request.nextUrl));
    }
    if (decodedPathname === "/") {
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
    if (isCmsPath(decodedPathname)) return new NextResponse(null, { status: 404 });
    // Public marketing host. The portal has its own subdomain — redirect there.
    if (isPortalPath(decodedPathname)) {
      return redirectToHost(request, routing.portalHost);
    }
    return NextResponse.next();
  }

  // Single-host mode (local dev, previews, unrecognised hosts): the original
  // behavior — Supabase is consulted only on the protected /admin zone, widened
  // to also gate the CMS zone so dev and previews still protect /cms and /seo.
  //
  // Production is the one exception: the `kickr-web` Vercel project carries
  // its own `*.vercel.app` alias, which resolves to single-host mode (see
  // isNonSplitHost in hosts.ts) and is NOT behind Vercel Password Protection
  // (that's project-scoped, and Password Protection is only enabled on the
  // dedicated `cms.` project — see docs/DEPLOY.md §6). Gating the CMS zone
  // there with only a Supabase session would leave the CMS reachable through
  // Layer 2 alone, one layer short of the spec's three. 404 it instead, the
  // same treatment the portal/apex hosts already give CMS paths. `next dev`
  // and local previews run with NODE_ENV !== "production", so this leaves
  // `localhost:3000/cms` untouched.
  if (isCmsPath(decodedPathname) && process.env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }
  if (!isProtectedAdminPath(decodedPathname) && !isCmsPath(decodedPathname)) {
    return NextResponse.next();
  }
  const { response, user } = await updateSession(request);
  if (decodedPathname !== CMS_LOGIN_PATH && !user) {
    return NextResponse.redirect(
      isCmsPath(decodedPathname)
        ? cmsLoginRedirectUrl(decodedPathname, request.nextUrl)
        : loginRedirectUrl(decodedPathname, request.nextUrl),
    );
  }
  return response;
}

/** Wrong-passphrase delay. Fixed, not proportional to anything, so a failure
 *  reveals nothing by how long it took. */
const GATE_FAIL_DELAY_MS = 500;

type Layer1 =
  /** Stop here and return this instead — form, redirect-with-cookie, or 503. */
  | { challenge: NextResponse; slide?: undefined }
  /** Cleared. `slide` re-stamps the sliding cookie onto whatever we return. */
  | { challenge: null; slide: (res: NextResponse) => NextResponse };

/**
 * Layer 1 of the CMS's three-layer gate — the edge passphrase in front of the
 * entire CMS host (Appendix A of the isolation spec; the Hobby-plan stand-in
 * for Vercel Password Protection). See src/lib/auth/cmsGate.ts for the
 * primitives and for why one shared passphrase is the right size here.
 *
 * It runs before `updateSession`, so an ungated request costs no Supabase
 * lookup and reveals nothing about what lives on this host.
 */
async function cmsEdgeGate(
  request: NextRequest,
  decodedPathname: string,
): Promise<Layer1> {
  const config = gateConfig(process.env as Record<string, string | undefined>);

  // Fail CLOSED. A CMS deployment missing its env vars has no Layer 1, and
  // serving the CMS anyway would silently ship one layer short of the spec.
  // 503 rather than 404 so the cause is obvious in the Vercel logs.
  if (!config) {
    return {
      challenge: new NextResponse("CMS gate is not configured.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
    };
  }

  const now = Date.now();
  const presented = request.cookies.get(CMS_GATE_COOKIE)?.value;
  if (await verifyGateCookie(presented, config.secret, now)) {
    const refreshed = await issueGateCookie(config.secret, now);
    return {
      challenge: null,
      slide: (res) => {
        setGateCookie(res, refreshed);
        return res;
      },
    };
  }

  if (request.method === "POST") {
    const submitted = await readGateField(request);
    if (submitted !== null && (await checkPassphrase(submitted, config.passphrase, config.secret))) {
      // 303: turn the POST into a GET of the page they were after.
      const res = NextResponse.redirect(request.nextUrl, 303);
      setGateCookie(res, await issueGateCookie(config.secret, now));
      return { challenge: res };
    }
    // Generic, fixed-delay failure. The submitted value is never logged and
    // never reflected into the page.
    await new Promise((resolve) => setTimeout(resolve, GATE_FAIL_DELAY_MS));
    return { challenge: gateForm(decodedPathname, true) };
  }

  return { challenge: gateForm(decodedPathname, false) };
}

function setGateCookie(res: NextResponse, value: string) {
  res.cookies.set(CMS_GATE_COOKIE, value, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: GATE_TTL_MS / 1000,
  });
}

/** The passphrase field, or null if the body isn't a form we can read. */
async function readGateField(request: NextRequest): Promise<string | null> {
  try {
    const form = await request.formData();
    const value = form.get(CMS_GATE_FIELD);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Served straight from the proxy rather than as a route: Layer 1 has to stand
 * in front of the whole application, and a route would itself need excluding
 * from the gate. Entirely self-contained — no scripts, no external assets,
 * nothing that could be tampered with before the gate is passed. It carries no
 * dynamic content at all: `failed` picks between two fixed strings, and the
 * submitted value is never echoed back.
 */
function gateForm(action: string, failed: boolean): NextResponse {
  const message = failed
    ? `<p class="err" role="alert">That passphrase is not correct.</p>`
    : "";
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Restricted</title>
<style>
  :root{color-scheme:light dark}
  body{margin:0;min-height:100vh;display:grid;place-items:center;
    font:16px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
    background:#0b0b0c;color:#f4f4f5}
  form{width:min(22rem,90vw);display:grid;gap:.75rem}
  h1{font-size:1rem;font-weight:600;margin:0 0 .25rem}
  input{width:100%;box-sizing:border-box;padding:.625rem .75rem;border-radius:.5rem;
    border:1px solid #3f3f46;background:#18181b;color:inherit;font:inherit}
  button{padding:.625rem;border:0;border-radius:9999px;background:#f4f4f5;color:#0b0b0c;
    font:inherit;font-weight:600;cursor:pointer}
  .err{margin:0;font-size:.875rem;color:#fca5a5}
</style></head>
<body><form method="post" action="${escapeAttr(action)}">
<h1>Restricted</h1>
${message}
<input type="password" name="${CMS_GATE_FIELD}" aria-label="Passphrase"
  autocomplete="current-password" autofocus required>
<button type="submit">Continue</button>
</form></body></html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Never let a challenge page be cached and replayed to someone else.
      "cache-control": "no-store, private",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

/** The form action is a pathname we classified, not user text — but it reaches
 *  an HTML attribute, so escape it rather than rely on that staying true. */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Decode a pathname exactly once, the same way Next's filesystem router does
 * when it falls back on a malformed escape: `decodeURIComponent('%')` throws
 * `URIError`, and Next's own matcher (filesystem.js) catches that and keeps
 * the raw, undecoded string (`decodedItemPath = itemPath`) rather than
 * failing the request. We mirror that fallback so a bad escape can't crash
 * the proxy, and so we stay classified — and in agreement with Next — instead
 * of silently treating a malformed path as unclassified/public.
 */
function decodePathnameSafe(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

/** Same URL (path + query preserved), swapped onto a different host. Returns
 * `null` when `host` is empty — a bare `cms.` or `portal.` Host header
 * resolves to an empty apex host, and the WHATWG URL setter silently no-ops
 * `url.host = ""`, which would otherwise turn this into a same-URL
 * self-redirect loop instead of a bounce. */
function hostSwap(request: NextRequest, host: string): URL | null {
  if (!host) return null;
  const url = new URL(request.nextUrl);
  url.host = host;
  return url;
}

/** Redirects to `host` (same path + query), or 404s if `host` is empty rather
 * than risk the self-redirect loop described on `hostSwap`. */
function redirectToHost(request: NextRequest, host: string): NextResponse {
  const target = hostSwap(request, host);
  return target
    ? NextResponse.redirect(target)
    : new NextResponse(null, { status: 404 });
}

export const config = {
  // Run on real page routes across both hosts (needed so the portal subdomain
  // can route its own root), but skip Next internals and any file with an
  // extension — static assets, sitemaps, robots, the AASA file — so those are
  // served directly without a proxy pass.
  //
  // The first entry's `.*\.` clause means a path containing a dot (e.g.
  // `/cms/foo.bar`) never reaches this file at all — harmless for the rest of
  // the app, but the CMS zone lives at `/cms/[slug]`, so a dotted slug would
  // silently skip both the CMS 404 guard (isCmsPath, above) and the session
  // gate, and render unauthenticated on the public marketing host. The two
  // `/cms` / `/seo` entries below close that hole by covering the CMS zone
  // unconditionally, dots and all. Do NOT "simplify" this back down to the
  // single entry — that reopens the CMS host-isolation bypass. Verified by
  // the `config.matcher` assertions in proxy.server.test.ts (a weak guard —
  // matcher is enforced by the framework, not by `proxy()` itself — so this
  // comment is the real fence).
  matcher: [
    "/((?!_next/|.*\\.).*)",
    "/cms",
    "/cms/:path*",
    "/seo",
    "/seo/:path*",
  ],
};
