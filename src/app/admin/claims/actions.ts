"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { submitFacilityClaim, reviewClaim } from "./data";

export type ClaimState = { ok?: boolean; error?: string };

/** Submits a pending claim on an existing facility for the signed-in user. */
export async function submitClaimAction(
  _prev: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const facilityId = String(formData.get("facilityId") ?? "");
  const claimantName = String(formData.get("claimantName") ?? "").trim();
  const claimantRole = String(formData.get("claimantRole") ?? "").trim();
  const contactEmail = String(formData.get("contactEmail") ?? "").trim();
  const contactPhone = String(formData.get("contactPhone") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!facilityId) return { error: "Choose the facility you manage." };
  if (!claimantName || !claimantRole) {
    return { error: "Tell us your name and your role at the venue." };
  }
  if (!contactEmail && !contactPhone) {
    return { error: "Add a work email or phone we can verify you with." };
  }

  const supabase = await createClient();
  try {
    await submitFacilityClaim(supabase, {
      facilityId,
      claimantName,
      claimantRole,
      contactEmail,
      contactPhone,
      message,
    });
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not submit your claim.",
    };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/claim");
  return { ok: true };
}

/** Operator-only: approve a claim (grants the manager link) or reject it. */
export async function reviewClaimAction(
  _prev: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const claimId = String(formData.get("claimId") ?? "");
  const approve = formData.get("decision") === "approve";
  const note = String(formData.get("note") ?? "").trim() || undefined;

  if (!claimId) return { error: "Missing claim." };

  const supabase = await createClient();
  try {
    await reviewClaim(supabase, claimId, approve, note);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not update the claim.",
    };
  }

  revalidatePath("/admin/claims");
  return { ok: true };
}
