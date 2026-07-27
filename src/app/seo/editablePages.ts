/**
 * The coded routes whose title and description the operator may override.
 *
 * This list is the whitelist, not just the UI. `seo_page_meta` covers pages
 * whose metadata is otherwise hard-coded; a CMS page carries its own `title`
 * and `meta_description` columns and never reads an override. A row saved for
 * any other path would therefore be silently ignored forever, so the action
 * refuses to write one.
 */
export type EditablePage = { path: string; label: string; defaultDescription: string };

export const EDITABLE_PAGES: EditablePage[] = [
  { path: "/", label: "Home", defaultDescription: "kickr connects players with reliable pickup soccer near them." },
  { path: "/facilities", label: "For facilities", defaultDescription: "Turn empty field hours into booked, paid pickup games." },
  { path: "/games", label: "Games (hub)", defaultDescription: "Find reliable pickup soccer near you." },
  { path: "/venues", label: "Venues (hub)", defaultDescription: "The fields and facilities where kickr pickup soccer runs." },
  { path: "/resources", label: "Guides (hub)", defaultDescription: "kickr's guides to pickup soccer." },
  { path: "/support", label: "Support", defaultDescription: "Get help with kickr." },
  { path: "/privacy", label: "Privacy Policy", defaultDescription: "How kickr collects, uses, and protects your information." },
  { path: "/terms", label: "Terms of Service", defaultDescription: "The terms that govern your use of kickr." },
];

export function isEditablePath(path: string): boolean {
  return EDITABLE_PAGES.some((page) => page.path === path);
}
