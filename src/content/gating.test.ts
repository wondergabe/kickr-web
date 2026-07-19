import { describe, it, expect } from "vitest";
import {
  isPublishableCity,
  publishableCities,
  cities,
  type CityRecord,
} from "./cities";
import {
  isPublishableVenue,
  publishableVenues,
  venuesInCity,
  venues,
  type VenueRecord,
} from "./venues";
import { isKebabSlug } from "./slug";

/** A fully-publishable venue fixture — tests knock fields out one at a time. */
const realVenue: VenueRecord = {
  slug: "marina-turf",
  name: "Marina Turf",
  citySlug: "denver",
  updated: "2026-07-19",
  metaDescription: "Indoor 5v5 turf in Denver hosting kickr pickup soccer.",
  quickAnswer: "Marina Turf hosts kickr 5v5 pickup games on indoor turf.",
  description: ["Indoor turf facility in central Denver."],
  address: {
    streetAddress: "1 Field Way",
    addressLocality: "Denver",
    addressRegion: "CO",
    postalCode: "80202",
    addressCountry: "US",
  },
  amenities: ["Indoor turf"],
  formats: ["5v5"],
};

const realCity: CityRecord = {
  slug: "denver",
  name: "Denver",
  state: "Colorado",
  stateCode: "CO",
  updated: "2026-07-19",
  metaDescription: "Where to find reliable pickup soccer in Denver with kickr.",
  quickAnswer: "kickr runs bookable pickup soccer at real Denver venues.",
  intro: ["Local paragraph one.", "Local paragraph two."],
  faqs: [
    { q: "q1", a: "a1" },
    { q: "q2", a: "a2" },
    { q: "q3", a: "a3" },
  ],
};

describe("slug rule", () => {
  it("accepts lowercase kebab-case only", () => {
    expect(isKebabSlug("denver")).toBe(true);
    expect(isKebabSlug("fort-collins-2")).toBe(true);
    expect(isKebabSlug("Denver")).toBe(false);
    expect(isKebabSlug("denver_co")).toBe(false);
    expect(isKebabSlug("-denver")).toBe(false);
    expect(isKebabSlug("")).toBe(false);
  });
});

describe("pre-launch state", () => {
  it("ships zero cities and zero venues until real data exists", () => {
    expect(cities).toHaveLength(0);
    expect(venues).toHaveLength(0);
    expect(publishableCities()).toHaveLength(0);
    expect(publishableVenues()).toHaveLength(0);
  });
});

describe("isPublishableVenue", () => {
  it("accepts a complete real venue", () => {
    expect(isPublishableVenue(realVenue)).toBe(true);
  });

  const venuePatches: [string, Partial<VenueRecord>][] = [
    ["blank quickAnswer", { quickAnswer: " " }],
    ["no description prose", { description: [] }],
    ["no amenities", { amenities: [] }],
    ["bad slug casing", { slug: "Marina-Turf" }],
    [
      "incomplete address",
      { address: { ...realVenue.address, postalCode: "" } },
    ],
    ["meta description over 160 chars", { metaDescription: "x".repeat(161) }],
  ];
  it.each(venuePatches)("rejects a venue with %s", (_label, patch) => {
    expect(isPublishableVenue({ ...realVenue, ...patch })).toBe(false);
  });
});

describe("isPublishableCity", () => {
  const venuePool = [realVenue];

  it("accepts a city with prose, FAQs, and at least one publishable venue", () => {
    expect(isPublishableCity(realCity, venuePool)).toBe(true);
  });

  const cityPatches: [string, Partial<CityRecord>][] = [
    ["only one intro paragraph", { intro: ["one"] }],
    ["fewer than three FAQs", { faqs: realCity.faqs.slice(0, 2) }],
    ["blank quickAnswer", { quickAnswer: "" }],
    ["bad slug", { slug: "Denver" }],
  ];
  it.each(cityPatches)("rejects a city with %s", (_label, patch) => {
    expect(isPublishableCity({ ...realCity, ...patch }, venuePool)).toBe(false);
  });

  it("rejects a city whose only venues fail their own gate", () => {
    const brokenVenue = { ...realVenue, amenities: [] };
    expect(isPublishableCity(realCity, [brokenVenue])).toBe(false);
  });

  it("rejects a city with no venues at all", () => {
    expect(isPublishableCity(realCity, [])).toBe(false);
  });
});

describe("venuesInCity", () => {
  it("returns only publishable venues for the given city", () => {
    const other = { ...realVenue, slug: "east-fields", citySlug: "austin" };
    const broken = { ...realVenue, slug: "no-frills", amenities: [] };
    expect(
      venuesInCity("denver", [realVenue, other, broken]).map((v) => v.slug),
    ).toEqual(["marina-turf"]);
  });
});
