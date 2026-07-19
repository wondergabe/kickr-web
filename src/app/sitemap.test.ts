import { describe, it, expect } from "vitest";
import sitemap from "./sitemap";
import { staticPages } from "@/content/pages";

describe("root sitemap", () => {
  const entries = sitemap();

  it("contains exactly the static page records", () => {
    expect(entries.map((e) => e.url)).toEqual(
      staticPages.map((p) =>
        p.path === "/" ? "https://getkickr.com" : `https://getkickr.com${p.path}`,
      ),
    );
  });

  it("never includes the private /login and /admin routes", () => {
    for (const entry of entries) {
      expect(entry.url).not.toMatch(/\/(login|admin)(\/|$)/);
    }
  });

  it("stamps lastModified from content data, never build time", () => {
    for (const [i, entry] of entries.entries()) {
      // A Date instance would mean someone reintroduced new Date() — the bug
      // where every route claimed to change on every build.
      expect(entry.lastModified).toBeTypeOf("string");
      expect(entry.lastModified).toBe(staticPages[i].updated);
    }
  });
});
