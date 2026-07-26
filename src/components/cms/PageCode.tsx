import { scopePageCss } from "@/lib/cms/pageCss";

/**
 * A code page's CSS, JSON-LD and JavaScript.
 *
 * The operator's JSON-LD is emitted as its OWN script rather than merged into
 * the route's `@graph`: a malformed graph from the editor would otherwise
 * invalidate the WebPage and BreadcrumbList data the route emits for every page,
 * turning one bad paste into a sitewide structured-data regression.
 *
 * The JavaScript is not sanitised — see §8 of the code-pages spec for what
 * carries that risk instead.
 */
export function PageCode({
  slug,
  css,
  js,
  jsonLd,
}: {
  slug: string;
  css: string | null;
  js: string | null;
  jsonLd: unknown;
}) {
  const scoped = css ? scopePageCss(css, slug) : "";
  const script = js?.trim() ?? "";
  const ld = jsonLd == null ? "" : escapeJson(JSON.stringify(jsonLd));

  return (
    <>
      {scoped ? <style dangerouslySetInnerHTML={{ __html: scoped }} /> : null}
      {ld ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      ) : null}
      {script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null}
    </>
  );
}

/** `<` is escaped so a string containing `</script>` cannot close the tag. */
function escapeJson(json: string): string {
  return json.replace(/</g, "\\u003c");
}
