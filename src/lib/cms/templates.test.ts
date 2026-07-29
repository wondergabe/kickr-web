import { describe, it, expect } from "vitest";
import { seedBlocksFromTemplate, DEFAULT_TEMPLATE_SLUG } from "./templates";
import { isValidSlug } from "./slug";
import type { Block, CustomHtmlBlock } from "./blocks/types";

const template: Block[] = [
  { id: "tpl-header", type: "customHtml", html: "<div>header</div>", css: "" },
  { id: "tpl-body", type: "customHtml", html: "<div>body</div>", css: "" },
  { id: "tpl-footer", type: "customHtml", html: "<div>footer</div>", css: "" },
];

describe("seedBlocksFromTemplate", () => {
  it("keeps every block, in order, with its content intact", () => {
    const seeded = seedBlocksFromTemplate(template);
    expect(seeded).toHaveLength(3);
    expect(seeded.map((b) => (b as CustomHtmlBlock).html)).toEqual([
      "<div>header</div>",
      "<div>body</div>",
      "<div>footer</div>",
    ]);
  });

  it("gives every block a fresh id", () => {
    const seeded = seedBlocksFromTemplate(template);
    const ids = seeded.map((b) => b.id);
    expect(ids).not.toContain("tpl-header");
    expect(new Set(ids).size).toBe(3);
  });

  it("hands two new pages disjoint ids", () => {
    const a = seedBlocksFromTemplate(template).map((b) => b.id);
    const b = seedBlocksFromTemplate(template).map((x) => x.id);
    expect(a.some((id) => b.includes(id))).toBe(false);
  });

  it("does not mutate the template it was given", () => {
    seedBlocksFromTemplate(template);
    expect(template[0].id).toBe("tpl-header");
  });

  it("returns nothing for an emptied template", () => {
    expect(seedBlocksFromTemplate([])).toEqual([]);
  });
});

describe("DEFAULT_TEMPLATE_SLUG", () => {
  it("is a slug the CMS would accept", () => {
    expect(isValidSlug(DEFAULT_TEMPLATE_SLUG)).toBe(true);
  });
});
