import { describe, it, expect } from "vitest";
import {
  pillars,
  spokes,
  isPublishablePillar,
  isPublishableSpoke,
  publishablePillars,
  publishableSpokes,
  spokesOfPillar,
  type PillarRecord,
  type SpokeRecord,
} from "./resources";
import { isKebabSlug } from "./slug";
import resourcesSitemap from "@/app/resources/sitemap";

describe("shipped editorial content", () => {
  it("every shipped pillar and spoke passes its own gate", () => {
    expect(publishablePillars()).toHaveLength(pillars.length);
    expect(publishableSpokes()).toHaveLength(spokes.length);
  });

  it("every spoke belongs to a shipped pillar (no orphans)", () => {
    const pillarSlugs = new Set(pillars.map((p) => p.slug));
    for (const spoke of spokes) {
      expect(pillarSlugs.has(spoke.pillarSlug)).toBe(true);
    }
  });

  it("slugs follow the lowercase kebab-case rule", () => {
    for (const record of [...pillars, ...spokes]) {
      expect(isKebabSlug(record.slug)).toBe(true);
    }
  });

  it("meta descriptions stay within 160 chars", () => {
    for (const record of [...pillars, ...spokes]) {
      expect(record.metaDescription.length).toBeLessThanOrEqual(160);
    }
  });

  it("writes kickr in lowercase everywhere", () => {
    for (const record of [...pillars, ...spokes]) {
      const text = JSON.stringify(record);
      expect(text).not.toMatch(/Kickr|KICKR/);
    }
  });
});

describe("publishability gates", () => {
  const pillar = pillars[0];
  const spoke = spokes[0];

  it("rejects a pillar with fewer than two sections", () => {
    const thin: PillarRecord = { ...pillar, sections: pillar.sections.slice(0, 1) };
    expect(isPublishablePillar(thin)).toBe(false);
  });

  it("rejects a spoke whose parent pillar is not publishable", () => {
    const orphan: SpokeRecord = { ...spoke, pillarSlug: "does-not-exist" };
    expect(isPublishableSpoke(orphan)).toBe(false);
  });

  it("rejects a spoke with a blank quick answer", () => {
    expect(isPublishableSpoke({ ...spoke, quickAnswer: " " })).toBe(false);
  });
});

describe("spokesOfPillar", () => {
  it("returns only the pillar's own spokes", () => {
    for (const spoke of spokesOfPillar(pillars[0].slug)) {
      expect(spoke.pillarSlug).toBe(pillars[0].slug);
    }
  });
});

describe("resources sitemap", () => {
  const entries = resourcesSitemap();

  it("lists hub, every pillar, and every spoke", () => {
    expect(entries.map((e) => e.url)).toEqual([
      "https://getkickr.com/resources",
      ...pillars.map((p) => `https://getkickr.com/resources/${p.slug}`),
      ...spokes.map(
        (s) => `https://getkickr.com/resources/${s.pillarSlug}/${s.slug}`,
      ),
    ]);
  });

  it("stamps lastModified from record data, never build time", () => {
    for (const entry of entries) {
      expect(entry.lastModified).toBeTypeOf("string");
    }
    expect(entries[1].lastModified).toBe(pillars[0].updated);
  });
});
