import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo/site";

/**
 * Allow everything: /login and /admin are kept out via robots *metadata*
 * (noindex) — a robots.txt disallow would stop crawlers from ever seeing it.
 * Every hub ships its own sitemap; list them all here.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/games/sitemap.xml`,
      `${SITE_URL}/venues/sitemap.xml`,
      `${SITE_URL}/resources/sitemap.xml`,
    ],
    host: SITE_URL,
  };
}
