import { describe, it, expect } from "vitest";
import { blockProblems, hasContent } from "./validate";
import { sanitizeBlocks } from "./sanitizeBlocks";
import { BLOCK_REGISTRY } from "./registry";
import { BLOCK_TYPES, type Block } from "./types";

/** Realistic editor states — what an operator's half-filled block looks like. */
const cases: { name: string; block: Block; renderable: boolean }[] = [
  {
    name: "quickAnswer with an answer",
    block: {
      id: "qa1",
      type: "quickAnswer",
      text: "Indoor pickup soccer in Denver runs year-round, most nights from 6pm.",
    },
    renderable: true,
  },
  {
    name: "quickAnswer with only whitespace",
    block: { id: "qa2", type: "quickAnswer", text: "   " },
    renderable: false,
  },
  {
    name: "table with a heading and a row",
    block: {
      id: "dt1",
      type: "dataTable",
      columns: ["Venue", "Nights"],
      rows: [["Wide World of Sports", "Mon–Thu"]],
    },
    renderable: true,
  },
  {
    name: "table whose rows are all blank",
    block: { id: "dt2", type: "dataTable", columns: ["Venue", "Nights"], rows: [["", ""]] },
    renderable: false,
  },
  {
    name: "table with data but no column headings",
    block: { id: "dt3", type: "dataTable", columns: ["", ""], rows: [["Ascent Indoor", "Tue"]] },
    renderable: false,
  },
  {
    name: "steps with a titled step",
    block: {
      id: "st1",
      type: "steps",
      items: [{ title: "Download kickr", text: "It's free on iPhone." }],
    },
    renderable: true,
  },
  {
    name: "steps whose only step has no title",
    block: { id: "st2", type: "steps", items: [{ title: "  ", text: "orphan detail" }] },
    renderable: false,
  },
  {
    name: "stat with a number and a meaning",
    block: { id: "sc1", type: "statCallout", value: "68%", label: "of games are cancelled" },
    renderable: true,
  },
  {
    name: "stat with a number and no meaning",
    block: { id: "sc2", type: "statCallout", value: "68%", label: "  " },
    renderable: false,
  },
  {
    name: "related links with one real link",
    block: {
      id: "rl1",
      type: "relatedLinks",
      links: [{ label: "What indoor soccer costs", href: "/indoor-soccer-cost" }],
    },
    renderable: true,
  },
  {
    name: "related links whose only link has a dead href",
    block: {
      id: "rl2",
      type: "relatedLinks",
      links: [{ label: "Somewhere", href: "javascript:alert(1)" }],
    },
    renderable: false,
  },
  {
    name: "pros and cons with only one side filled in",
    block: { id: "pc1", type: "prosCons", pros: ["Runs year-round"], cons: [] },
    renderable: true,
  },
  {
    name: "pros and cons with only blank lines",
    block: { id: "pc2", type: "prosCons", pros: ["", "  "], cons: [] },
    renderable: false,
  },
  {
    name: "custom HTML with markup",
    block: { id: "ch1", type: "customHtml", html: "<section>Hi</section>", css: "" },
    renderable: true,
  },
  {
    name: "custom HTML that is styles only",
    block: { id: "ch2", type: "customHtml", html: "", css: "h2 { color: red }" },
    renderable: false,
  },
  {
    name: "hero with a heading",
    block: { id: "1", type: "hero", heading: "Play tonight", align: "left" },
    renderable: true,
  },
  {
    name: "hero with a blank heading",
    block: { id: "2", type: "hero", heading: "   ", align: "left" },
    renderable: false,
  },
  {
    name: "hero with a dead CTA (block still renders, button doesn't)",
    block: {
      id: "3",
      type: "hero",
      heading: "Play tonight",
      ctaLabel: "Go",
      ctaHref: "javascript:alert(1)",
      align: "left",
    },
    renderable: true,
  },
  {
    name: "text with words",
    block: { id: "4", type: "richText", html: "<p>Some words.</p>" },
    renderable: true,
  },
  {
    name: "text that is only an empty paragraph",
    block: { id: "5", type: "richText", html: "<p></p>" },
    renderable: false,
  },
  {
    name: "grid with a titled card",
    block: {
      id: "6",
      type: "featureGrid",
      columns: 3,
      items: [{ title: "Games that run", text: "Always." }],
    },
    renderable: true,
  },
  {
    name: "grid whose cards have no titles",
    block: { id: "7", type: "featureGrid", columns: 3, items: [{ title: "", text: "orphan" }] },
    renderable: false,
  },
  {
    name: "image+text with an https image",
    block: {
      id: "8",
      type: "imageText",
      imageUrl: "https://cdn.example.com/a.jpg",
      imagePosition: "left",
      html: "<p>Beside it.</p>",
    },
    renderable: true,
  },
  {
    name: "image+text pointing at a local path",
    block: {
      id: "9",
      type: "imageText",
      imageUrl: "/local.png",
      imagePosition: "left",
      html: "<p>Beside it.</p>",
    },
    renderable: false,
  },
  {
    name: "CTA banner with a working button",
    block: { id: "10", type: "ctaBanner", heading: "Ready?", ctaLabel: "Go", ctaHref: "/games" },
    renderable: true,
  },
  {
    name: "CTA banner with no link",
    block: { id: "11", type: "ctaBanner", heading: "Ready?", ctaLabel: "Go", ctaHref: "" },
    renderable: false,
  },
  {
    name: "FAQ with a full pair",
    block: { id: "12", type: "faq", items: [{ q: "How long?", a: "An hour." }] },
    renderable: true,
  },
  {
    name: "FAQ with a question but no answer",
    block: { id: "13", type: "faq", items: [{ q: "How long?", a: "" }] },
    renderable: false,
  },
];

describe("hasContent", () => {
  it("sees text and images, not empty markup", () => {
    expect(hasContent("<p>hi</p>")).toBe(true);
    expect(hasContent('<img src="https://x/a.jpg">')).toBe(true);
    expect(hasContent("<p></p>")).toBe(false);
    expect(hasContent("   ")).toBe(false);
  });
});

describe("blockProblems", () => {
  for (const { name, block, renderable } of cases) {
    it(`${renderable ? "passes" : "flags"} a ${name}`, () => {
      expect(blockProblems(block).length === 0).toBe(renderable);
    });
  }

  it("phrases problems to complete 'won't be saved until it …'", () => {
    const [problem] = blockProblems({ id: "x", type: "hero", heading: "", align: "left" });
    expect(problem).toBe("has a heading");
  });
});

/*
 * The whole point of validate.ts: what the editor warns about and what the save
 * path drops must never drift apart. If they do, the editor promises to save
 * something the server quietly throws away.
 */
describe("editor warnings agree with the save path", () => {
  for (const { name, block, renderable } of cases) {
    it(`agrees on a ${name}`, () => {
      expect(sanitizeBlocks([block])).toHaveLength(renderable ? 1 : 0);
    });
  }

  it("covers every block type", () => {
    const covered = new Set(cases.map((c) => c.block.type));
    expect([...BLOCK_TYPES].every((type) => covered.has(type))).toBe(true);
  });

  it("agrees on each registry default", () => {
    for (const type of BLOCK_TYPES) {
      const block = BLOCK_REGISTRY[type].defaults();
      const ok = blockProblems(block).length === 0;
      expect(sanitizeBlocks([block])).toHaveLength(ok ? 1 : 0);
    }
  });
});
