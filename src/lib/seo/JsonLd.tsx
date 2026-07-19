import { serializeJsonLd, type JsonLdGraph } from "./schema";

/**
 * Injects a page's JSON-LD `@graph` as a native script tag — the pattern from
 * Next's JSON-LD guide (`next/script` is for executable JS; structured data is
 * not). Serialization escapes `<` so content strings can never break out.
 *
 * Server component. Render exactly one per page (plus the site-wide one in the
 * root layout).
 */
export function JsonLd({ data }: { data: JsonLdGraph }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
