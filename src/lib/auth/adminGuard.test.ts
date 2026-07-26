import { describe, it, expect } from "vitest";
import {
  isProtectedAdminPath,
  loginRedirectUrl,
  safeReturnTo,
  LOGIN_PATH,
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
