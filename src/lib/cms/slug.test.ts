import { describe, it, expect } from "vitest";
import { isValidSlug, isReservedSlug, slugProblem, slugify } from "./slug";

describe("isValidSlug", () => {
  it("accepts lowercase-kebab-case", () => {
    expect(isValidSlug("how-it-works")).toBe(true);
    expect(isValidSlug("about")).toBe(true);
    expect(isValidSlug("coaches-2025")).toBe(true);
  });
  it("rejects uppercase, spaces, underscores, and edge hyphens", () => {
    expect(isValidSlug("How-It-Works")).toBe(false);
    expect(isValidSlug("how it works")).toBe(false);
    expect(isValidSlug("how_it_works")).toBe(false);
    expect(isValidSlug("-about")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });
});

describe("isReservedSlug", () => {
  it("flags existing top-level routes and framework names", () => {
    for (const s of ["admin", "facilities", "games", "resources", "login", "sitemap", "_next"]) {
      expect(isReservedSlug(s)).toBe(true);
    }
  });
  it("allows a normal new page slug", () => {
    expect(isReservedSlug("how-it-works")).toBe(false);
  });
});

describe("slugProblem", () => {
  it("returns null for a valid, non-reserved slug", () => {
    expect(slugProblem("how-it-works")).toBeNull();
  });
  it("explains an invalid slug", () => {
    expect(slugProblem("How It Works")).toMatch(/lowercase/i);
  });
  it("explains a reserved slug", () => {
    expect(slugProblem("games")).toMatch(/reserved/i);
  });
  it("prompts for an empty slug", () => {
    expect(slugProblem("")).toMatch(/enter a slug/i);
  });
});

describe("slugify", () => {
  it("turns a title into a clean slug", () => {
    expect(slugify("How It Works!")).toBe("how-it-works");
    expect(slugify("  Coaches & Clinics  ")).toBe("coaches-clinics");
  });
});
