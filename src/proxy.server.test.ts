import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The proxy's only I/O — the Supabase session lookup — is mocked, so these are
// pure routing assertions: no network, no database, no service_role key needed.
const { updateSession } = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/supabase/proxy", () => ({ updateSession }));

import { proxy } from "./proxy";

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
