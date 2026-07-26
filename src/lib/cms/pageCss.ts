/*
 * Page-level CSS scoping — the page twin of customCss.ts's block scoping.
 *
 * Pure, no server imports: the public renderer and the editor's live preview
 * both run it, and scoping at render (not on save) is what makes the preview
 * honest. A bare `h2 { }` typed in the editor stays inside the page there
 * exactly as it will once published — and cannot repaint the CMS admin around
 * it, which save-time scoping would allow.
 */
import { cssProblem } from "./customCss";

/** Marks the element author CSS is bound to. */
export const PAGE_SCOPE_ATTR = "data-cms-page";

/**
 * Bind a page's CSS to that page's wrapper. `@scope` is native, so the author's
 * CSS is preserved verbatim — no selector rewriting, and a bare element
 * selector simply cannot match anything outside the wrapper.
 *
 * Returns empty for CSS that fails `cssProblem`, or for a slug that would not
 * survive being quoted into the selector: dropping the styles beats emitting a
 * rule that matches something else.
 */
export function scopePageCss(css: string, slug: string): string {
  const body = css.trim();
  if (!body || cssProblem(body) || !/^[a-z0-9-]+$/.test(slug)) return "";
  return `@scope ([${PAGE_SCOPE_ATTR}="${slug}"]) { ${body} }`;
}
