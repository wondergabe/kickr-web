/**
 * CMS slug rules — pure, safe to import from client or server (the editor uses
 * this for live validation; the server action re-checks).
 *
 * A CMS page lives at the top-level URL `/{slug}`, so its slug must not collide
 * with an existing route segment or a Next file-convention name, or the page
 * would be permanently shadowed (Next resolves those before the `/[slug]`
 * catch-all) and thus unreachable.
 */

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Top-level names the CMS must never claim. Keep in sync with src/app/*. */
export const RESERVED_SLUGS = new Set<string>([
  // Route folders under src/app
  "admin",
  "api",
  "auth",
  "facilities",
  "forgot-password",
  "games",
  "host",
  "login",
  "privacy",
  "reset-password",
  "resources",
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
