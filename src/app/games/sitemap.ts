import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { publishableCities } from "@/content/cities";
import { hubUpdated, latestUpdated } from "@/content/hubs";

/** /games/sitemap.xml — the hub root plus every published city page. */
export default function sitemap(): MetadataRoute.Sitemap {
  const cities = publishableCities();
  return [
    {
      url: absoluteUrl("/games"),
      lastModified: latestUpdated(
        hubUpdated.games,
        cities.map((c) => c.updated),
      ),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    ...cities.map((city) => ({
      url: absoluteUrl(`/games/${city.slug}`),
      lastModified: city.updated,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
