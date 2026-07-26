import { describe, it, expect } from "vitest";
import {
  sectionsToText,
  textToSections,
  paragraphsToText,
  textToParagraphs,
} from "./sectionsText";

describe("textToParagraphs / paragraphsToText", () => {
  it("splits on blank lines into trimmed paragraphs", () => {
    const text = "First paragraph.\n\nSecond paragraph.\n\n\nThird.";
    expect(textToParagraphs(text)).toEqual([
      "First paragraph.",
      "Second paragraph.",
      "Third.",
    ]);
  });

  it("collapses internal soft-wrap newlines to spaces", () => {
    expect(textToParagraphs("Line one\nstill line one.")).toEqual([
      "Line one still line one.",
    ]);
  });

  it("drops empty paragraphs from stray blank lines", () => {
    expect(textToParagraphs("\n\nOnly one.\n\n\n\n")).toEqual(["Only one."]);
  });

  it("round-trips through paragraphsToText", () => {
    const paragraphs = ["First.", "Second."];
    expect(textToParagraphs(paragraphsToText(paragraphs))).toEqual(paragraphs);
  });
});

describe("textToSections / sectionsToText", () => {
  it("parses a heading followed by paragraphs", () => {
    const text = "## Shoes\n\nWear the right shoes.\n\nCheck the surface first.";
    expect(textToSections(text)).toEqual([
      {
        heading: "Shoes",
        paragraphs: ["Wear the right shoes.", "Check the surface first."],
      },
    ]);
  });

  it("parses multiple sections", () => {
    const text = [
      "## First heading",
      "",
      "Para A.",
      "",
      "## Second heading",
      "",
      "Para B.",
      "",
      "Para C.",
    ].join("\n");
    expect(textToSections(text)).toEqual([
      { heading: "First heading", paragraphs: ["Para A."] },
      { heading: "Second heading", paragraphs: ["Para B.", "Para C."] },
    ]);
  });

  it("drops a heading with no paragraphs' worth of body gracefully (empty paragraphs array)", () => {
    expect(textToSections("## Empty section\n\n")).toEqual([
      { heading: "Empty section", paragraphs: [] },
    ]);
  });

  it("ignores text before the first ## marker", () => {
    expect(textToSections("stray preamble\n## Real heading\n\nBody.")).toEqual([
      { heading: "Real heading", paragraphs: ["Body."] },
    ]);
  });

  it("returns an empty array for blank input", () => {
    expect(textToSections("")).toEqual([]);
    expect(textToSections("   \n  ")).toEqual([]);
  });

  it("round-trips through sectionsToText", () => {
    const sections = [
      { heading: "One", paragraphs: ["A.", "B."] },
      { heading: "Two", paragraphs: ["C."] },
    ];
    expect(textToSections(sectionsToText(sections))).toEqual(sections);
  });
});
