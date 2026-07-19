import { describe, it, expect } from "vitest";
import gamesSitemap from "./sitemap";
import venuesSitemap from "../venues/sitemap";
import { hubUpdated, latestUpdated } from "@/content/hubs";

describe("latestUpdated", () => {
  it("returns the newest of the hub date and child dates", () => {
    expect(latestUpdated("2026-07-19", ["2026-07-01", "2026-08-02"])).toBe(
      "2026-08-02",
    );
    expect(latestUpdated("2026-07-19", [])).toBe("2026-07-19");
  });
});

describe("per-hub sitemaps (pre-launch: zero children)", () => {
  it("games sitemap lists the hub root with a content-driven lastmod", () => {
    const entries = gamesSitemap();
    expect(entries.map((e) => e.url)).toEqual(["https://getkickr.com/games"]);
    expect(entries[0].lastModified).toBe(hubUpdated.games);
    expect(entries[0].lastModified).toBeTypeOf("string");
  });

  it("venues sitemap lists the hub root with a content-driven lastmod", () => {
    const entries = venuesSitemap();
    expect(entries.map((e) => e.url)).toEqual(["https://getkickr.com/venues"]);
    expect(entries[0].lastModified).toBe(hubUpdated.venues);
    expect(entries[0].lastModified).toBeTypeOf("string");
  });
});
