import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { publicClient } from "@/lib/supabase/public";
import {
  listPillarsSafe,
  listSpokesSafe,
  isDisplayablePillar,
  isDisplayableSpoke,
} from "@/lib/db/seo";
import { hubUpdated, latestUpdated } from "@/content/hubs";

// Time-based backstop; /admin/seo saves also revalidatePath this route.
export const revalidate = 300;

/** /resources/sitemap.xml — hub root, pillars, and spokes. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [allPillars, allSpokes] = await Promise.all([
    listPillarsSafe(publicClient),
    listSpokesSafe(publicClient),
  ]);
  const pillars = allPillars.filter(isDisplayablePillar);
  const livePillarSlugs = new Set(pillars.map((p) => p.slug));
  const spokes = allSpokes.filter(
    (s) => livePillarSlugs.has(s.pillarSlug) && isDisplayableSpoke(s),
  );

  return [
    {
      url: absoluteUrl("/resources"),
      lastModified: latestUpdated(hubUpdated.resources, [
        ...pillars.map((p) => p.updatedAt),
        ...spokes.map((s) => s.updatedAt),
      ]),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...pillars.map((pillar) => ({
      url: absoluteUrl(`/resources/${pillar.slug}`),
      lastModified: pillar.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...spokes.map((spoke) => ({
      url: absoluteUrl(`/resources/${spoke.pillarSlug}/${spoke.slug}`),
      lastModified: spoke.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
