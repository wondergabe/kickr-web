import { describe, expect, it } from "vitest";
import { filterFacilities, normalize } from "./filter";
import type { ClaimableFacility } from "./data";

// A slice of the real Colorado venue set, so the assertions track production.
const venues: ClaimableFacility[] = [
  ["Apex Field House", "Arvada"],
  ["Castle Rock Indoor Soccer", "Castle Rock"],
  ["Colorado Rapids Castle Rock Indoor", "Castle Rock"],
  ["Escobar’s Fields", "Castle Rock"],
  ["Skyline Indoor Soccer Center", "Denver"],
  ["TOCA Soccer Denver", "Denver"],
  ["Westminster Sports Center", "Westminster"],
].map(([name, city], i) => ({
  id: `f${i}`,
  name,
  city,
  address: null,
  alreadyClaimed: false,
}));

const names = (list: ClaimableFacility[]) => list.map((f) => f.name);

describe("filterFacilities", () => {
  it("matches the venue the user was typing (Toca → TOCA Soccer Denver)", () => {
    expect(names(filterFacilities(venues, "Toca", 8))).toEqual([
      "TOCA Soccer Denver",
    ]);
  });

  it("is case-insensitive", () => {
    expect(names(filterFacilities(venues, "SKYLINE", 8))).toEqual([
      "Skyline Indoor Soccer Center",
    ]);
  });

  it("matches on city, returning every venue there", () => {
    expect(names(filterFacilities(venues, "castle rock", 8))).toEqual([
      "Castle Rock Indoor Soccer",
      "Colorado Rapids Castle Rock Indoor",
      "Escobar’s Fields",
    ]);
  });

  it("returns all venues (up to the cap) for an empty query", () => {
    expect(filterFacilities(venues, "", 8)).toHaveLength(7);
    expect(filterFacilities(venues, "   ", 3)).toHaveLength(3);
  });

  it("caps the number of results", () => {
    expect(filterFacilities(venues, "", 2)).toHaveLength(2);
  });

  it("returns nothing for a non-match", () => {
    expect(filterFacilities(venues, "zzz", 8)).toEqual([]);
  });
});

describe("normalize", () => {
  it("strips accents so plain queries match accented names", () => {
    expect(normalize("Escóbar")).toBe("escobar");
  });
});
