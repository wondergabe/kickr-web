import type { Faq } from "./faqs";
import { isKebabSlug } from "./slug";
import { venuesInCity, type VenueRecord } from "./venues";

/**
 * City records — drive /games/{city} landing pages, the /games index, per-hub
 * sitemap <lastmod>, and the city page's JSON-LD. Typed TS module for now;
 * shaped so a DB can replace it later.
 *
 * HONESTY GATE: a city page ships only when it has genuinely unique local
 * data — real venues, city-specific prose, and city-specific FAQs. A template
 * with only the city name swapped is thin content and gets the whole section
 * ignored. Launching with zero cities live is fine; shipping a hollow city
 * page is not.
 */
export type CityRecord = {
  /** Lowercase kebab-case, e.g. "denver". */
  slug: string;
  name: string;
  state: string;
  stateCode: string;
  /** ISO date (YYYY-MM-DD) this record last materially changed — drives <lastmod>. */
  updated: string;
  /** ≤160 chars; answers "where can I play pickup soccer in {city}?" */
  metaDescription: string;
  /** 1–2 sentence direct answer rendered right after the h1. */
  quickAnswer: string;
  /** City-specific prose paragraphs (≥2) — real local detail, not template filler. */
  intro: string[];
  /** City-specific FAQs (≥3) — feed the visible FAQ and FAQPage JSON-LD. */
  faqs: Faq[];
};

/**
 * Pre-launch: no city is live yet. The first record lands here when its games
 * and venues are real.
 */
export const cities: CityRecord[] = [];

/**
 * The publishability gate — a city page ships only with all three sections of
 * unique data present: local prose (≥2 paragraphs), city FAQs (≥3), and at
 * least one publishable venue.
 */
export function isPublishableCity(
  city: CityRecord,
  venuePool?: VenueRecord[],
): boolean {
  return (
    isKebabSlug(city.slug) &&
    city.name.trim().length > 0 &&
    city.quickAnswer.trim().length > 0 &&
    city.intro.length >= 2 &&
    city.faqs.length >= 3 &&
    city.metaDescription.trim().length > 0 &&
    city.metaDescription.length <= 160 &&
    venuesInCity(city.slug, venuePool).length >= 1
  );
}

export function publishableCities(
  from: CityRecord[] = cities,
  venuePool?: VenueRecord[],
): CityRecord[] {
  return from.filter((city) => isPublishableCity(city, venuePool));
}
