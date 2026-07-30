"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  isOperator,
  reviewClaim,
  reviewFacilityLead,
  submitFacilityClaim,
} from "./data";

export type ClaimState = {
  ok?: boolean;
  error?: string;
  facilityId?: string;
  message?: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

/** Operator-only: approve/create-or-link a facility request, or decline it. */
export async function reviewFacilityLeadAction(
  _prev: ClaimState,
  formData: FormData,
): Promise<ClaimState> {
  const leadId = String(formData.get("leadId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const noteValue = String(formData.get("note") ?? "").trim();

  if (!UUID_PATTERN.test(leadId)) {
    return { error: "Missing facility request." };
  }
  if (decision !== "approve" && decision !== "reject") {
    return { error: "Choose approve or decline." };
  }
  if (noteValue.length > 1000) {
    return { error: "Keep the private note under 1,000 characters." };
  }

  const supabase = await createClient();
  // The page guard is presentation only; Server Actions can be called directly.
  if (!(await isOperator(supabase))) {
    return {
      error: "Only the kickr operator can review facility requests.",
    };
  }

  const approve = decision === "approve";
  try {
    const facilityId = await reviewFacilityLead(
      supabase,
      leadId,
      approve,
      noteValue || undefined,
    );
    revalidatePath("/admin/claims");
    revalidatePath("/admin");
    return approve
      ? {
          ok: true,
          facilityId: facilityId ?? undefined,
          message: "Facility approved and added.",
        }
      : { ok: true, message: "Facility request declined." };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not update the facility request.",
    };
  }
}
