import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The proxy's only I/O — the Supabase session lookup — is mocked, so these are
// pure routing assertions: no network, no database, no service_role key needed.
const { updateSession } = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/supabase/proxy", () => ({ updateSession }));

import { proxy, config } from "./proxy";

const PORTAL_HOST = "portal.getkickr.com";
const APEX_HOST = "getkickr.com";
// A preview-style host exercises single-host mode (dev/preview behavior).
const SINGLE_HOST = "kickr-web-preview.vercel.app";

function req(path: string, host: string) {
  return new NextRequest(new URL(`https://${host}${path}`), {
    headers: { host },
  });
}

beforeEach(() => {
  updateSession.mockReset();
  // Default: no session (unauthenticated).
  updateSession.mockResolvedValue({ response: NextResponse.next(), user: null });
});

describe("proxy — single-host mode (previews / dev)", () => {
  it("redirects an unauthenticated visitor from /admin/* to /login with returnTo", async () => {
    const res = await proxy(req("/admin/facilities", SINGLE_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(SINGLE_HOST);
    expect(loc.pathname).toBe("/login");
    expect(loc.searchParams.get("returnTo")).toBe("/admin/facilities");
  });

  it("also protects the bare /admin route", async () => {
    const res = await proxy(req("/admin", SINGLE_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });

  it("lets an authenticated visitor through — no redirect", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "user-1" },
    });
    const res = await proxy(req("/admin", SINGLE_HOST));
    expect(res.status).not.toBe(307);
    expect(res.headers.get("location")).toBeNull();
  });

  it("never touches Supabase on a marketing path", async () => {
    const res = await proxy(req("/games", SINGLE_HOST));
    expect(res.headers.get("location")).toBeNull();
    expect(updateSession).not.toHaveBeenCalled();
  });
});

describe("proxy — portal subdomain", () => {
  it("rewrites the portal root to /admin for an authenticated manager", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "user-1" },
    });
    const res = await proxy(req("/", PORTAL_HOST));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-rewrite")).toContain("/admin");
  });

  it("bounces the signed-out portal root to /login with returnTo=/admin", async () => {
    const res = await proxy(req("/", PORTAL_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/login");
    expect(loc.searchParams.get("returnTo")).toBe("/admin");
  });

  it("serves /login on the portal host (no cross-host redirect)", async () => {
    const res = await proxy(req("/login", PORTAL_HOST));
    expect(res.headers.get("location")).toBeNull();
  });

  it("redirects a marketing path back to the apex", async () => {
    const res = await proxy(req("/games", PORTAL_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(APEX_HOST);
    expect(loc.pathname).toBe("/games");
  });
});

describe("proxy — marketing apex", () => {
  it("redirects portal paths to the portal subdomain", async () => {
    const res = await proxy(req("/login", APEX_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(PORTAL_HOST);
    expect(loc.pathname).toBe("/login");
  });

  it("redirects /admin/* on the apex to the portal subdomain", async () => {
    const res = await proxy(req("/admin/facilities", APEX_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe(PORTAL_HOST);
  });

  it("redirects portal paths from www to the non-www portal host", async () => {
    const res = await proxy(req("/login", `www.${APEX_HOST}`));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe(PORTAL_HOST);
  });

  it("serves marketing without touching Supabase", async () => {
    const res = await proxy(req("/games", APEX_HOST));
    expect(res.headers.get("location")).toBeNull();
    expect(updateSession).not.toHaveBeenCalled();
  });
});

const CMS_HOST = "cms.getkickr.com";

describe("proxy — CMS host", () => {
  it("redirects an unauthenticated visitor to the CMS login with returnTo", async () => {
    const res = await proxy(req("/cms", CMS_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(CMS_HOST);
    expect(loc.pathname).toBe("/cms/login");
    expect(loc.searchParams.get("returnTo")).toBe("/cms");
  });

  it("serves the CMS login itself without a session", async () => {
    const res = await proxy(req("/cms/login", CMS_HOST));
    expect(res.status).toBe(200);
  });

  it("sends marketing paths back to the apex", async () => {
    const res = await proxy(req("/facilities", CMS_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });

  it("sends portal paths back to the apex", async () => {
    const res = await proxy(req("/admin", CMS_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });
});

describe("proxy — CMS paths are not served off the CMS host", () => {
  it("404s CMS paths on the portal host", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "u1" },
    });
    const res = await proxy(req("/cms", PORTAL_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("404s CMS paths on the apex host", async () => {
    const res = await proxy(req("/seo", APEX_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("proxy — percent-encoded CMS paths can't bypass the boundary", () => {
  // `/%63ms/pages` is `/cms/pages` with the `c` percent-encoded.
  // `new URL(...).pathname` never decodes it, but Next's filesystem router
  // matches routes against the *decoded* path — so without decoding the
  // proxy's own classifiers, this slips past every guard below while Next
  // still resolves and serves the real CMS route.

  it("404s an encoded CMS path on the apex host, same as the plain path", async () => {
    const res = await proxy(req("/%63ms/pages", APEX_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("404s an encoded CMS path on the portal host, same as the plain path", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "u1" },
    });
    const res = await proxy(req("/%63ms/pages", PORTAL_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("redirects an encoded CMS path to the CMS login in single-host mode, same as the plain path", async () => {
    const res = await proxy(req("/%63ms/pages", SINGLE_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/cms/login");
    expect(loc.searchParams.get("returnTo")).toBe("/cms/pages");
  });

  it("does not throw on a malformed percent-escape, and still fails closed", async () => {
    // A bare `%` makes decodeURIComponent throw (URIError). The proxy must
    // catch that, not crash — and the fallback (the raw, undecoded path)
    // still starts with `/admin/`, so it stays gated rather than falling
    // through as an unclassified public request.
    await expect(proxy(req("/admin/%", SINGLE_HOST))).resolves.toBeDefined();
    const res = await proxy(req("/admin/%", SINGLE_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/login");
    expect(loc.searchParams.get("returnTo")).toBe("/admin/%");
  });
});

describe("proxy — config.matcher covers the CMS zone even with a dotted path", () => {
  // The original single-entry matcher (`/((?!_next/|.*\.).*)`) never runs the
  // proxy on any path containing a dot — harmless before the CMS zone
  // existed, but a dotted CMS slug (e.g. `/cms/foo.bar`) would now bypass
  // both the CMS 404 guard and the session gate entirely. This is a weak
  // guard: it only asserts the matcher *array* has the right entries, not
  // that Next actually honors them (that's enforced by the framework, not by
  // `proxy()`) — see the comment on `config.matcher` in proxy.ts.
  it("includes matcher entries covering /cms", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining(["/cms", "/cms/:path*"]),
    );
  });

  it("includes matcher entries covering /seo", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining(["/seo", "/seo/:path*"]),
    );
  });
});

describe("proxy — single-host mode in production (.vercel.app) 404s the CMS zone", () => {
  // The production `kickr-web` Vercel project has its own `*.vercel.app`
  // alias, which resolves to single-host mode. That project has no Vercel
  // Password Protection in front of it (only the dedicated `cms.` project
  // does) — so single-host mode gating the CMS behind only a Supabase
  // session would leave the CMS one layer short of the spec's three. In
  // production, single-host mode must 404 CMS paths instead of gating them.
  const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
  });

  afterEach(() => {
    vi.stubEnv("NODE_ENV", ORIGINAL_NODE_ENV ?? "test");
    vi.unstubAllEnvs();
  });

  it("404s /cms on a .vercel.app host when NODE_ENV=production", async () => {
    const res = await proxy(req("/cms", SINGLE_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("404s /seo on a .vercel.app host when NODE_ENV=production", async () => {
    const res = await proxy(req("/seo", SINGLE_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("still gates (does not 404) the unrelated /admin zone in production single-host mode", async () => {
    const res = await proxy(req("/admin", SINGLE_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });
});

describe("proxy — single-host mode outside production still gates-and-redirects the CMS zone", () => {
  // Local dev (`next dev`, NODE_ENV=development) and the test runner
  // (NODE_ENV=test) must keep the CMS reachable and gated, not 404ing —
  // `localhost:3000/cms` has to stay usable.
  it("redirects an unauthenticated /cms visitor to the CMS login rather than 404ing (NODE_ENV=test, the default here)", async () => {
    expect(process.env.NODE_ENV).not.toBe("production");
    const res = await proxy(req("/cms", SINGLE_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/cms/login");
  });

  it("redirects an unauthenticated /cms visitor to the CMS login rather than 404ing under NODE_ENV=development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    try {
      const res = await proxy(req("/cms", SINGLE_HOST));
      expect(res.status).toBe(307);
      const loc = new URL(res.headers.get("location")!);
      expect(loc.pathname).toBe("/cms/login");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("proxy — empty apex host fails closed instead of self-redirecting", () => {
  it("404s instead of self-redirecting when the CMS host has no apex (Host: cms.)", async () => {
    // resolveHostRouting("cms.") => { mode: "cms", apexHost: "" }. hostSwap
    // would otherwise build a redirect whose `url.host = ""` assignment is
    // silently ignored by the WHATWG URL setter, sending the visitor right
    // back to the same URL instead of bouncing to the apex.
    const res = await proxy(req("/games", "cms."));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });
});
