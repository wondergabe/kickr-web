import { browserClient } from "@/lib/supabase/browser";

/**
 * Puts a file in the public `cms-media` bucket and hands back its public URL.
 * Runs with the operator's own session — the bucket's insert policy is what
 * actually gates this, so a signed-out or non-operator upload fails at the DB.
 *
 * Shared by the rich-text editor's image button and the block editor's image
 * fields, so both name and cache files the same way.
 */
export async function uploadCmsMedia(file: File): Promise<string> {
  const supabase = browserClient();
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const key = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage
    .from("cms-media")
    .upload(key, file, { cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return supabase.storage.from("cms-media").getPublicUrl(key).data.publicUrl;
}

export const UPLOAD_FAILED = "Upload failed — are you signed in as the operator?";
