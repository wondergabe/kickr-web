import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { publishablePillars, publishableSpokes } from "@/content/resources";
import { hubUpdated, latestUpdated } from "@/content/hubs";

/** /resources/sitemap.xml — hub root, pillars, and spokes. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pillars = publishablePillars();
  const spokes = publishableSpokes();
  return [
    {
      url: absoluteUrl("/resources"),
      lastModified: latestUpdated(hubUpdated.resources, [
        ...pillars.map((p) => p.updated),
        ...spokes.map((s) => s.updated),
      ]),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...pillars.map((pillar) => ({
      url: absoluteUrl(`/resources/${pillar.slug}`),
      lastModified: pillar.updated,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...spokes.map((spoke) => ({
      url: absoluteUrl(`/resources/${spoke.pillarSlug}/${spoke.slug}`),
      lastModified: spoke.updated,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
