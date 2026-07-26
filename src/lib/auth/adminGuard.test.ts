import { describe, it, expect } from "vitest";
import {
  isProtectedAdminPath,
  loginRedirectUrl,
  safeReturnTo,
  safeCmsReturnTo,
  LOGIN_PATH,
  DEFAULT_POST_LOGIN_PATH,
  DEFAULT_CMS_PATH,
  CMS_LOGIN_PATH,
} from "./adminGuard";

describe("isProtectedAdminPath (A1)", () => {
  it("protects /admin and every nested route", () => {
    expect(isProtectedAdminPath("/admin")).toBe(true);
    expect(isProtectedAdminPath("/admin/")).toBe(true);
    expect(isProtectedAdminPath("/admin/facilities/123")).toBe(true);
  });

  it("leaves public routes alone (and doesn't over-match)", () => {
    expect(isProtectedAdminPath("/")).toBe(false);
    expect(isProtectedAdminPath("/facilities")).toBe(false);
    expect(isProtectedAdminPath("/login")).toBe(false);
    // Must not treat a lookalike prefix as the admin boundary.
    expect(isProtectedAdminPath("/administrator")).toBe(false);
  });
});

describe("loginRedirectUrl (A1 — returnTo preserved)", () => {
  it("points at /login and preserves the attempted path", () => {
    const url = loginRedirectUrl(
      "/admin/facilities",
      new URL("https://app.test/admin/facilities"),
    );
    expect(url.pathname).toBe(LOGIN_PATH);
    expect(url.searchParams.get("returnTo")).toBe("/admin/facilities");
  });
});

describe("safeReturnTo — open-redirect guard", () => {
  it("keeps a same-site absolute path", () => {
    expect(safeReturnTo("/admin/facilities")).toBe("/admin/facilities");
    expect(safeReturnTo("/admin/facilities?tab=teams#members")).toBe(
      "/admin/facilities?tab=teams#members",
    );
  });

  it("rejects off-site and protocol-relative targets", () => {
    expect(safeReturnTo("https://evil.example")).toBe("/admin");
    expect(safeReturnTo("//evil.example")).toBe("/admin");
    expect(safeReturnTo("/\\evil.example")).toBe("/admin");
    expect(safeReturnTo("/%5Cevil.example")).toBe("/admin");
    expect(safeReturnTo("/%2Fevil.example")).toBe("/admin");
    expect(safeReturnTo("/admin\r\nLocation: https://evil.example")).toBe(
      "/admin",
    );
    expect(safeReturnTo("javascript:alert(1)")).toBe("/admin");
  });

  it("falls back to /admin for empty/missing values", () => {
    expect(safeReturnTo("")).toBe("/admin");
    expect(safeReturnTo(undefined)).toBe("/admin");
    expect(safeReturnTo(null)).toBe("/admin");
  });
});

// Shared adversarial fixture for both safe*ReturnTo variants (Fix 1 + Fix 5).
// "/admin/facilities" is the one genuine internal path in this list, and it's
// only genuine relative to the portal's own zone — safeCmsReturnTo rejects it
// too, since /admin isn't part of the CMS zone (Fix 4).
//
// The control-character rows (second security pass, Fix 1) exist because the
// WHATWG URL parser strips ASCII tab/LF/CR from a path *after* the
// isSafeInternalPath check runs, so a value that looks like a same-site
// single-segment path here — e.g. "/\t/evil.com" — resolves post-parse to
// "//evil.com", a protocol-relative open redirect. The dot-segment rows
// (second pass, Fix 2) exist because "/cms/../../evil.com" passes the CMS
// zone check as written, then normalizes to "/evil.com" once a browser
// resolves it — same-origin, not an open redirect, but it defeats the
// zone check's purpose.
const ADVERSARIAL_RETURN_TO_VALUES: Array<[string, string | null | undefined]> = [
  ["null", null],
  ["undefined", undefined],
  ["empty string", ""],
  ["//evil.com (protocol-relative)", "//evil.com"],
  ["/\\evil.com (backslash open redirect)", "/\\evil.com"],
  ["/\\\\evil.com (double backslash)", "/\\\\evil.com"],
  ["https://evil.com (absolute URL)", "https://evil.com"],
  ["\\\\evil.com (no leading slash)", "\\\\evil.com"],
  ["/\t/evil.com (tab-smuggled open redirect)", "/\t/evil.com"],
  ["/\n/evil.com (LF-smuggled open redirect)", "/\n/evil.com"],
  ["/\r/evil.com (CR-smuggled open redirect)", "/\r/evil.com"],
  ["/\t//evil.com (tab + double slash)", "/\t//evil.com"],
  ["/cms/../../evil.com (dot-segment zone escape)", "/cms/../../evil.com"],
  [
    "/cms/%2e%2e/%2e%2e/evil.com (percent-encoded dot-segment)",
    "/cms/%2e%2e/%2e%2e/evil.com",
  ],
];

// The portal's own origin, used to resolve each fallback the way a browser
// actually would — a string-only comparison would not have caught the
// control-character bug, since "/admin" *looks* safe as a bare string even
// when the predicate that produced it was fooled.
const PORTAL_ORIGIN = "https://portal.getkickr.com";

describe("safeReturnTo — backslash open-redirect guard (Fix 1)", () => {
  it("keeps the genuine internal path", () => {
    expect(safeReturnTo("/admin/facilities")).toBe("/admin/facilities");
  });

  it.each(ADVERSARIAL_RETURN_TO_VALUES)(
    "falls back to /admin for %s",
    (_label, value) => {
      const resolved = safeReturnTo(value);
      expect(resolved).toBe(DEFAULT_POST_LOGIN_PATH);
      expect(new URL(resolved, PORTAL_ORIGIN).origin).toBe(PORTAL_ORIGIN);
    },
  );

  it("rejects a same-site path smuggling a backslash later in the string", () => {
    // Not just a prefix check: WHATWG URL treats \ as / anywhere for special
    // schemes, so a backslash mid-path is just as unsafe as one up front.
    expect(safeReturnTo("/admin/\\evil.com")).toBe(DEFAULT_POST_LOGIN_PATH);
  });
});

describe("safeCmsReturnTo — open-redirect + CMS-zone guard (Fix 1, Fix 4, Fix 5)", () => {
  it("keeps a genuine CMS-zone path", () => {
    expect(safeCmsReturnTo("/cms/new")).toBe("/cms/new");
    expect(safeCmsReturnTo("/cms")).toBe("/cms");
    expect(safeCmsReturnTo("/seo")).toBe("/seo");
  });

  it.each(ADVERSARIAL_RETURN_TO_VALUES)(
    "falls back to /cms for %s",
    (_label, value) => {
      const resolved = safeCmsReturnTo(value);
      expect(resolved).toBe(DEFAULT_CMS_PATH);
      expect(new URL(resolved, PORTAL_ORIGIN).origin).toBe(PORTAL_ORIGIN);
    },
  );

  it("falls back to /cms for a same-site path outside the CMS zone (Fix 4)", () => {
    expect(safeCmsReturnTo("/admin")).toBe(DEFAULT_CMS_PATH);
    expect(safeCmsReturnTo("/admin/facilities")).toBe(DEFAULT_CMS_PATH);
    expect(safeCmsReturnTo("/login")).toBe(DEFAULT_CMS_PATH);
  });

  it("falls back to /cms rather than dead-ending back on the login form (Fix 4)", () => {
    expect(safeCmsReturnTo(CMS_LOGIN_PATH)).toBe(DEFAULT_CMS_PATH);
    expect(safeCmsReturnTo("/cms/login")).toBe(DEFAULT_CMS_PATH);
  });

  it("rejects a dot-segment that would escape the CMS zone once resolved (Fix 2)", () => {
    // "/cms/../admin" passes isCmsPath as a raw string (it starts with
    // "/cms/") but a browser normalizes it to "/admin" — same-origin, so
    // not an open redirect, but it defeats the zone check's purpose.
    expect(safeCmsReturnTo("/cms/../admin")).toBe(DEFAULT_CMS_PATH);
    expect(safeCmsReturnTo("/cms/%2e%2e/admin")).toBe(DEFAULT_CMS_PATH);
  });
});
