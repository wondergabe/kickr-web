/**
 * Where a CMS page lives — the one place that maps between a URL's segments and
 * a page's `{category, slug}`. Pure and client-safe: the editor imports it for
 * the live URL preview, the public route imports it to resolve a request, and
 * the sitemap imports it to advertise the same path both of them use.
 *
 * `slug` is globally unique (it is the table's primary key). The category is a
 * prefix, not part of the identity, so a page has exactly one URL and the
 * lookup RPC still takes a bare slug.
 */

import { isValidSlug, isReservedSlug } from "./slug";

export type PagePath = { category: string | null; slug: string };

/**
 * Resolve a catch-all route's segments, or null if no CMS page could ever live
 * there.
 *
 * This runs BEFORE any database call, and that is the point. The route is a
 * root catch-all, so every unmatched URL on the site now arrives here — bot
 * scans for `/wp-admin/setup-config.php` included. Rejecting on segment count,
 * pattern and reserved names costs nothing and keeps that traffic off Supabase.
 */
export function parsePagePath(segments: string[]): PagePath | null {
  if (segments.length === 1) {
    const [slug] = segments;
    // A single segment sits beside the site's real top-level routes, so a
    // reserved name here would be permanently shadowed by them.
    if (!isValidSlug(slug) || isReservedSlug(slug)) return null;
    return { category: null, slug };
  }

  if (segments.length === 2) {
    const [category, slug] = segments;
    if (!isValidSlug(category) || isReservedSlug(category)) return null;
    // The slug is NOT checked against the reserved set here: `/blog/games`
    // shadows nothing, because `/games` has its own route and wins on its own.
    if (!isValidSlug(slug)) return null;
    return { category, slug };
  }

  return null;
}

/** The public path for a page. The inverse of `parsePagePath`. */
export function cmsPagePath(category: string | null, slug: string): string {
  return category ? `/${category}/${slug}` : `/${slug}`;
}

/** `how-to` → `How To`, for the breadcrumb trail. */
export function categoryLabel(category: string): string {
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
