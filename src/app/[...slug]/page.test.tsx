import { describe, it, expect, vi, beforeEach } from "vitest";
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

import CmsStandalonePage, { generateMetadata, generateStaticParams } from "./page";
import { getPageSafe, listPublishedPagesSafe } from "@/lib/db/cms";

// `mockResolvedValueOnce` queues implementations that `mockClear()` does NOT
// drain (it only clears call records). Reset before every test so a value
// queued by one test can never leak into the next, and restore the default
// implementation the "operator script ordering" / fallback tests rely on.
beforeEach(() => {
  vi.mocked(getPageSafe).mockReset();
  vi.mocked(getPageSafe).mockImplementation(async () => basePage);
});

/**
 * Regression test for the ordering bug fixed alongside PageCode/PageScript:
 * `page_js` must render AFTER the page content, not before it, because the
 * inline <script> executes synchronously as the browser parses this
 * server-rendered HTML. See §5/§8 of the code-pages spec and the comment
 * above <PageScript /> in ./page.tsx.
 */
describe("[...slug] route — operator script ordering", () => {
  it("renders the operator's page_js after the page content, not before it", async () => {
    const jsx = await CmsStandalonePage({
      params: Promise.resolve({ slug: ["guide"] }),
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
describe("[...slug] route — headline fallback", () => {
  it("renders title as the h1 when headline is null", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce({ ...basePage, headline: null });

    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    const heading = container.querySelector("h1");
    expect(heading?.textContent).toBe(basePage.title);
  });

  it("renders a non-null headline as the h1, while title still drives <title>/metadata", async () => {
    const withHeadline: CmsPage = { ...basePage, headline: "On-Page Headline" };

    vi.mocked(getPageSafe).mockResolvedValueOnce(withHeadline);
    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    const heading = container.querySelector("h1");
    expect(heading?.textContent).toBe("On-Page Headline");
    expect(heading?.textContent).not.toBe(withHeadline.title);

    vi.mocked(getPageSafe).mockResolvedValueOnce(withHeadline);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: ["guide"] }) });
    expect(metadata.title).toBe(withHeadline.title);
  });
});

/**
 * The heading handover: a page whose own markup opens with an <h1> keeps it,
 * and the header drops to breadcrumbs so the document still has exactly one.
 * Pages that don't bring one are unchanged — the header still supplies it.
 */
describe("[...slug] route — who owns the h1", () => {
  const withOwnH1 = (markup: string): CmsPage => ({
    ...basePage,
    bodyJson: [{ id: "c", type: "customHtml", html: markup, css: "", width: "content" }],
  });

  it("renders the operator's h1 and drops the header's, leaving exactly one", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(withOwnH1("<h1>Your first game</h1>"));

    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    const headings = container.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("Your first game");
    expect(container.textContent).not.toContain("Guide Headline");
  });

  it("keeps the breadcrumbs when the header stands down", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(withOwnH1("<h1>Your first game</h1>"));

    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    expect(container.querySelector('nav[aria-label="Breadcrumb"]')).toBeTruthy();
  });

  it("still supplies the h1 for a body that brings none", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(withOwnH1("<h2>Just a section</h2>"));

    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    const headings = container.querySelectorAll("h1");
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toBe("Guide Headline");
  });
});

const filedPage = (over: Partial<CmsPage> = {}): CmsPage => ({
  ...basePage,
  slug: "filed",
  title: "Filed",
  category: "blog",
  ...over,
});

/**
 * Google requires `item` on every `ListItem` in a `BreadcrumbList` except the
 * last, and a missing one on a middle entry can invalidate the whole list.
 * The visible trail's category crumb has no `href` (there's no category index
 * route) — the JSON-LD graph must drop that entry rather than emit it without
 * `item`, while the on-page <Breadcrumbs> trail stays exactly as authored.
 */
describe("[...slug] route — breadcrumb JSON-LD", () => {
  function breadcrumbList(container: HTMLElement) {
    const ldScript = container.querySelector('script[type="application/ld+json"]');
    expect(ldScript).toBeTruthy();
    type BreadcrumbListNode = {
      "@type": string;
      itemListElement: Array<{ position: number; name: string; item?: string }>;
    };
    const data = JSON.parse(ldScript!.innerHTML) as {
      "@graph": Array<{ "@type": string }>;
    };
    const node = data["@graph"].find((n) => n["@type"] === "BreadcrumbList");
    expect(node).toBeTruthy();
    return node as BreadcrumbListNode;
  }

  it("still shows the three-crumb trail on the page for a categorised page", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage());
    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["blog", "filed"] }) });
    const { container } = render(jsx);

    const nav = container.querySelector('nav[aria-label="Breadcrumb"]');
    // Each <li> also holds an aria-hidden "/" separator span; select just the
    // label element (an <a> when linked, a <span> otherwise) to avoid it.
    const labels = Array.from(
      nav?.querySelectorAll("li > a, li > span:not([aria-hidden])") ?? [],
    ).map((el) => el.textContent);
    expect(labels).toEqual(["Home", "Blog", "Filed"]);
  });

  it("emits a two-entry, fully item-complete BreadcrumbList for a categorised page", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage());
    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["blog", "filed"] }) });
    const { container } = render(jsx);

    const { itemListElement } = breadcrumbList(container);
    expect(itemListElement).toHaveLength(2);
    for (const entry of itemListElement) {
      expect(entry.item).toBeTruthy();
    }
    expect(itemListElement[0]).toMatchObject({
      position: 1,
      name: "Home",
      item: "https://getkickr.com",
    });
    expect(itemListElement[1]).toMatchObject({
      position: 2,
      name: "Filed",
      item: "https://getkickr.com/blog/filed",
    });
  });

  it("leaves an uncategorised page's BreadcrumbList unchanged", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(basePage);
    const jsx = await CmsStandalonePage({ params: Promise.resolve({ slug: ["guide"] }) });
    const { container } = render(jsx);

    const { itemListElement } = breadcrumbList(container);
    expect(itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://getkickr.com" },
      { "@type": "ListItem", position: 2, name: "Guide" },
    ]);
  });
});

describe("generateStaticParams", () => {
  it("emits one segment for an uncategorised page and two for a filed one", async () => {
    vi.mocked(listPublishedPagesSafe).mockResolvedValueOnce([
      {
        slug: "top-level",
        category: null,
        noindex: false,
        title: "T",
        status: "published",
        publishedAt: null,
        updatedAt: "2026-01-01",
      },
      {
        slug: "filed",
        category: "blog",
        noindex: false,
        title: "F",
        status: "published",
        publishedAt: null,
        updatedAt: "2026-01-01",
      },
    ]);

    expect(await generateStaticParams()).toEqual([
      { slug: ["top-level"] },
      { slug: ["blog", "filed"] },
    ]);
  });
});

describe("route resolution", () => {
  it("serves a filed page at its category path", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage());
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["blog", "filed"] }) });
    expect(meta.alternates?.canonical).toBe("/blog/filed");
  });

  // The duplicate-content guard.
  it("does not serve a filed page at the top level", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage());
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["filed"] }) });
    expect(meta).toEqual({});
  });

  // The property the whole plan protects.
  it("still serves an uncategorised page at its top-level URL", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage({ slug: "how-it-works", category: null }));
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["how-it-works"] }) });
    expect(meta.alternates?.canonical).toBe("/how-it-works");
  });

  it("does not serve an uncategorised page under a category", async () => {
    vi.mocked(getPageSafe).mockResolvedValueOnce(filedPage({ slug: "how-it-works", category: null }));
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["blog", "how-it-works"] }) });
    expect(meta).toEqual({});
  });

  // The pre-DB guard: no Supabase round trip for junk traffic.
  it.each([
    [["blog", "2026", "post"]],
    [["wp-admin", "setup-config.php"]],
    [["resources", "anything"]],
    [["facilities"]],
  ])("rejects %j without touching the database", async (segments) => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: segments }) });
    expect(meta).toEqual({});
    expect(getPageSafe).not.toHaveBeenCalled();
  });
});
