"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  upsertPageMeta,
  deletePageMeta,
  upsertFaq,
  deleteFaq,
  upsertPillar,
  deletePillar,
  upsertSpoke,
  deleteSpoke,
  type FaqGroup,
} from "@/lib/db/seo";
import { textToParagraphs, textToSections } from "./sectionsText";
import { isEditablePath } from "./editablePages";

export type SeoActionState = { ok?: boolean; error?: string };

/** Every route a page-meta override or a resources change can appear on. */
function revalidatePublicRoutes(paths: string[]) {
  for (const path of paths) revalidatePath(path);
}

// ── Page meta ────────────────────────────────────────────────────────────────

export async function savePageMetaAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const path = String(formData.get("path") ?? "");
  const title = String(formData.get("title") ?? "");
  const description = String(formData.get("description") ?? "");

  // seo_page_meta covers coded routes only — see editablePages.ts. Writing a
  // row for anything else produces a setting that saves and then does nothing.
  if (!isEditablePath(path)) {
    return { error: "That page is not editable here." };
  }

  const supabase = await createClient();
  try {
    if (!title.trim() && !description.trim()) {
      await deletePageMeta(supabase, path);
    } else {
      await upsertPageMeta(supabase, path, title, description);
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  revalidatePath(path);
  return { ok: true };
}

// ── FAQs ─────────────────────────────────────────────────────────────────────

const FAQ_GROUP_PATH: Record<FaqGroup, string> = {
  home: "/",
  facilities: "/facilities",
};

export async function saveFaqAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const group = String(formData.get("group") ?? "") as FaqGroup;
  const question = String(formData.get("question") ?? "");
  const answer = String(formData.get("answer") ?? "");
  const sortOrder = Number(formData.get("sortOrder") ?? 0);
  const id = String(formData.get("id") ?? "") || undefined;

  const supabase = await createClient();
  try {
    await upsertFaq(supabase, { id, group, question, answer, sortOrder });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  revalidatePath(FAQ_GROUP_PATH[group]);
  return { ok: true };
}

export async function deleteFaqAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const id = String(formData.get("id") ?? "");
  const group = String(formData.get("group") ?? "") as FaqGroup;

  const supabase = await createClient();
  try {
    await deleteFaq(supabase, id);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not delete." };
  }

  revalidatePath(FAQ_GROUP_PATH[group]);
  return { ok: true };
}

// ── Resources: pillars ──────────────────────────────────────────────────────

export async function savePillarAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const slug = String(formData.get("slug") ?? "");
  const title = String(formData.get("title") ?? "");
  const metaDescription = String(formData.get("metaDescription") ?? "");
  const quickAnswer = String(formData.get("quickAnswer") ?? "");
  const anchor = String(formData.get("anchor") ?? "");
  const introText = String(formData.get("intro") ?? "");
  const sectionsText = String(formData.get("sections") ?? "");
  const sortOrder = Number(formData.get("sortOrder") ?? 0);

  const supabase = await createClient();
  try {
    await upsertPillar(supabase, {
      slug,
      title,
      metaDescription,
      quickAnswer,
      anchor,
      intro: textToParagraphs(introText),
      sections: textToSections(sectionsText),
      sortOrder,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  revalidatePublicRoutes(["/resources", `/resources/${slug}`, "/resources/sitemap.xml"]);
  return { ok: true };
}

export async function deletePillarAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const slug = String(formData.get("slug") ?? "");

  const supabase = await createClient();
  try {
    await deletePillar(supabase, slug);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not delete." };
  }

  revalidatePublicRoutes(["/resources", `/resources/${slug}`, "/resources/sitemap.xml"]);
  return { ok: true };
}

// ── Resources: spokes ────────────────────────────────────────────────────────

export async function saveSpokeAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const pillarSlug = String(formData.get("pillarSlug") ?? "");
  const slug = String(formData.get("slug") ?? "");
  const title = String(formData.get("title") ?? "");
  const metaDescription = String(formData.get("metaDescription") ?? "");
  const quickAnswer = String(formData.get("quickAnswer") ?? "");
  const anchor = String(formData.get("anchor") ?? "");
  const sectionsText = String(formData.get("sections") ?? "");
  const sortOrder = Number(formData.get("sortOrder") ?? 0);

  const supabase = await createClient();
  try {
    await upsertSpoke(supabase, {
      pillarSlug,
      slug,
      title,
      metaDescription,
      quickAnswer,
      anchor,
      sections: textToSections(sectionsText),
      sortOrder,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  revalidatePublicRoutes([
    `/resources/${pillarSlug}`,
    `/resources/${pillarSlug}/${slug}`,
    "/resources/sitemap.xml",
  ]);
  return { ok: true };
}

export async function deleteSpokeAction(
  _prev: SeoActionState,
  formData: FormData,
): Promise<SeoActionState> {
  const pillarSlug = String(formData.get("pillarSlug") ?? "");
  const slug = String(formData.get("slug") ?? "");

  const supabase = await createClient();
  try {
    await deleteSpoke(supabase, pillarSlug, slug);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not delete." };
  }

  revalidatePublicRoutes([
    `/resources/${pillarSlug}`,
    `/resources/${pillarSlug}/${slug}`,
    "/resources/sitemap.xml",
  ]);
  return { ok: true };
}
