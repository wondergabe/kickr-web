/**
 * Canonical site facts — the single place the SEO layer reads them from.
 * `layout.tsx` sets `metadataBase` to the same origin; keep the two in sync.
 */
export const SITE_URL = "https://getkickr.com";
export const SITE_NAME = "kickr";
export const CONTACT_EMAIL = "hello@getkickr.com";

/** Served by Next from `src/app/apple-icon.png` — a raster mark ≥112px. */
export const LOGO_URL = `${SITE_URL}/apple-icon.png`;

/**
 * Absolute URL for a site path. Pass a leading-slash path ("/games/denver");
 * "/" maps to the bare origin.
 */
export function absoluteUrl(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error(`absoluteUrl expects a leading-slash path, got "${path}"`);
  }
  return path === "/" ? SITE_URL : `${SITE_URL}${path}`;
}
