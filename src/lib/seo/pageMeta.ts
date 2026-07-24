import type { Metadata } from "next";
import { publicClient } from "@/lib/supabase/public";
import { getPageMeta, type PageMetaOverride } from "@/lib/db/seo";

/**
 * Fetches a page's title/description override, defensively — a DB hiccup must
 * never break metadata generation for a public page.
 */
export async function fetchPageMetaOverride(path: string): Promise<PageMetaOverride | null> {
  try {
    return await getPageMeta(publicClient, path);
  } catch {
    return null;
  }
}

/**
 * Overlays an operator-set override onto a page's base `Metadata` — title and
 * description, plus their OpenGraph mirrors, only where the operator has
 * actually set a non-blank value. Everything else in `base` (canonical, OG
 * type/url, twitter, …) passes through untouched.
 */
export function withPageMetaOverride(
  base: Metadata,
  override: PageMetaOverride | null,
): Metadata {
  const title = override?.title?.trim() || undefined;
  const description = override?.description?.trim() || undefined;
  if (!title && !description) return base;

  return {
    ...base,
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    openGraph: {
      ...base.openGraph,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
    },
  };
}

/** Fetch + merge in one call — the usual shape of a page's `generateMetadata`. */
export async function applyPageMetaOverride(path: string, base: Metadata): Promise<Metadata> {
  return withPageMetaOverride(base, await fetchPageMetaOverride(path));
}
