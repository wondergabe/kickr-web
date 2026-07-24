import type { ResourceSection } from "@/lib/db/seo";

/**
 * Plain-text <-> ResourceSection[] conversion for the admin editor, so a
 * pillar/spoke's body is one textarea instead of a dynamic add/remove-row UI.
 * Format: `## Heading` starts a section; paragraphs within it are separated
 * by a blank line.
 *
 *   ## Shoes: match the surface
 *
 *   Check the surface before you pick footwear.
 *
 *   If you only own running shoes, you can still play.
 *
 *   ## The rest of the kit
 *   ...
 */
export function sectionsToText(sections: ResourceSection[]): string {
  return sections
    .map((s) => `## ${s.heading}\n\n${s.paragraphs.join("\n\n")}`)
    .join("\n\n");
}

export function textToSections(text: string): ResourceSection[] {
  const blocks = text
    .split(/\n(?=##\s)/)
    .map((b) => b.trim())
    .filter((b) => b.startsWith("## "));

  return blocks
    .map((block) => {
      const [headingLine, ...rest] = block.split("\n");
      const heading = headingLine.replace(/^##\s*/, "").trim();
      const paragraphs = textToParagraphs(rest.join("\n"));
      return { heading, paragraphs };
    })
    .filter((s) => s.heading.length > 0);
}

/** Plain-text <-> string[] for a paragraph list (e.g. a pillar's intro). */
export function paragraphsToText(paragraphs: string[]): string {
  return paragraphs.join("\n\n");
}

export function textToParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
