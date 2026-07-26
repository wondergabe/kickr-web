import { describe, it, expect } from "vitest";
import { runSeoChecks, type SeoInput } from "./checks";
import type { Block } from "@/lib/cms/blocks/types";

const clean: SeoInput = {
  title: "Indoor pickup soccer in Denver: where to play",
  metaDescription:
    "A guide to indoor pickup soccer in Denver — where games run, what they cost, and how to get on a roster this week.",
  ogImageUrl: "https://getkickr.com/og.png",
  blocks: [
    { id: "a", type: "quickAnswer", text: "Indoor pickup soccer in Denver runs year-round." },
    { id: "b", type: "richText", html: `<p>${"word ".repeat(320)}</p>` },
    {
      id: "c",
      type: "relatedLinks",
      heading: "More guides",
      links: [
        { label: "What it costs", href: "/cost" },
        { label: "How it works", href: "/how-it-works" },
      ],
    },
  ] as Block[],
};

const ids = (input: SeoInput) => runSeoChecks(input).map((c) => c.id);

describe("runSeoChecks", () => {
  it("is silent on a clean page", () => {
    expect(runSeoChecks(clean)).toEqual([]);
  });

  it("flags a custom-html h1 as an error", () => {
    const out = runSeoChecks({
      ...clean,
      blocks: [
        ...clean.blocks,
        { id: "x", type: "customHtml", html: "<h1>Nope</h1>", css: "" },
      ] as Block[],
    });
    const h1 = out.find((c) => c.id === "single-h1");
    expect(h1?.severity).toBe("error");
  });

  it("warns when quickAnswer is not first", () => {
    const reordered = [clean.blocks[1], clean.blocks[0], clean.blocks[2]] as Block[];
    expect(ids({ ...clean, blocks: reordered })).toContain("quick-answer-first");
  });

  it("warns on a thin page", () => {
    expect(ids({ ...clean, blocks: [clean.blocks[0]] as Block[] })).toContain("thin-content");
  });

  it("warns on a short meta description and a long title", () => {
    const out = ids({ ...clean, metaDescription: "Too short.", title: "x".repeat(80) });
    expect(out).toContain("meta-description-length");
    expect(out).toContain("title-length");
  });

  it("warns when an image has no alt text", () => {
    const out = ids({
      ...clean,
      blocks: [
        ...clean.blocks,
        { id: "i", type: "customHtml", html: '<img src="https://x/y.png">', css: "" },
      ] as Block[],
    });
    expect(out).toContain("image-alt");
  });

  it("warns when there are fewer than two internal links", () => {
    const out = ids({ ...clean, blocks: [clean.blocks[0], clean.blocks[1]] as Block[] });
    expect(out).toContain("internal-links");
  });

  it("counts a table's cells and a steps list as body copy", () => {
    // Word count reads what an extractor sees, which is not only prose blocks.
    const out = ids({
      ...clean,
      blocks: [
        clean.blocks[0],
        {
          id: "t",
          type: "dataTable",
          columns: ["Venue", "Nights"],
          rows: Array.from({ length: 40 }, (_, i) => [`Venue ${i} name here`, "Mon Tue Wed Thu"]),
        },
        clean.blocks[2],
      ] as Block[],
    });
    expect(out).not.toContain("thin-content");
  });

  it("counts internal links written inside rich text", () => {
    const out = ids({
      ...clean,
      blocks: [
        clean.blocks[0],
        {
          id: "r",
          type: "richText",
          html: `<p>${"word ".repeat(320)}<a href="/a">a</a><a href="/b">b</a></p>`,
        },
      ] as Block[],
    });
    expect(out).not.toContain("internal-links");
  });
});

describe("runSeoChecks — operator JSON-LD", () => {
  const base = {
    title: "A title long enough to clear the length advice here",
    metaDescription:
      "A meta description comfortably inside the 70-160 window that the panel asks for, so it does not warn.",
    ogImageUrl: "https://example.com/a.png",
    blocks: [],
  };

  // The route always emits WebPage and BreadcrumbList; a second one is almost
  // always a paste mistake. A warning, not a block — there are legitimate uses.
  it("warns when operator JSON-LD repeats a type the route already emits", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["WebPage"] });
    const dup = checks.find((c) => c.id === "jsonld-duplicate");
    expect(dup).toBeDefined();
    expect(dup!.severity).toBe("warning");
    expect(dup!.message).toContain("WebPage");
  });

  it("says nothing for a type the route does not emit", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["HowTo"] });
    expect(checks.find((c) => c.id === "jsonld-duplicate")).toBeUndefined();
  });

  it("says nothing when there is no operator JSON-LD", () => {
    expect(runSeoChecks(base).find((c) => c.id === "jsonld-duplicate")).toBeUndefined();
  });

  // The single-h1 rule must stay the only thing that can block a publish.
  it("never raises an error severity", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["WebPage", "BreadcrumbList"] });
    expect(checks.filter((c) => c.severity === "error")).toHaveLength(0);
  });
});
