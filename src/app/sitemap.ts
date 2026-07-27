import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { staticPages } from "@/content/pages";
import { publicClient } from "@/lib/supabase/public";
import { listPublishedPagesSafe } from "@/lib/db/cms";
import { cmsPagePath, parsePagePath } from "@/lib/cms/path";

// Published CMS pages come from the DB; refresh on a timer (admin publish also
// revalidatePath's this route).
export const revalidate = 300;

/**
 * Root sitemap: the static marketing/legal pages plus any operator-published
 * standalone CMS pages (/{slug}). Programmatic hubs ship their own per-hub
 * sitemaps; robots.ts lists all of them.
 *
 * <lastmod> comes from each record's real updated date — never `new Date()`.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cmsPages = await listPublishedPagesSafe(publicClient);

  return [
    ...staticPages.map((page) => ({
      url: absoluteUrl(page.path),
      lastModified: page.updated,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    ...cmsPages
      // A page the operator marked noindex must not be advertised here — that
      // is a mixed signal to a crawler.
      .filter((page) => !page.noindex)
      // A row's category is only shape-checked by the DB (cms_pages_category_format).
      // categoryProblem — the reserved-name check — is enforced by the CMS
      // action, not the database, so a row with a reserved or malformed
      // category is reachable only via a direct DB write. Run it back through
      // the route's own parser: anything the route would 404 on must not be
      // advertised to crawlers as a real URL.
      .filter((page) =>
        parsePagePath(page.category ? [page.category, page.slug] : [page.slug]) !== null,
      )
      .map((page) => ({
        url: absoluteUrl(cmsPagePath(page.category, page.slug)),
        lastModified: page.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
  ];
}
