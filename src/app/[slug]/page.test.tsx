import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import type { CmsPage } from "@/lib/db/cms";

// This route reads real Supabase env at module scope (see lib/supabase/public);
// stub it out the same way src/app/sitemap.test.ts does so the test stays
// offline and deterministic.
vi.mock("@/lib/supabase/public", () => ({ publicClient: {} }));

const basePage: CmsPage = {
  slug: "guide",
  title: "Guide",
  metaDescription: null,
  ogImageUrl: null,
  bodyHtml: "<p>Hello</p>",
  bodyJson: [],
  status: "published",
  pageType: "page",
  authorName: null,
  canonicalUrl: null,
  noindex: false,
  isTemplate: false,
  templateLabel: null,
  category: null,
  headline: "Guide Headline",
  pageCss: null,
  pageJs: "window.__ran = true;",
  jsonLd: null,
  publishedAt: null,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

vi.mock("@/lib/db/cms", () => ({
  getPageSafe: vi.fn(async () => basePage),
  listPublishedPagesSafe: vi.fn(async () => []),
}));

import CmsStandalonePage, { generateMetadata } from "./page";
import { getPageSafe } from "@/lib/db/cms";

/**
 * Regression test for the ordering bug fixed alongside PageCode/PageScript:
 * `page_js` must render AFTER the page content, not before it, because the
 * inline <script> executes synchronously as the browser parses this
 * server-rendered HTML. See §5/§8 of the code-pages spec and the comment
 * above <PageScript /> in ./page.tsx.
 */
describe("[slug] route — operator script ordering", () => {
  it("renders the operator's page_js after the page content, not before it", async () => {
    const jsx = await CmsStandalonePage({
      params: Promise.resolve({ slug: "guide" }),
    });
    const { container } = render(jsx);

    const heading = container.querySelector("h1");
    expect(heading).toBeTruthy();

    const operatorScript = Array.from(container.querySelectorAll("script")).find(
      (s) => s.getAttribute("type") !== "application/ld+json",
    );
    expect(operatorScript).toBeTruthy();
    expect(operatorScript!.innerHTML).toBe("window.__ran = true;");

    // DOCUMENT_POSITION_FOLLOWING set means `operatorScript` comes after
    // `heading` in document order.
    const position = heading!.compareDocumentPosition(operatorScript!);
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

/**
 * The headline/title split's sole guarantee: `headline` is the on-page <h1>
 * when set, and every page published before the column existed (headline ===
 * null) must still render its <h1> exactly as before — from `title`. Nothing
 * else in the suite asserts this fallback.
 */
describe("[slug] route — headline fallback", () => {
  it("renders title as the h1 when headline is null", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce({ ...basePage, headline: null });

    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: "guide" }) });
    const { container } = render(jsx);

    const heading = container.querySelector("h1");
    expect(heading?.textContent).toBe(basePage.title);
  });

  it("renders a non-null headline as the h1, while title still drives <title>/metadata", async () => {
    const withHeadline: CmsPage = { ...basePage, headline: "On-Page Headline" };

    vi.mocked(getPageSafe).mockResolvedValueOnce(withHeadline);
    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: "guide" }) });
    const { container } = render(jsx);

    const heading = container.querySelector("h1");
    expect(heading?.textContent).toBe("On-Page Headline");
    expect(heading?.textContent).not.toBe(withHeadline.title);

    vi.mocked(getPageSafe).mockResolvedValueOnce(withHeadline);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "guide" }) });
    expect(metadata.title).toBe(withHeadline.title);
  });
});
