import type { Faq } from "./faqs";
import { isKebabSlug } from "./slug";

/**
 * Venue records — drive /venues/{slug} pages, the /venues index, the venue
 * rows on /games/{city}, per-hub sitemap <lastmod>, and SportsActivityLocation
 * JSON-LD. Typed TS module for now; shaped so a DB can replace it later.
 *
 * HONESTY GATE: a venue ships only when every field below is real. No
 * placeholder addresses, no guessed coordinates, no invented amenities. If a
 * field isn't known yet, the venue stays out of this array and its page does
 * not exist.
 */
export type VenueRecord = {
  /** Lowercase kebab-case, e.g. "marina-turf-denver". */
  slug: string;
  name: string;
  /** Must match a CityRecord slug in cities.ts. */
  citySlug: string;
  /** ISO date (YYYY-MM-DD) this record last materially changed — drives <lastmod>. */
  updated: string;
  /** ≤160 chars; answers "what is this venue and can I play there?" */
  metaDescription: string;
  /** 1–2 sentence direct answer rendered right after the h1. */
  quickAnswer: string;
  /** Venue-specific prose paragraphs (≥1). */
  description: string[];
  address: {
    streetAddress: string;
    addressLocality: string;
    addressRegion: string;
    postalCode: string;
    addressCountry: string;
  };
  geo?: { latitude: number; longitude: number };
  /** Real, verified amenities ("Indoor turf", "Free parking", …). */
  amenities: string[];
  /** Game formats actually run here ("5v5", "7v7"), if any are live. */
  formats: string[];
  faqs?: Faq[];
};

/**
 * Pre-launch: no venues are live yet. The engine is built; records land here
 * (or in the DB that replaces this module) as real venues onboard.
 */
export const venues: VenueRecord[] = [];

/**
 * The publishability gate — a venue page ships only with enough genuinely
 * unique data to clear the thin-content bar: real prose, a complete street
 * address, and at least one verified amenity.
 */
export function isPublishableVenue(venue: VenueRecord): boolean {
  const addressComplete = Object.values(venue.address).every(
    (part) => part.trim().length > 0,
  );
  return (
    isKebabSlug(venue.slug) &&
    venue.name.trim().length > 0 &&
    venue.quickAnswer.trim().length > 0 &&
    venue.description.length >= 1 &&
    addressComplete &&
    venue.amenities.length >= 1 &&
    venue.metaDescription.trim().length > 0 &&
    venue.metaDescription.length <= 160
  );
}

export function publishableVenues(from: VenueRecord[] = venues): VenueRecord[] {
  return from.filter(isPublishableVenue);
}

export function venuesInCity(
  citySlug: string,
  from: VenueRecord[] = venues,
): VenueRecord[] {
  return publishableVenues(from).filter((v) => v.citySlug === citySlug);
}
