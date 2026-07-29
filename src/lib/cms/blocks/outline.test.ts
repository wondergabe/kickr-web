import { describe, it, expect } from "vitest";
import { bodyH1Count, bodyOwnsH1 } from "./outline";
import type { Block } from "./types";

const html = (markup: string): Block => ({
  id: "c",
  type: "customHtml",
  html: markup,
  css: "",
  width: "content",
});

describe("bodyH1Count", () => {
  it("counts an h1 with attributes, not just a bare tag", () => {
    expect(bodyH1Count([html('<h1 class="lede">Hi</h1>')])).toBe(1);
  });

  it("counts across blocks", () => {
    expect(bodyH1Count([html("<h1>One</h1>"), html("<h1>Two</h1>")])).toBe(2);
  });

  it("is not fooled by an h1 mid-word or by lower levels", () => {
    expect(bodyH1Count([html("<h10>x</h10><h2>Real heading</h2><p>h1 in prose</p>")])).toBe(0);
  });

  it("ignores design-system blocks, which cannot emit one", () => {
    const blocks: Block[] = [
      { id: "a", type: "quickAnswer", text: "An answer." },
      { id: "b", type: "richText", html: "<h2>Heading</h2>" },
    ];
    expect(bodyH1Count(blocks)).toBe(0);
  });
});

describe("bodyOwnsH1", () => {
  it("is false for an empty body, so the page header keeps the heading", () => {
    expect(bodyOwnsH1([])).toBe(false);
  });

  it("is true as soon as the operator's markup brings one", () => {
    expect(bodyOwnsH1([html("<h1>Mine</h1>")])).toBe(true);
  });
});
