"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { upsertPage, setPageStatus, deletePage, type CmsStatus } from "@/lib/db/cms";
import { sanitizeCmsHtml } from "@/lib/cms/sanitize";
import { slugProblem } from "@/lib/cms/slug";

export type CmsFormState = { ok?: boolean; error?: string; slug?: string };

/** Revalidate everywhere a page's content or listing can appear. */
function revalidateForSlug(slug: string) {
  revalidatePath(`/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/cms");
}

/** Create or update a page. Body HTML is sanitized here before it is stored. */
export async function savePageAction(
  _prev: CmsFormState,
  formData: FormData,
): Promise<CmsFormState> {
  const slug = String(formData.get("slug") ?? "").trim();
  const title = String(formData.get("title") ?? "");
  const metaDescription = String(formData.get("metaDescription") ?? "");
  const ogImageUrl = String(formData.get("ogImageUrl") ?? "");
  const bodyHtml = sanitizeCmsHtml(String(formData.get("bodyHtml") ?? ""));
  const status = (String(formData.get("status") ?? "draft") as CmsStatus);

  const problem = slugProblem(slug);
  if (problem) return { error: problem };
  if (status !== "draft" && status !== "published") {
    return { error: "Invalid status." };
  }

  const supabase = await createClient();
  try {
    await upsertPage(supabase, {
      slug, title, metaDescription, ogImageUrl, bodyHtml, bodyJson: [], status,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save." };
  }

  revalidateForSlug(slug);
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
  try {
    await setPageStatus(supabase, slug, status);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update." };
  }

  revalidateForSlug(slug);
  return { ok: true, slug };
}

/** Delete a page, then return to the list. */
export async function deletePageAction(formData: FormData): Promise<void> {
  const slug = String(formData.get("slug") ?? "");
  const supabase = await createClient();
  await deletePage(supabase, slug);
  revalidateForSlug(slug);
  redirect("/admin/cms");
}
