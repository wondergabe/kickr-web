import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo/site";
import { publishableVenues } from "@/content/venues";
import { hubUpdated, latestUpdated } from "@/content/hubs";

/** /venues/sitemap.xml — the hub root plus every published venue page. */
export default function sitemap(): MetadataRoute.Sitemap {
  const venues = publishableVenues();
  return [
    {
      url: absoluteUrl("/venues"),
      lastModified: latestUpdated(
        hubUpdated.venues,
        venues.map((v) => v.updated),
      ),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...venues.map((venue) => ({
      url: absoluteUrl(`/venues/${venue.slug}`),
      lastModified: venue.updated,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
