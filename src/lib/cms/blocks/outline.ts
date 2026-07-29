/*
 * Who owns the page's <h1>.
 *
 * The page header used to render it unconditionally, and Custom HTML was
 * forbidden one. That is right for a page assembled from blocks, and wrong for
 * a page an operator hand-writes end to end: there the heading belongs inside
 * the operator's own markup, in their type, on the same rail as their prose —
 * not floating above it in the site's chrome.
 *
 * So the rule is now a handover, not a ban: if the body brings an <h1>, the
 * page header yields; if it doesn't, the header still supplies the one every
 * page needs. Either way the document has exactly one, which is why
 * `runSeoChecks` only errors when the body supplies more than one itself.
 *
 * Pure — the public route, the editor's live preview, and the SEO checks all
 * read the same answer, so the preview can never disagree with the page.
 */
import type { Block } from "./types";

// Only Custom HTML can emit one: the rich-text sanitizer's allowlist starts at
// h2, and every design-system block renders h2 and below by construction.
const H1_TAG = /<h1[\s>]/gi;

/** How many <h1> tags the operator's own markup emits. */
export function bodyH1Count(blocks: Block[]): number {
  return blocks.reduce(
    (count, block) =>
      block.type === "customHtml" ? count + (block.html.match(H1_TAG)?.length ?? 0) : count,
    0,
  );
}

/** True when the body brings its own page heading — so the header must not. */
export function bodyOwnsH1(blocks: Block[]): boolean {
  return bodyH1Count(blocks) > 0;
}
