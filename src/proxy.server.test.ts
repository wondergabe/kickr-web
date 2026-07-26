import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The proxy's only I/O — the Supabase session lookup — is mocked, so these are
// pure routing assertions: no network, no database, no service_role key needed.
const { updateSession } = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/supabase/proxy", () => ({ updateSession }));

import { proxy, config } from "./proxy";
import { issueGateCookie, CMS_GATE_COOKIE, CMS_GATE_FIELD } from "@/lib/auth/cmsGate";

const GATE_PASSPHRASE = "test gate passphrase";
const GATE_SECRET = "test-gate-secret";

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
  // The CMS host's Layer 1 edge gate is configured by default; the tests that
  // care about it being absent clear these themselves. The portal, apex and
  // single-host branches never read them.
  vi.stubEnv("CMS_GATE_PASSPHRASE", GATE_PASSPHRASE);
  vi.stubEnv("CMS_GATE_SECRET", GATE_SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/**
 * A CMS-host request that has already cleared Layer 1. Every assertion about
 * what the CMS host does *behind* the gate needs one of these — an ungated
 * request never gets that far, which is the point of the gate.
 */
async function cmsReq(path: string, host = "cms.getkickr.com") {
  const cookie = await issueGateCookie(GATE_SECRET, Date.now());
  return new NextRequest(new URL(`https://${host}${path}`), {
    headers: { host, cookie: `${CMS_GATE_COOKIE}=${cookie}` },
  });
}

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

describe("proxy — CMS host (behind Layer 1)", () => {
  it("redirects an unauthenticated visitor to the CMS login with returnTo", async () => {
    const res = await proxy(await cmsReq("/cms"));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(CMS_HOST);
    expect(loc.pathname).toBe("/cms/login");
    expect(loc.searchParams.get("returnTo")).toBe("/cms");
  });

  it("serves the CMS login itself without a session", async () => {
    const res = await proxy(await cmsReq("/cms/login"));
    expect(res.status).toBe(200);
  });

  it("sends marketing paths back to the apex", async () => {
    const res = await proxy(await cmsReq("/facilities"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });

  it("sends portal paths back to the apex", async () => {
    const res = await proxy(await cmsReq("/admin"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });
});

/*
 * Layer 1 — the edge passphrase gate (Appendix A of the isolation spec), which
 * stands in for Vercel Password Protection on the Hobby plan. It sits in front
 * of EVERYTHING on the CMS host, including the CMS login page itself.
 */
describe("proxy — CMS host Layer 1 edge gate", () => {
  function gateReq(path: string, cookie?: string) {
    return new NextRequest(new URL(`https://${CMS_HOST}${path}`), {
      headers: cookie
        ? { host: CMS_HOST, cookie: `${CMS_GATE_COOKIE}=${cookie}` }
        : { host: CMS_HOST },
    });
  }

  function postReq(path: string, passphrase: string) {
    const body = new URLSearchParams({ [CMS_GATE_FIELD]: passphrase });
    return new NextRequest(new URL(`https://${CMS_HOST}${path}`), {
      method: "POST",
      headers: {
        host: CMS_HOST,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    });
  }

  it("serves the passphrase form instead of the CMS when there is no cookie", async () => {
    const res = await proxy(gateReq("/cms"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    await expect(res.text()).resolves.toContain(CMS_GATE_FIELD);
  });

  // The whole point of a layer in FRONT: an ungated request must never reach
  // the session lookup, let alone the application.
  it("does not consult Supabase for an ungated request", async () => {
    await proxy(gateReq("/cms"));
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("gates the CMS login page too — Layer 1 is in front of Layer 2", async () => {
    const res = await proxy(gateReq("/cms/login"));
    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain(CMS_GATE_FIELD);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("never sets a cookie for a wrong passphrase", async () => {
    const res = await proxy(postReq("/cms", "not the passphrase"));
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("does not echo the submitted passphrase back into the page", async () => {
    const secretish = "hunter2-should-not-appear";
    const res = await proxy(postReq("/cms", secretish));
    await expect(res.text()).resolves.not.toContain(secretish);
  });

  it("issues a hardened cookie for the correct passphrase and redirects", async () => {
    const res = await proxy(postReq("/cms/pages", GATE_PASSPHRASE));
    expect(res.status).toBe(303);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/cms/pages");

    const setCookie = res.headers.get("set-cookie")!;
    expect(setCookie).toContain(`${CMS_GATE_COOKIE}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("SameSite=lax");
  });

  it("lets a valid cookie through to the session layer", async () => {
    const cookie = await issueGateCookie(GATE_SECRET, Date.now());
    await proxy(gateReq("/cms", cookie));
    expect(updateSession).toHaveBeenCalled();
  });

  it("rejects a cookie signed with a rotated-away secret", async () => {
    const cookie = await issueGateCookie("the-old-secret", Date.now());
    const res = await proxy(gateReq("/cms", cookie));
    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toContain(CMS_GATE_FIELD);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("rejects an expired cookie", async () => {
    const cookie = await issueGateCookie(GATE_SECRET, Date.now() - 8 * 864e5);
    const res = await proxy(gateReq("/cms", cookie));
    expect(res.status).toBe(200);
    expect(updateSession).not.toHaveBeenCalled();
  });

  // Sliding expiry: using the CMS keeps you signed in to Layer 1.
  it("refreshes the cookie on a gated-through request", async () => {
    const cookie = await issueGateCookie(GATE_SECRET, Date.now());
    const res = await proxy(gateReq("/cms/login", cookie));
    expect(res.headers.get("set-cookie")).toContain(`${CMS_GATE_COOKIE}=`);
  });

  // A CMS project deployed without its env vars must not silently lose Layer 1.
  it("fails closed with 503 when the gate is not configured", async () => {
    vi.stubEnv("CMS_GATE_PASSPHRASE", "");
    vi.stubEnv("CMS_GATE_SECRET", "");
    const res = await proxy(gateReq("/cms"));
    expect(res.status).toBe(503);
    expect(updateSession).not.toHaveBeenCalled();
  });

  it("does not gate the portal or apex hosts", async () => {
    vi.stubEnv("CMS_GATE_PASSPHRASE", "");
    vi.stubEnv("CMS_GATE_SECRET", "");
    expect((await proxy(req("/facilities", APEX_HOST))).status).toBe(200);
    expect((await proxy(req("/admin", PORTAL_HOST))).status).toBe(307);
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
    //
    // Gated, because the off-zone redirect this guards now sits BEHIND Layer 1
    // — an ungated request is answered by the passphrase form and never gets
    // far enough to build a redirect at all.
    const res = await proxy(await cmsReq("/games", "cms."));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("answers the same host with the gate form when ungated — no loop either way", async () => {
    const res = await proxy(req("/games", "cms."));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
