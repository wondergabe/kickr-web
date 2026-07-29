import { describe, it, expect } from "vitest";
import {
  sanitizeBlocks,
  parseAndSanitizeBlocks,
  parseBlocksAsAuthored,
} from "./sanitizeBlocks";
import { safeHref, safeImageUrl } from "./validate";

describe("safeHref", () => {
  it("keeps internal paths, http(s) URLs and mailto:", () => {
    expect(safeHref("/games")).toBe("/games");
    expect(safeHref("https://getkickr.com")).toBe("https://getkickr.com");
    expect(safeHref("mailto:hi@getkickr.com")).toBe("mailto:hi@getkickr.com");
  });

  it("rejects script, data and protocol-relative hrefs", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,<script>")).toBeNull();
    expect(safeHref("//evil.example.com")).toBeNull();
    expect(safeHref("")).toBeNull();
    expect(safeHref(42)).toBeNull();
  });
});

describe("safeImageUrl", () => {
  it("requires http(s) — a path or a data: payload is not an image source", () => {
    expect(safeImageUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(safeImageUrl("/local.png")).toBeNull();
    expect(safeImageUrl("data:image/svg+xml,<svg onload=alert(1)>")).toBeNull();
  });
});

describe("sanitizeBlocks", () => {
  it("returns an empty body for anything that is not an array", () => {
    expect(sanitizeBlocks(null)).toEqual([]);
    expect(sanitizeBlocks({ type: "hero" })).toEqual([]);
    expect(sanitizeBlocks("[]")).toEqual([]);
  });

  it("drops unknown block types and keeps the valid ones", () => {
    const out = sanitizeBlocks([
      { id: "a", type: "carousel", slides: 3 },
      { id: "b", type: "hero", heading: "Play tonight", align: "left" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: "b", type: "hero", heading: "Play tonight" });
  });

  it("strips scripts and disallowed markup from rich text", () => {
    const out = sanitizeBlocks([
      {
        id: "r",
        type: "richText",
        html: '<p onclick="steal()">Hi</p><script>alert(1)</script><iframe src="x"></iframe>',
      },
    ]);
    expect(out).toHaveLength(1);
    const html = (out[0] as { html: string }).html;
    expect(html).toContain("Hi");
    expect(html).not.toContain("script");
    expect(html).not.toContain("iframe");
    expect(html).not.toContain("onclick");
  });

  it("drops a rich-text block with no actual content", () => {
    expect(sanitizeBlocks([{ id: "r", type: "richText", html: "<p></p>" }])).toEqual([]);
    expect(sanitizeBlocks([{ id: "r", type: "richText", html: "   " }])).toEqual([]);
  });

  it("keeps a rich-text block that is only an image", () => {
    const out = sanitizeBlocks([
      { id: "r", type: "richText", html: '<img src="https://cdn.example.com/a.jpg" alt="a">' },
    ]);
    expect(out).toHaveLength(1);
  });

  it("strips tags out of plain-text fields", () => {
    const out = sanitizeBlocks([
      {
        id: "h",
        type: "hero",
        heading: "<b>Play</b> tonight",
        subheading: "<script>alert(1)</script>Games that run",
        align: "center",
      },
    ]);
    expect(out[0]).toMatchObject({
      heading: "Play tonight",
      subheading: "alert(1) Games that run",
      align: "center",
    });
  });

  it("drops a CTA whose href is unsafe, keeping the rest of the block", () => {
    const out = sanitizeBlocks([
      {
        id: "h",
        type: "hero",
        heading: "Play tonight",
        ctaLabel: "Click me",
        ctaHref: "javascript:alert(1)",
        align: "left",
      },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).not.toHaveProperty("ctaHref");
    expect(out[0]).not.toHaveProperty("ctaLabel");
  });

  it("drops blocks that would render as an empty band", () => {
    expect(sanitizeBlocks([{ id: "h", type: "hero", heading: "  ", align: "left" }])).toEqual([]);
    expect(sanitizeBlocks([{ id: "f", type: "featureGrid", columns: 3, items: [] }])).toEqual([]);
    expect(sanitizeBlocks([{ id: "q", type: "faq", items: [{ q: "Only a question", a: "" }] }])).toEqual([]);
    // A CTA banner without a working button has nothing to say.
    expect(
      sanitizeBlocks([{ id: "c", type: "ctaBanner", heading: "Ready?", ctaLabel: "Go", ctaHref: "" }]),
    ).toEqual([]);
    // image+text with no usable image is just text in the wrong block.
    expect(
      sanitizeBlocks([{ id: "i", type: "imageText", imageUrl: "/nope.png", html: "<p>x</p>" }]),
    ).toEqual([]);
  });

  it("normalizes enum-ish fields to their allowed values", () => {
    const [grid] = sanitizeBlocks([
      { id: "f", type: "featureGrid", columns: 7, items: [{ title: "One", text: "x" }] },
    ]);
    expect(grid).toMatchObject({ columns: 3 });

    const [img] = sanitizeBlocks([
      {
        id: "i",
        type: "imageText",
        imageUrl: "https://cdn.example.com/a.jpg",
        imagePosition: "diagonal",
        html: "<p>x</p>",
      },
    ]);
    expect(img).toMatchObject({ imagePosition: "left" });

    // Full-bleed is one deliberate opt-in; a legacy row with no width at all
    // has to land on the rail, not edge to edge.
    const [full] = sanitizeBlocks([
      { id: "c", type: "customHtml", html: "<p>x</p>", css: "", width: "full" },
    ]);
    expect(full).toMatchObject({ width: "full" });

    const [legacy] = sanitizeBlocks([{ id: "c", type: "customHtml", html: "<p>x</p>", css: "" }]);
    expect(legacy).toMatchObject({ width: "content" });

    const [nonsense] = sanitizeBlocks([
      { id: "c", type: "customHtml", html: "<p>x</p>", css: "", width: "gigantic" },
    ]);
    expect(nonsense).toMatchObject({ width: "content" });
  });

  it("drops feature items with no title but keeps their siblings", () => {
    const [grid] = sanitizeBlocks([
      {
        id: "f",
        type: "featureGrid",
        columns: 2,
        items: [{ title: "", text: "orphan" }, { title: "Real", text: "kept" }],
      },
    ]);
    expect((grid as { items: unknown[] }).items).toHaveLength(1);
  });

  it("gives a block without an id a fresh one", () => {
    const [block] = sanitizeBlocks([{ type: "hero", heading: "No id", align: "left" }]);
    expect(block.id).toBeTruthy();
  });

  it("caps a runaway body", () => {
    const many = Array.from({ length: 200 }, (_, i) => ({
      id: `h${i}`,
      type: "hero",
      heading: "x",
      align: "left",
    }));
    expect(sanitizeBlocks(many)).toHaveLength(60);
  });
});

describe("parseAndSanitizeBlocks", () => {
  it("parses the editor's JSON field", () => {
    const out = parseAndSanitizeBlocks(
      JSON.stringify([{ id: "h", type: "hero", heading: "Play", align: "left" }]),
    );
    expect(out).toHaveLength(1);
  });

  it("treats malformed or missing JSON as an empty page", () => {
    expect(parseAndSanitizeBlocks("{not json")).toEqual([]);
    expect(parseAndSanitizeBlocks("")).toEqual([]);
  });
});

describe("parseBlocksAsAuthored", () => {
  const withHtml = (html: string) =>
    JSON.stringify([{ id: "c", type: "customHtml", html, css: "" }]);

  // The pair the publish gate depends on: the checks judge what the operator
  // actually typed, and the row only ever stores the sanitized version. If
  // these two ever agree, one of them is wrong.
  it("keeps Custom HTML exactly as typed, so the checks can judge it", () => {
    const [block] = parseBlocksAsAuthored(withHtml("<script>evil()</script><p>Body.</p>"));
    expect(block).toMatchObject({ type: "customHtml" });
    expect((block as { html: string }).html).toContain("<script>");
  });

  it("is the only variant that does — parseAndSanitizeBlocks still strips it", () => {
    const [block] = parseAndSanitizeBlocks(withHtml("<script>evil()</script><p>Body.</p>"));
    expect((block as { html: string }).html).not.toContain("<script>");
  });

  // An <h1> is not in that set: the operator's markup is allowed to carry the
  // page heading, and CmsPageHeader stands down when it does.
  it("stores an authored <h1> rather than stripping it", () => {
    const [block] = parseAndSanitizeBlocks(withHtml("<h1>Heading</h1><p>Body.</p>"));
    expect((block as { html: string }).html).toContain("<h1>");
  });

  it("sanitizes every block, not just the first (map's index is not the mode)", () => {
    const out = parseAndSanitizeBlocks(
      JSON.stringify([
        { id: "a", type: "customHtml", html: "<p>One.</p>", css: "" },
        { id: "b", type: "customHtml", html: "<script>two()</script><p>Body.</p>", css: "" },
      ]),
    );
    expect(out).toHaveLength(2);
    expect((out[1] as { html: string }).html).not.toContain("<script>");
  });

  it("treats malformed or missing JSON as an empty page", () => {
    expect(parseBlocksAsAuthored("{not json")).toEqual([]);
    expect(parseBlocksAsAuthored("")).toEqual([]);
  });
});
