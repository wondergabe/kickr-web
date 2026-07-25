import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { coerceBlocks, type Block } from "@/lib/cms/blocks/types";

/*
 * CMS pages — operator-authored standalone pages at /{slug}, edited in the
 * WYSIWYG editor and published to the public site. Each function maps 1:1 to a
 * SECURITY DEFINER RPC (migration: supabase/pending/20260725070000_cms_pages.sql).
 * Reads: `list_published_cms_pages` / `get_cms_page` are public (get returns a
 * draft only to the operator); `list_all_cms_pages` is operator-only. Writes are
 * operator-only and throw the DB's message verbatim.
 */

type Client = SupabaseClient<Database>;

export type CmsStatus = "draft" | "published";

/** Full page as the public renderer / editor consume it. */
export type CmsPage = {
  slug: string;
  title: string;
  metaDescription: string | null;
  ogImageUrl: string | null;
  /** Legacy single-body HTML — rendered only when `bodyJson` is empty. */
  bodyHtml: string;
  /** The page builder's blocks; empty for pages authored before the builder. */
  bodyJson: Block[];
  status: CmsStatus;
  publishedAt: string | null;
  updatedAt: string;
};

/** Compact row for the admin list and the public sitemap. */
export type CmsPageListItem = {
  slug: string;
  title: string;
  status: CmsStatus;
  publishedAt: string | null;
  updatedAt: string;
};

// ── Reads ────────────────────────────────────────────────────────────────────

/** Published pages only (slug/title/dates) — for sitemap + generateStaticParams. */
export async function listPublishedPages(supabase: Client): Promise<CmsPageListItem[]> {
  const { data, error } = await supabase.rpc("list_published_cms_pages");
  if (error) throw new Error(`Failed to load pages: ${error.message}`);
  return (data ?? []).map((r) => ({
    slug: r.slug,
    title: r.title,
    status: "published" as const,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
  }));
}

/**
 * A single page by slug — published to anyone, draft only to the operator (so
 * you can preview at the real URL while signed in). Null if not found / not
 * visible to the caller.
 */
export async function getPage(supabase: Client, slug: string): Promise<CmsPage | null> {
  const { data, error } = await supabase.rpc("get_cms_page", { p_slug: slug });
  if (error) throw new Error(`Failed to load page: ${error.message}`);
  const r = data?.[0];
  if (!r) return null;
  return {
    slug: r.slug,
    title: r.title,
    metaDescription: r.meta_description,
    ogImageUrl: r.og_image_url,
    bodyHtml: r.body_html,
    bodyJson: coerceBlocks(r.body_json),
    status: r.status as CmsStatus,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
  };
}

/** Operator-only: every page, all statuses, newest-edited first (admin list). */
export async function listAllPages(supabase: Client): Promise<CmsPageListItem[]> {
  const { data, error } = await supabase.rpc("list_all_cms_pages");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    slug: r.slug,
    title: r.title,
    status: r.status as CmsStatus,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
  }));
}

// ── Writes (operator-only) ──────────────────────────────────────────────────

export type UpsertPageInput = {
  slug: string;
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  /** Already sanitized by the caller (server action). */
  bodyHtml: string;
  /** Already sanitized + validated by the caller (sanitizeBlocks). */
  bodyJson: Block[];
  status: CmsStatus;
};

export async function upsertPage(supabase: Client, input: UpsertPageInput): Promise<void> {
  const { error } = await supabase.rpc("upsert_cms_page", {
    p_slug: input.slug,
    p_title: input.title,
    p_meta_description: input.metaDescription,
    p_og_image_url: input.ogImageUrl,
    p_body_html: input.bodyHtml,
    p_body_json: input.bodyJson as unknown as Json,
    p_status: input.status,
  });
  if (error) throw new Error(error.message);
}

export async function setPageStatus(
  supabase: Client,
  slug: string,
  status: CmsStatus,
): Promise<void> {
  const { error } = await supabase.rpc("set_cms_page_status", {
    p_slug: slug,
    p_status: status,
  });
  if (error) throw new Error(error.message);
}

export async function deletePage(supabase: Client, slug: string): Promise<void> {
  const { error } = await supabase.rpc("delete_cms_page", { p_slug: slug });
  if (error) throw new Error(error.message);
}

// ── Safe reads for public routes ────────────────────────────────────────────
// A DB hiccup (or, pre-prod-promotion, the schema simply not being live yet)
// must never crash a build or 500 a public route — degrade to empty/not-found.

export async function listPublishedPagesSafe(supabase: Client): Promise<CmsPageListItem[]> {
  try {
    return await listPublishedPages(supabase);
  } catch {
    return [];
  }
}

export async function getPageSafe(supabase: Client, slug: string): Promise<CmsPage | null> {
  try {
    return await getPage(supabase, slug);
  } catch {
    return null;
  }
}
