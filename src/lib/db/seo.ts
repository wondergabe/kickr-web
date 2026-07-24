import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";

/*
 * SEO content the operator can edit without a code deploy: page-meta title/
 * description overrides, the home/facilities FAQ accordions, and /resources
 * pillar+spoke guides. Each function maps 1:1 to a SECURITY DEFINER RPC on the
 * shared Supabase project (migration: supabase/pending/20260724080000_seo_content.sql).
 * Reads are public; writes throw the database's message verbatim on any
 * authorization or validation violation — the admin UI surfaces it.
 */

type Client = SupabaseClient<Database>;

export type FaqGroup = "home" | "facilities";

export type PageMetaOverride = {
  title: string | null;
  description: string | null;
};

export type SeoFaq = {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
};

export type ResourceSection = {
  heading: string;
  paragraphs: string[];
};

export type SeoPillar = {
  slug: string;
  title: string;
  metaDescription: string;
  quickAnswer: string;
  anchor: string;
  intro: string[];
  sections: ResourceSection[];
  sortOrder: number;
  updatedAt: string;
};

export type SeoSpoke = {
  pillarSlug: string;
  slug: string;
  title: string;
  metaDescription: string;
  quickAnswer: string;
  anchor: string;
  datePublished: string;
  sections: ResourceSection[];
  sortOrder: number;
  updatedAt: string;
};

/**
 * Defensively parses the `sections` jsonb column. Malformed or missing entries
 * are dropped rather than thrown — a partially-corrupt row degrades instead of
 * 500ing a public page.
 */
function parseSections(raw: Json): ResourceSection[] {
  if (!Array.isArray(raw)) return [];
  const out: ResourceSection[] = [];
  for (const entry of raw) {
    if (
      entry &&
      typeof entry === "object" &&
      !Array.isArray(entry) &&
      typeof (entry as Record<string, unknown>).heading === "string" &&
      Array.isArray((entry as Record<string, unknown>).paragraphs)
    ) {
      const paragraphs = (entry as { paragraphs: unknown[] }).paragraphs.filter(
        (p): p is string => typeof p === "string",
      );
      out.push({ heading: (entry as { heading: string }).heading, paragraphs });
    }
  }
  return out;
}

/** JSON-serializable form of ResourceSection[] for an RPC jsonb parameter. */
function sectionsToJson(sections: ResourceSection[]): Json {
  return sections.map((s) => ({
    heading: s.heading,
    paragraphs: [...s.paragraphs],
  })) as unknown as Json;
}

// ── Page meta ────────────────────────────────────────────────────────────────

/** The title/description override for `path`, or null if none is set. */
export async function getPageMeta(
  supabase: Client,
  path: string,
): Promise<PageMetaOverride | null> {
  const { data, error } = await supabase.rpc("get_seo_page_meta", {
    p_path: path,
  });
  if (error) throw new Error(`Failed to load page meta: ${error.message}`);
  const row = data?.[0];
  return row ? { title: row.title, description: row.description } : null;
}

/** Operator-only: set (or clear, by passing empty strings) a page's override. */
export async function upsertPageMeta(
  supabase: Client,
  path: string,
  title: string,
  description: string,
): Promise<void> {
  const { error } = await supabase.rpc("upsert_seo_page_meta", {
    p_path: path,
    p_title: title,
    p_description: description,
  });
  if (error) throw new Error(error.message);
}

/** Operator-only: remove a page's override entirely (reverts to the code default). */
export async function deletePageMeta(supabase: Client, path: string): Promise<void> {
  const { error } = await supabase.rpc("delete_seo_page_meta", { p_path: path });
  if (error) throw new Error(error.message);
}

// ── FAQs ─────────────────────────────────────────────────────────────────────

/** A group's FAQs, in display order. */
export async function listFaqs(supabase: Client, group: FaqGroup): Promise<SeoFaq[]> {
  const { data, error } = await supabase.rpc("list_seo_faqs", { p_group: group });
  if (error) throw new Error(`Failed to load FAQs: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    question: row.question,
    answer: row.answer,
    sortOrder: row.sort_order,
  }));
}

export type UpsertFaqInput = {
  id?: string;
  group: FaqGroup;
  question: string;
  answer: string;
  sortOrder: number;
};

/** Operator-only: insert a new FAQ (no `id`) or update one in place. Returns its id. */
export async function upsertFaq(supabase: Client, input: UpsertFaqInput): Promise<string> {
  const { data, error } = await supabase.rpc("upsert_seo_faq", {
    p_group: input.group,
    p_question: input.question,
    p_answer: input.answer,
    p_sort_order: input.sortOrder,
    ...(input.id ? { p_id: input.id } : {}),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

/** Operator-only. */
export async function deleteFaq(supabase: Client, id: string): Promise<void> {
  const { error } = await supabase.rpc("delete_seo_faq", { p_id: id });
  if (error) throw new Error(error.message);
}

// ── Resources: pillars ──────────────────────────────────────────────────────

function mapPillarRow(row: {
  slug: string;
  title: string;
  meta_description: string;
  quick_answer: string;
  anchor: string;
  intro: string[];
  sections: Json;
  sort_order: number;
  updated_at: string;
}): SeoPillar {
  return {
    slug: row.slug,
    title: row.title,
    metaDescription: row.meta_description,
    quickAnswer: row.quick_answer,
    anchor: row.anchor,
    intro: row.intro,
    sections: parseSections(row.sections),
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

/** Every pillar, in display order. */
export async function listPillars(supabase: Client): Promise<SeoPillar[]> {
  const { data, error } = await supabase.rpc("list_seo_pillars");
  if (error) throw new Error(`Failed to load guides: ${error.message}`);
  return (data ?? []).map(mapPillarRow);
}

export type UpsertPillarInput = {
  slug: string;
  title: string;
  metaDescription: string;
  quickAnswer: string;
  anchor: string;
  intro: string[];
  sections: ResourceSection[];
  sortOrder?: number;
};

/** Operator-only: create or update a pillar (upsert by slug). */
export async function upsertPillar(supabase: Client, input: UpsertPillarInput): Promise<void> {
  const { error } = await supabase.rpc("upsert_seo_pillar", {
    p_slug: input.slug,
    p_title: input.title,
    p_meta_description: input.metaDescription,
    p_quick_answer: input.quickAnswer,
    p_anchor: input.anchor,
    p_intro: input.intro,
    p_sections: sectionsToJson(input.sections),
    p_sort_order: input.sortOrder ?? 0,
  });
  if (error) throw new Error(error.message);
}

/** Operator-only: deletes the pillar AND every spoke under it (FK cascade). */
export async function deletePillar(supabase: Client, slug: string): Promise<void> {
  const { error } = await supabase.rpc("delete_seo_pillar", { p_slug: slug });
  if (error) throw new Error(error.message);
}

// ── Resources: spokes ────────────────────────────────────────────────────────

function mapSpokeRow(row: {
  pillar_slug: string;
  slug: string;
  title: string;
  meta_description: string;
  quick_answer: string;
  anchor: string;
  date_published: string;
  sections: Json;
  sort_order: number;
  updated_at: string;
}): SeoSpoke {
  return {
    pillarSlug: row.pillar_slug,
    slug: row.slug,
    title: row.title,
    metaDescription: row.meta_description,
    quickAnswer: row.quick_answer,
    anchor: row.anchor,
    datePublished: row.date_published,
    sections: parseSections(row.sections),
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

/** Every spoke, or only those under `pillarSlug` when given. */
export async function listSpokes(
  supabase: Client,
  pillarSlug?: string,
): Promise<SeoSpoke[]> {
  const { data, error } = await supabase.rpc("list_seo_spokes", {
    ...(pillarSlug ? { p_pillar_slug: pillarSlug } : {}),
  });
  if (error) throw new Error(`Failed to load guides: ${error.message}`);
  return (data ?? []).map(mapSpokeRow);
}

export type UpsertSpokeInput = {
  pillarSlug: string;
  slug: string;
  title: string;
  metaDescription: string;
  quickAnswer: string;
  anchor: string;
  sections: ResourceSection[];
  datePublished?: string;
  sortOrder?: number;
};

/** Operator-only: create or update a spoke (upsert by pillarSlug+slug). */
export async function upsertSpoke(supabase: Client, input: UpsertSpokeInput): Promise<void> {
  const { error } = await supabase.rpc("upsert_seo_spoke", {
    p_pillar_slug: input.pillarSlug,
    p_slug: input.slug,
    p_title: input.title,
    p_meta_description: input.metaDescription,
    p_quick_answer: input.quickAnswer,
    p_anchor: input.anchor,
    p_sections: sectionsToJson(input.sections),
    ...(input.datePublished ? { p_date_published: input.datePublished } : {}),
    p_sort_order: input.sortOrder ?? 0,
  });
  if (error) throw new Error(error.message);
}

/** Operator-only. */
export async function deleteSpoke(
  supabase: Client,
  pillarSlug: string,
  slug: string,
): Promise<void> {
  const { error } = await supabase.rpc("delete_seo_spoke", {
    p_pillar_slug: pillarSlug,
    p_slug: slug,
  });
  if (error) throw new Error(error.message);
}

// ── Display gates ────────────────────────────────────────────────────────────
// The DB already refuses to persist a blank title/quick-answer/meta-description
// (table + RPC checks); these gate the one thing it doesn't enforce — that a
// guide has enough substance to be worth a page — so a draft with zero
// sections saved mid-edit never ships as thin content.

/** A pillar is displayable once it has at least one real section. */
export function isDisplayablePillar(pillar: SeoPillar): boolean {
  return pillar.sections.length >= 1 && pillar.sections.some((s) => s.paragraphs.length > 0);
}

/** A spoke is displayable once it has at least one real section. */
export function isDisplayableSpoke(spoke: SeoSpoke): boolean {
  return spoke.sections.length >= 1 && spoke.sections.some((s) => s.paragraphs.length > 0);
}

// ── Safe reads for public pages ─────────────────────────────────────────────
// A DB hiccup (or, pre-prod-promotion, the migration simply not being live yet)
// must never crash a build or 500 a public page — degrade to "no guides yet"
// instead, same as the empty-state /resources already renders when nothing is
// published. Every other function in this module intentionally throws; these
// two exist specifically for public route/generateStaticParams call sites.

export async function listPillarsSafe(supabase: Client): Promise<SeoPillar[]> {
  try {
    return await listPillars(supabase);
  } catch {
    return [];
  }
}

export async function listSpokesSafe(
  supabase: Client,
  pillarSlug?: string,
): Promise<SeoSpoke[]> {
  try {
    return await listSpokes(supabase, pillarSlug);
  } catch {
    return [];
  }
}
