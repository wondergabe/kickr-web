/** URL taxonomy rule: lowercase kebab-case slugs only. */
export const KEBAB_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isKebabSlug(slug: string): boolean {
  return KEBAB_SLUG.test(slug);
}
