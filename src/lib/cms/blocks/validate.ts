/*
 * What makes a block renderable — the one place that decides it.
 *
 * The save path drops any block that fails these rules (an empty band is worse
 * than a missing one), and the editor reads the same rules to tell the operator
 * *before* they hit publish. Two copies of this logic would mean the editor
 * eventually promising to save something the server quietly throws away, so
 * both sides import this module.
 *
 * Pure — no server imports — because the editor is a client component.
 */
import type { Block } from "./types";

/**
 * A link the site is willing to render: an internal path, an http(s) URL, or a
 * mailto:. Everything else — `javascript:`, `data:`, protocol-relative `//evil`
 * — becomes null and takes its button with it.
 */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  if (!href || href.startsWith("//")) return null;
  if (href.startsWith("/") || /^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
    return href.slice(0, 300);
  }
  return null;
}

/** Images must be fetchable over http(s) — no paths, no data: payloads. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  return /^https?:\/\//i.test(url) ? url.slice(0, 300) : null;
}

/** True when rich-text HTML carries something a reader would actually see. */
export function hasContent(html: string): boolean {
  return !!html.replace(/<[^>]*>/g, "").trim() || /<img/i.test(html);
}

/**
 * Everything stopping this block from being saved, phrased for the operator.
 * Empty array = the block will render. Each string completes the sentence
 * "This block won't be saved until it …".
 */
export function blockProblems(block: Block): string[] {
  const problems: string[] = [];
  const needsCta = (label?: string, href?: string) => {
    if (!label?.trim() || !safeHref(href)) {
      problems.push("has a button label and a link (a path like /games, or an https:// URL)");
    }
  };

  switch (block.type) {
    case "quickAnswer":
      // An empty callout is a visual dead band and an extraction miss.
      if (!block.text.trim()) problems.push("has an answer");
      break;
    case "dataTable":
      if (!block.columns.some((col) => col.trim())) {
        problems.push("has at least one column heading");
      }
      if (!block.rows.some((row) => row.some((cell) => cell.trim()))) {
        problems.push("has at least one row with something in it");
      }
      break;
    case "steps":
      if (!block.items.some((item) => item.title.trim())) {
        problems.push("has at least one step with a title");
      }
      break;
    case "statCallout":
      if (!block.value.trim()) problems.push("has a number");
      // A number with nothing saying what it counts is trivia, not a stat.
      if (!block.label.trim()) problems.push("says what the number means");
      break;
    case "relatedLinks":
      if (!block.links.some((link) => link.label.trim() && safeHref(link.href))) {
        problems.push("has at least one link with text and a destination");
      }
      break;
    case "prosCons":
      // One side is a legitimate half-written state; neither side is an empty band.
      if (![...block.pros, ...block.cons].some((item) => item.trim())) {
        problems.push("has a bullet on one side or the other");
      }
      break;
    case "customHtml":
      // Styles alone render nothing; the markup is the block.
      if (!block.html.trim()) problems.push("has some HTML");
      break;
    case "hero":
      if (!block.heading.trim()) problems.push("has a heading");
      break;
    case "richText":
      if (!hasContent(block.html)) problems.push("has some text");
      break;
    case "featureGrid":
      if (!block.items.some((item) => item.title.trim())) {
        problems.push("has at least one card with a title");
      }
      break;
    case "imageText":
      if (!safeImageUrl(block.imageUrl)) problems.push("has an image");
      break;
    case "ctaBanner":
      if (!block.heading.trim()) problems.push("has a heading");
      needsCta(block.ctaLabel, block.ctaHref);
      break;
    case "faq":
      if (!block.items.some((item) => item.q.trim() && item.a.trim())) {
        problems.push("has at least one question with an answer");
      }
      break;
  }
  return problems;
}

export function isRenderable(block: Block): boolean {
  return blockProblems(block).length === 0;
}
