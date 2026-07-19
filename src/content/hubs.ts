/**
 * Hub-root copy dates — when the /games, /venues, or /resources index page's
 * own copy last materially changed. Each hub sitemap's root <lastmod> is the
 * later of this date and its newest child record.
 */
export const hubUpdated = {
  games: "2026-07-19",
  venues: "2026-07-19",
  resources: "2026-07-19",
} as const;

/** The later of a hub's own copy date and its children's updated dates. */
export function latestUpdated(hubDate: string, childDates: string[]): string {
  return [hubDate, ...childDates].sort().at(-1) as string;
}
