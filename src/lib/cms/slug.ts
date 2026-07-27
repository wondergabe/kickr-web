/**
 * CMS slug rules — pure, safe to import from client or server (the editor uses
 * this for live validation; the server action re-checks).
 *
 * A CMS page lives at `/{slug}` or, when filed under a category, at
 * `/{category}/{slug}`. Either way its first path segment must not collide
 * with an existing route segment or a Next file-convention name, or the page
 * would be permanently shadowed (Next resolves those before the `/[...slug]`
 * catch-all) and thus unreachable.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Top-level names the CMS must never claim. Keep in sync with src/app/*. */
export const RESERVED_SLUGS = new Set<string>([
  // Route folders under src/app
  "admin",
  "api",
  "auth",
  "cms",
  "facilities",
  "forgot-password",
  "games",
  "host",
  "login",
  "privacy",
  "reset-password",
  "resources",
  "seo",
  "signup",
  "support",
  "terms",
  "venues",
  // File conventions / framework
  "robots",
  "sitemap",
  "favicon",
  "icon",
  "apple-icon",
  "opengraph-image",
  "well-known",
  "_next",
  "static",
]);

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug);
}

/** Human-readable reason a slug is unusable, or null if it's fine. */
export function slugProblem(slug: string): string | null {
  if (!slug) return "Enter a slug.";
  if (!isValidSlug(slug)) {
    return "Use lowercase letters, numbers, and hyphens only (e.g. how-it-works).";
  }
  if (isReservedSlug(slug)) {
    return `"/${slug}" is a reserved path on the site — pick a different slug.`;
  }
  return null;
}

/** Best-effort slugify for the "generate from title" convenience. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Human-readable reason a category is unusable, or null if it's fine.
 *
 * An empty category is valid — it means the page stays at the top level. A
 * category is validated by the same rules as a slug, and against the same
 * reserved set, because it occupies the same first path segment: a category
 * named `resources` would put CMS pages on top of the `/resources/[pillar]/[spoke]`
 * tree, which is the one collision that breaks a live surface silently.
 */
export function categoryProblem(category: string): string | null {
  if (!category) return null;
  if (!isValidSlug(category)) {
    return "Use lowercase letters, numbers, and hyphens only (e.g. blog).";
  }
  if (isReservedSlug(category)) {
    return `"/${category}" is a reserved path on the site — pick a different category.`;
  }
  return null;
}
