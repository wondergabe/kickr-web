/*
 * The raw-HTML escape hatch's safety layer — the HTML half.
 *
 * The only author is the operator, so this is not a defence against untrusted
 * input — it is the backstop if that account is ever compromised, and the reason
 * a stray `h2 { }` can't repaint the whole site. Legitimate markup passes
 * through untouched.
 *
 * Server-only: pulls in sanitize-html. Never import from a client component.
 */
import sanitizeHtml from "sanitize-html";

// The CSS half is pure so the renderer can share it; re-exported here so callers
// of the escape hatch have one import.
export { cssProblem, scopeCss } from "./customCss";

/** Deliberately wide — this block exists so the operator can build anything. */
const ALLOWED_TAGS = [
  "section", "div", "article", "aside", "header", "footer", "figure", "figcaption",
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "strong", "em", "small", "br", "hr",
  "ul", "ol", "li", "dl", "dt", "dd", "blockquote", "pre", "code",
  "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
  "a", "img", "picture", "source", "time", "mark", "sup", "sub",
];

export function sanitizeCustomHtml(html: string): string {
  if (typeof html !== "string" || !html.trim()) return "";
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      "*": ["class", "id", "style", "aria-label", "aria-hidden", "role"],
      a: ["href", "target", "rel", "class", "id", "style"],
      img: ["src", "alt", "width", "height", "loading", "class", "id", "style"],
      source: ["srcset", "media", "type"],
      time: ["datetime"],
      th: ["scope", "colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    // http(s) and mailto only — no javascript:, no data: payloads.
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    // An h1 is kept: a hand-authored page puts its heading in its own markup,
    // and the page header stands down when it does (lib/cms/blocks/outline).
    // script/style aren't on the list at all; discarding the tag keeps any
    // prose that was inside it.
    disallowedTagsMode: "discard",
    // Whatever was inside a <script> or <style> is code, not copy — dropping the
    // tag but keeping its text would paste the code into the page as prose.
    nonTextTags: ["script", "style", "textarea", "option", "noscript"],
  });
}
