import { describe, it, expect } from "vitest";
import { parsePagePath, cmsPagePath, categoryLabel } from "./path";
import { categoryProblem } from "./slug";

describe("parsePagePath", () => {
  it("reads a single segment as an uncategorised page", () => {
    expect(parsePagePath(["how-it-works"])).toEqual({
      category: null,
      slug: "how-it-works",
    });
  });

  it("reads two segments as category + slug", () => {
    expect(parsePagePath(["blog", "how-to-run-pickup"])).toEqual({
      category: "blog",
      slug: "how-to-run-pickup",
    });
  });

  it("rejects three or more segments", () => {
    expect(parsePagePath(["blog", "2026", "how-to"])).toBeNull();
  });

  it("rejects an empty path", () => {
    expect(parsePagePath([])).toBeNull();
  });

  // The whole point of the pre-DB guard: junk never reaches Supabase.
  it.each([
    ["wp-admin", "setup-config.php"],
    ["Blog", "how-to"],
    ["blog", "How-To"],
    ["blog", "a_b"],
    ["blog", ""],
    ["", "how-to"],
  ])("rejects a segment that isn't kebab-case: /%s/%s", (a, b) => {
    expect(parsePagePath([a, b])).toBeNull();
  });

  it("rejects a reserved top-level slug", () => {
    expect(parsePagePath(["facilities"])).toBeNull();
  });

  // The collision that silently breaks a live SEO surface.
  it("rejects `resources` as a category", () => {
    expect(parsePagePath(["resources", "anything"])).toBeNull();
  });

  it.each(["cms", "seo", "admin", "api"])(
    "rejects `%s` as a category",
    (category) => {
      expect(parsePagePath([category, "anything"])).toBeNull();
    },
  );

  // A reserved name is only dangerous in the FIRST segment — /blog/games
  // shadows nothing, because /games is matched by its own route first.
  it("allows a reserved name as the slug under a category", () => {
    expect(parsePagePath(["blog", "games"])).toEqual({
      category: "blog",
      slug: "games",
    });
  });
});

describe("cmsPagePath", () => {
  it("keeps an uncategorised page at the top level", () => {
    expect(cmsPagePath(null, "how-it-works")).toBe("/how-it-works");
  });

  it("prefixes a categorised page", () => {
    expect(cmsPagePath("blog", "how-to")).toBe("/blog/how-to");
  });

  // Empty string is what an untouched form field sends; it must mean "none",
  // not a leading double slash.
  it("treats an empty category as no category", () => {
    expect(cmsPagePath("", "how-to")).toBe("/how-to");
  });
});

describe("categoryLabel", () => {
  it("title-cases a single word", () => {
    expect(categoryLabel("blog")).toBe("Blog");
  });

  it("title-cases each word of a kebab name", () => {
    expect(categoryLabel("how-to")).toBe("How To");
  });
});

describe("categoryProblem", () => {
  it("accepts an empty category — a page need not have one", () => {
    expect(categoryProblem("")).toBeNull();
  });

  it("accepts a plain kebab category", () => {
    expect(categoryProblem("blog")).toBeNull();
  });

  it("rejects a bad pattern", () => {
    expect(categoryProblem("Blog Posts")).toMatch(/lowercase/i);
  });

  it("rejects a reserved category by name", () => {
    expect(categoryProblem("resources")).toMatch(/reserved/i);
  });
});
