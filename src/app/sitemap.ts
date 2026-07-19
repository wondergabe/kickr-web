import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { staticPages } from "@/content/pages";

/**
 * Root sitemap: the static marketing/legal pages only. Programmatic hubs ship
 * their own per-hub sitemaps (src/app/<hub>/sitemap.ts); robots.ts lists all
 * of them.
 *
 * <lastmod> comes from each record's `updated` field — never `new Date()`,
 * which would stamp every route on every build and make lastmod meaningless.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return staticPages.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: page.updated,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
