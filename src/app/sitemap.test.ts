import { describe, it, expect, vi } from "vitest";

// The root sitemap now folds in published CMS pages from the DB; stub that read
// so the test stays deterministic and offline. The static-page assertions below
// then cover exactly the code-defined records.
vi.mock("@/lib/supabase/public", () => ({ publicClient: {} }));
vi.mock("@/lib/db/cms", () => ({
  listPublishedPagesSafe: vi.fn(async () => []),
}));

import sitemap from "./sitemap";
import { staticPages } from "@/content/pages";
import { listPublishedPagesSafe } from "@/lib/db/cms";

describe("root sitemap", () => {
  it("contains exactly the static page records (no CMS pages published)", async () => {
    const entries = await sitemap();
    expect(entries.map((e) => e.url)).toEqual(
      staticPages.map((p) =>
        p.path === "/" ? "https://getkickr.com" : `https://getkickr.com${p.path}`,
      ),
    );
  });

  it("never includes the private /login and /admin routes", async () => {
    const entries = await sitemap();
    for (const entry of entries) {
      expect(entry.url).not.toMatch(/\/(login|admin)(\/|$)/);
    }
  });

  it("stamps lastModified from content data, never build time", async () => {
    const entries = await sitemap();
    for (const [i, entry] of entries.entries()) {
      // A Date instance would mean someone reintroduced new Date() — the bug
      // where every route claimed to change on every build.
      expect(entry.lastModified).toBeTypeOf("string");
      expect(entry.lastModified).toBe(staticPages[i].updated);
    }
  });
});

describe("sitemap: filed CMS pages", () => {
  it("advertises a filed page at its composite path", async () => {
    vi.mocked(listPublishedPagesSafe).mockResolvedValueOnce([
      { slug: "top-level", category: null, noindex: false, title: "T", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "filed", category: "blog", noindex: false, title: "F", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "hidden", category: "blog", noindex: true, title: "H", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain("https://getkickr.com/blog/filed");
  });

  it("still advertises an uncategorised page at the top level", async () => {
    vi.mocked(listPublishedPagesSafe).mockResolvedValueOnce([
      { slug: "top-level", category: null, noindex: false, title: "T", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "filed", category: "blog", noindex: false, title: "F", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "hidden", category: "blog", noindex: true, title: "H", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain("https://getkickr.com/top-level");
  });

  it("drops a noindex page — advertising it is a mixed signal", async () => {
    vi.mocked(listPublishedPagesSafe).mockResolvedValueOnce([
      { slug: "top-level", category: null, noindex: false, title: "T", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "filed", category: "blog", noindex: false, title: "F", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
      { slug: "hidden", category: "blog", noindex: true, title: "H", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
    ]);
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).not.toContain("https://getkickr.com/blog/hidden");
  });
});
