/**
 * Static page records — the content data behind the root sitemap. `updated`
 * is the date a page's content last materially changed; it drives <lastmod>,
 * so bump it when you actually change the page, and never stamp build time.
 *
 * /login and /admin are deliberately absent: they are noindexed and must stay
 * out of every sitemap.
 */
export type StaticPageRecord = {
  path: string;
  /** ISO date (YYYY-MM-DD) the content last materially changed. */
  updated: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
};

export const staticPages: StaticPageRecord[] = [
  { path: "/", updated: "2026-07-19", changeFrequency: "weekly", priority: 1 },
  {
    path: "/facilities",
    updated: "2026-07-19",
    changeFrequency: "weekly",
    priority: 0.9,
  },
  {
    path: "/support",
    updated: "2026-07-19",
    changeFrequency: "monthly",
    priority: 0.6,
  },
  // Legal pages: keep in sync with the visible "updated" date in LegalPage.
  {
    path: "/privacy",
    updated: "2026-07-21",
    changeFrequency: "monthly",
    priority: 0.4,
  },
  {
    path: "/terms",
    updated: "2026-07-21",
    changeFrequency: "monthly",
    priority: 0.4,
  },
];
