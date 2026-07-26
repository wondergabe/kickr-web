import { scopePageCss } from "@/lib/cms/pageCss";

/**
 * A code page's CSS and JSON-LD.
 *
 * The operator's JSON-LD is emitted as its OWN script rather than merged into
 * the route's `@graph`: a malformed graph from the editor would otherwise
 * invalidate the WebPage and BreadcrumbList data the route emits for every page,
 * turning one bad paste into a sitewide structured-data regression.
 *
 * The operator's JavaScript is rendered separately by `PageScript` — see that
 * component for why it must not be emitted here.
 */
export function PageCode({
  slug,
  css,
  jsonLd,
}: {
  slug: string;
  css: string | null;
  jsonLd: unknown;
}) {
  const scoped = css ? scopePageCss(css, slug) : "";
  const ld = jsonLd == null ? "" : escapeJson(JSON.stringify(jsonLd));

  return (
    <>
      {scoped ? <style dangerouslySetInnerHTML={{ __html: scoped }} /> : null}
      {ld ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      ) : null}
    </>
  );
}

/**
 * A code page's operator-authored JavaScript.
 *
 * Rendered separately from `PageCode` — and last in the route — because this
 * script runs synchronously as the browser parses server-rendered HTML. If it
 * were emitted before the page content (as CSS and JSON-LD are), any operator
 * widget that queries the DOM on load would find nothing there yet. Per §5 and
 * §8 of the code-pages spec, `page_js` is emitted after the page content.
 *
 * Not sanitised — see §8 of the code-pages spec for what carries that risk
 * instead.
 */
export function PageScript({ js }: { js: string | null }) {
  const script = js?.trim() ?? "";
  return script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null;
}

/** `<` is escaped so a string containing `</script>` cannot close the tag. */
function escapeJson(json: string): string {
  return json.replace(/</g, "\\u003c");
}
