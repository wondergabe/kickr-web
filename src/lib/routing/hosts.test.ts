import { describe, it, expect } from "vitest";
import { resolveHostRouting, isPortalPath } from "./hosts";

describe("resolveHostRouting", () => {
  it("classifies the portal subdomain and derives its apex", () => {
    expect(resolveHostRouting("portal.getkickr.com")).toEqual({
      mode: "portal",
      apexHost: "getkickr.com",
    });
  });

  it("classifies the bare apex", () => {
    expect(resolveHostRouting("getkickr.com")).toEqual({
      mode: "apex",
      portalHost: "portal.getkickr.com",
    });
  });

  it("treats www as apex, targeting the non-www portal host", () => {
    expect(resolveHostRouting("www.getkickr.com")).toEqual({
      mode: "apex",
      portalHost: "portal.getkickr.com",
    });
  });

  it("ignores port and case in the Host header", () => {
    expect(resolveHostRouting("Portal.GetKickr.com:443")).toEqual({
      mode: "portal",
      apexHost: "getkickr.com",
    });
  });

  it("keeps previews, localhost, and IPs single-host", () => {
    expect(resolveHostRouting("kickr-web-abc123.vercel.app")).toEqual({
      mode: "single",
    });
    expect(resolveHostRouting("localhost:3210")).toEqual({ mode: "single" });
    expect(resolveHostRouting("127.0.0.1:3000")).toEqual({ mode: "single" });
    expect(resolveHostRouting("")).toEqual({ mode: "single" });
  });
});

describe("isPortalPath", () => {
  it("matches the sign-in surfaces and the whole /admin tree", () => {
    expect(isPortalPath("/login")).toBe(true);
    expect(isPortalPath("/signup")).toBe(true);
    expect(isPortalPath("/admin")).toBe(true);
    expect(isPortalPath("/admin/facilities/abc")).toBe(true);
  });

  it("does not match marketing paths", () => {
    expect(isPortalPath("/")).toBe(false);
    expect(isPortalPath("/games")).toBe(false);
    expect(isPortalPath("/resources/pillar/spoke")).toBe(false);
    // guards against a prefix false-positive
    expect(isPortalPath("/administrator")).toBe(false);
    expect(isPortalPath("/loginhelp")).toBe(false);
  });
});
