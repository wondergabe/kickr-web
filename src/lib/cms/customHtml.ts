/*
 * The raw-HTML escape hatch's safety layer.
 *
 * The only author is the operator, so this is not a defence against untrusted
 * input — it is the backstop if that account is ever compromised, and the reason
 * a stray `h2 { }` can't repaint the whole site. Legitimate markup passes
 * through untouched.
 *
 * Server-only: pulls in sanitize-html. Never import from a client component.
 */
import sanitizeHtml from "sanitize-html";

/** Deliberately wide — this block exists so the operator can build anything. */
const ALLOWED_TAGS = [
  "section", "div", "article", "aside", "header", "footer", "figure", "figcaption",
  "h2", "h3", "h4", "h5", "h6", "p", "span", "strong", "em", "small", "br", "hr",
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
    // h1 is the page title's alone, and script/style aren't on the list at all;
    // discarding the tag keeps any prose that was inside it.
    disallowedTagsMode: "discard",
    // Whatever was inside a <script> or <style> is code, not copy — dropping the
    // tag but keeping its text would paste the code into the page as prose.
    nonTextTags: ["script", "style", "textarea", "option", "noscript"],
  });
}

/** Author CSS that would reach beyond its own block, or fetch something. */
export function cssProblem(css: string): string | null {
  if (typeof css !== "string" || !css.trim()) return null;
  if (/@import/i.test(css)) return "CSS can't use @import — paste the styles in directly.";
  if (/expression\s*\(/i.test(css)) return "CSS can't use expression().";
  if (/url\s*\(\s*['"]?\s*javascript:/i.test(css)) return "CSS can't use javascript: URLs.";
  // React escapes this on the way out, so it can't close the tag — but it would
  // silently break the rest of the stylesheet, which is worth saying out loud.
  if (/<\/\s*style/i.test(css)) return "CSS can't contain </style>.";
  return null;
}

/** Block ids are generated (uuid or `b-…`); anything else can't be trusted here. */
const SAFE_BLOCK_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Bind author CSS to one block instance. `@scope` is native, so no selector
 * rewriting is needed and the author's CSS is preserved verbatim — a bare
 * `h2 { }` simply cannot match anything outside this block's wrapper.
 *
 * An id that wouldn't survive being quoted into the selector drops the styles
 * rather than producing a rule that matches something else.
 */
export function scopeCss(css: string, blockId: string): string {
  const body = typeof css === "string" ? css.trim() : "";
  if (!body || !SAFE_BLOCK_ID.test(blockId)) return "";
  return `@scope ([data-cms-html="${blockId}"]) { ${body} }`;
}
