import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

// The proxy's only I/O — the Supabase session lookup — is mocked, so these are
// pure routing assertions: no network, no database, no service_role key needed.
const { updateSession } = vi.hoisted(() => ({ updateSession: vi.fn() }));
vi.mock("@/lib/supabase/proxy", () => ({ updateSession }));

import { proxy } from "./proxy";

function req(path: string) {
  return new NextRequest(new URL(`https://app.test${path}`));
}

beforeEach(() => {
  updateSession.mockReset();
  // Default: no session (unauthenticated).
  updateSession.mockResolvedValue({ response: NextResponse.next(), user: null });
});

describe("proxy — /admin auth boundary (A1)", () => {
  it("redirects an unauthenticated visitor from /admin/* to /login with returnTo", async () => {
    const res = await proxy(req("/admin/facilities"));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.pathname).toBe("/login");
    expect(loc.searchParams.get("returnTo")).toBe("/admin/facilities");
  });

  it("also protects the bare /admin route", async () => {
    const res = await proxy(req("/admin"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
  });

  it("lets an authenticated visitor through — no redirect", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "user-1" },
    });
    const res = await proxy(req("/admin"));
    expect(res.status).not.toBe(307);
    expect(res.headers.get("location")).toBeNull();
  });
});
