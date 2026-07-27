import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { isValidSlug, isReservedSlug, slugProblem, slugify, RESERVED_SLUGS } from "./slug";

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

/**
 * RESERVED_SLUGS is currently exact, but nothing ties it to the real route
 * tree — it's a hand-maintained comment ("Keep in sync with src/app/*"), not
 * an enforced invariant. Phase 2 raised the stakes: adding a folder like
 * src/app/blog/ later would silently make every CMS page filed under "blog"
 * unreachable (shadowed by the real route, per parsePagePath) AND leave them
 * advertised in the sitemap, with no test failing. This test reads the real
 * src/app directory so a future top-level route folder can't be added
 * without RESERVED_SLUGS learning about it in the same PR.
 */
describe("RESERVED_SLUGS tracks the real src/app route tree", () => {
  it("includes every routable top-level folder under src/app", () => {
    const appDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "app");
    const entries = readdirSync(appDir, { withFileTypes: true });

    const routableFolders = entries
      .filter((entry) => entry.isDirectory()) // ignore non-directory files (page.tsx, sitemap.ts, robots.ts, …)
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith(".")) // ignore dotfolders
      .filter((name) => !(name.startsWith("(") && name.endsWith(")"))) // ignore route groups
      .filter((name) => !(name.startsWith("[") && name.endsWith("]"))); // ignore dynamic segments

    const missing = routableFolders.filter((name) => !RESERVED_SLUGS.has(name));

    expect(
      missing,
      `src/app/${missing[0]}/ is a real route folder that is missing from ` +
        `RESERVED_SLUGS in src/lib/cms/slug.ts — add "${missing[0]}" there, or a ` +
        `CMS page filed under that name would be silently unreachable (shadowed ` +
        `by the real route) while still being advertised in the sitemap.`,
    ).toEqual([]);
  });
});
