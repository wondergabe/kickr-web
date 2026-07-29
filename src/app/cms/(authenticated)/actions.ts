"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  upsertPage,
  setPageStatus,
  deletePage,
  getPageSafe,
  type CmsStatus,
} from "@/lib/db/cms";
import { sanitizeCmsHtml } from "@/lib/cms/sanitize";
import {
  parseAndSanitizeBlocks,
  parseBlocksAsAuthored,
} from "@/lib/cms/blocks/sanitizeBlocks";
import { slugProblem, categoryProblem } from "@/lib/cms/slug";
import { runSeoChecks } from "@/lib/cms/seo/checks";
import { parseJsonLd, jsonLdTypes } from "@/lib/cms/jsonLd";
import { cmsPagePath } from "@/lib/cms/path";

export type CmsFormState = { ok?: boolean; error?: string; slug?: string };

/** Revalidate everywhere a page's content or listing can appear. */
function revalidateForPage(category: string | null, slug: string) {
  revalidatePath(cmsPagePath(category, slug));
  revalidatePath("/sitemap.xml");
  revalidatePath("/cms");
}

/**
 * Create or update a page. The body arrives as the block editor's JSON and is
 * sanitized here — this is the only door into the table, so a block that can't
 * render safely never reaches the database.
 *
 * `bodyHtml` is still accepted for pages authored before the page builder; the
 * renderer prefers blocks and falls back to it when there are none.
 */
export async function savePageAction(
  _prev: CmsFormState,
  formData: FormData,
): Promise<CmsFormState> {
  const slug = String(formData.get("slug") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const title = String(formData.get("title") ?? "");
  const metaDescription = String(formData.get("metaDescription") ?? "");
  const ogImageUrl = String(formData.get("ogImageUrl") ?? "");
  const rawBodyJson = String(formData.get("bodyJson") ?? "[]");
  const bodyJson = parseAndSanitizeBlocks(rawBodyJson);
  // Once a page has blocks it is a built page; the legacy body would only be
  // dead weight the renderer never reaches.
  const bodyHtml =
    bodyJson.length > 0 ? "" : sanitizeCmsHtml(String(formData.get("bodyHtml") ?? ""));
  const status = (String(formData.get("status") ?? "draft") as CmsStatus);
  const pageType = formData.get("pageType") === "article" ? "article" : "page";
  const authorName = String(formData.get("authorName") ?? "");
  const canonicalUrl = String(formData.get("canonicalUrl") ?? "");
  const noindex = formData.get("noindex") === "on";
  const isTemplate = formData.get("isTemplate") === "on";
  const templateLabel = String(formData.get("templateLabel") ?? "");
  const headline = String(formData.get("headline") ?? "");
  const pageCss = String(formData.get("pageCss") ?? "");
  const pageJs = String(formData.get("pageJs") ?? "");
  const parsedJsonLd = parseJsonLd(String(formData.get("jsonLd") ?? ""));

  const problem = slugProblem(slug);
  if (problem) return { error: problem };
  const catProblem = categoryProblem(category);
  if (catProblem) return { error: catProblem };
  if (status !== "draft" && status !== "published") {
    return { error: "Invalid status." };
  }
  if (!parsedJsonLd.ok) return { error: `JSON-LD: ${parsedJsonLd.error}` };
  if (pageCss.length > 40000) return { error: "Page CSS must be 40000 characters or fewer." };
  if (pageJs.length > 40000) return { error: "Page JavaScript must be 40000 characters or fewer." };

  // The panel is advice; this is the gate. A client that skipped the warnings —
  // or never ran them — still can't publish a page with a broken outline.
  //
  // Checked against the blocks AS AUTHORED, not the sanitized ones the row
  // stores. The panel judges what the operator typed, and the gate has to
  // judge the same thing or the two disagree — sanitizing drops markup the
  // checks have opinions about (a second heading inside a stripped tag, an
  // <img> with no alt), and a gate that can't see it can't fire on it.
  if (status === "published") {
    const blocking = runSeoChecks({
      title,
      metaDescription,
      ogImageUrl,
      blocks: parseBlocksAsAuthored(rawBodyJson),
      pageType,
      jsonLdTypes: jsonLdTypes(parsedJsonLd.value),
    }).filter((c) => c.severity === "error");
    if (blocking.length > 0) {
      return { error: blocking.map((c) => c.message).join(" ") };
    }
  }

  const supabase = await createClient();
  // Read the existing row before writing: if the category is changing, the
  // OLD composite path is still ISR-cached and must be revalidated too, or
  // it keeps serving the full page from cache for up to `revalidate` seconds
  // after the category no longer matches it — the same page live at two
  // URLs, which is exactly what loadPage's category check is meant to rule
  // out. A page that doesn't exist yet (create, not edit) has no old path.
  const existing = await getPageSafe(supabase, slug);
  try {
    await upsertPage(supabase, {
      slug, title, metaDescription, ogImageUrl, bodyHtml, bodyJson, status,
      pageType, authorName, canonicalUrl, noindex, isTemplate, templateLabel,
      category,
      headline, pageCss, pageJs, jsonLd: parsedJsonLd.value,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  const newCategory = category || null;
  if (existing && (existing.category ?? null) !== newCategory) {
    revalidateForPage(existing.category ?? null, slug);
  }
  revalidateForPage(newCategory, slug);
  return { ok: true, slug };
}

/** Publish or unpublish from the list or the editor. */
export async function setStatusAction(
  _prev: CmsFormState,
  formData: FormData,
): Promise<CmsFormState> {
  const slug = String(formData.get("slug") ?? "");
  const status = String(formData.get("status") ?? "") as CmsStatus;

  const supabase = await createClient();
  // The page's path depends on its category, and status/delete forms only carry
  // a slug — read it back so the right URL is revalidated, not just "/{slug}".
  const existing = await getPageSafe(supabase, slug);
  try {
    await setPageStatus(supabase, slug, status);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update." };
  }
  // Outside the try: a revalidatePath throw here must not report "Could not
  // update" for an update that already succeeded.
  revalidateForPage(existing?.category ?? null, slug);

  return { ok: true, slug };
}

/** Delete a page, then return to the list. */
export async function deletePageAction(formData: FormData): Promise<void> {
  const slug = String(formData.get("slug") ?? "");
  const supabase = await createClient();
  // Read before delete: once the row is gone, its category is unknowable, and a
  // page that can't be read shouldn't stop the delete from completing.
  const existing = await getPageSafe(supabase, slug);
  await deletePage(supabase, slug);
  revalidateForPage(existing?.category ?? null, slug);
  redirect("/cms");
}
