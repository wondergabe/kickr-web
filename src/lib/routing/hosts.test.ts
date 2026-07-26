import { describe, it, expect } from "vitest";
import { resolveHostRouting, isPortalPath, isCmsPath } from "./hosts";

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

describe("resolveHostRouting — CMS host", () => {
  it("classifies the cms subdomain and derives its apex", () => {
    expect(resolveHostRouting("cms.getkickr.com")).toEqual({
      mode: "cms",
      apexHost: "getkickr.com",
    });
  });

  it("ignores port and case", () => {
    expect(resolveHostRouting("CMS.GetKickr.com:443")).toEqual({
      mode: "cms",
      apexHost: "getkickr.com",
    });
  });

  it("does not match the prefix inside a longer label", () => {
    expect(resolveHostRouting("notcms.getkickr.com")).toEqual({
      mode: "apex",
      portalHost: "portal.notcms.getkickr.com",
    });
  });

  it("keeps cms previews single-host", () => {
    expect(resolveHostRouting("cms.localhost:3210")).toEqual({ mode: "single" });
  });
});

describe("isCmsPath", () => {
  it("matches the CMS and SEO trees and the CMS login", () => {
    expect(isCmsPath("/cms")).toBe(true);
    expect(isCmsPath("/cms/some-slug")).toBe(true);
    expect(isCmsPath("/cms/login")).toBe(true);
    expect(isCmsPath("/seo")).toBe(true);
  });

  it("does not match portal or marketing paths", () => {
    expect(isCmsPath("/admin")).toBe(false);
    expect(isCmsPath("/admin/cms")).toBe(false);
    expect(isCmsPath("/login")).toBe(false);
    expect(isCmsPath("/facilities")).toBe(false);
    expect(isCmsPath("/")).toBe(false);
    // guards against a prefix false-positive
    expect(isCmsPath("/cmsfoo")).toBe(false);
    expect(isCmsPath("/seodata")).toBe(false);
  });
});
