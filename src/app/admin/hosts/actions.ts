"use server";

import { revalidatePath } from "next/cache";
import { isOperator } from "@/lib/db/claims";
import { reviewHostApplication } from "@/lib/db/hosts";
import { createClient } from "@/lib/supabase/server";

export type HostReviewState = { ok?: boolean; error?: string };

export async function reviewHostApplicationAction(
  _previous: HostReviewState,
  formData: FormData,
): Promise<HostReviewState> {
  const applicationId = String(formData.get("applicationId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim() || undefined;

  if (!applicationId) return { error: "Missing host application." };
  if (decision !== "approve" && decision !== "reject") {
    return { error: "Choose approve or reject." };
  }

  const supabase = await createClient();
  if (!(await isOperator(supabase))) {
    return { error: "Only a kickr operator can review host applications." };
  }

  try {
    await reviewHostApplication(
      supabase,
      applicationId,
      decision === "approve",
      note,
    );
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not review the host application.",
    };
  }

  revalidatePath("/admin/hosts");
  revalidatePath("/admin/games");
  return { ok: true };
}
