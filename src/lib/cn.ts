/**
 * Minimal classname joiner — joins truthy string args with a single space.
 * Deliberately dependency-free (no clsx/tailwind-merge); we don't need
 * conflict resolution for this small, hand-authored component kit.
 */
export type ClassValue = string | false | null | undefined;

export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
