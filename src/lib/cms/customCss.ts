/*
 * The custom-HTML block's CSS rules — pure, no server imports, because the
 * public renderer and the editor's live preview both run them. Scoping at render
 * time (rather than baking it into the stored string) is what makes the preview
 * the page: type a bare `h2 { }` in the builder and it stays inside the block
 * there exactly as it will once published.
 *
 * The HTML half of the escape hatch lives in customHtml.ts, which is server-only.
 */

/**
 * True when `{`/`}` don't balance, or a `}` appears before its matching `{`.
 * Both callers wrap author CSS as `@scope (…) { <css> } ` — an extra `}` closes
 * that at-rule early, and whatever text follows it (a bare `header {}`, say)
 * becomes a document-level rule instead of staying inside the wrapper. That
 * defeats the whole point of `@scope`, so it has to be caught before the CSS
 * is ever wrapped.
 */
function hasUnbalancedBraces(css: string): boolean {
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) return true;
    }
  }
  return depth !== 0;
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
  if (hasUnbalancedBraces(css)) {
    return "CSS braces are unbalanced — check for a missing or extra { or }.";
  }
  return null;
}

/** Block ids are generated (uuid or `b-…`); anything else can't be trusted here. */
const SAFE_BLOCK_ID = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Bind author CSS to one block instance. `@scope` is native, so no selector
 * rewriting is needed and the author's CSS is preserved verbatim — a bare
 * `h2 { }` simply cannot match anything outside this block's wrapper.
 *
 * Returns empty for CSS that failed `cssProblem`, or for an id that wouldn't
 * survive being quoted into the selector: dropping the styles beats emitting a
 * rule that matches something else.
 */
export function scopeCss(css: string, blockId: string): string {
  const body = typeof css === "string" ? css.trim() : "";
  if (!body || cssProblem(body) || !SAFE_BLOCK_ID.test(blockId)) return "";
  return `@scope ([data-cms-html="${blockId}"]) { ${body} }`;
}
