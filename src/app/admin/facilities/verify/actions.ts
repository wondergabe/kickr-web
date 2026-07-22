"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { verifyFacility, updateFacilityMetadata } from "./data";

export type VerifyState = { ok?: boolean; error?: string };

const PATH = "/admin/facilities/verify";

/**
 * Operator-only: flips a facility's verified flag via the guarded
 * verify_facility RPC (which also stamps verified_by/verified_at). Surfaces
 * the DB's message on any violation.
 */
export async function verifyFacilityAction(
  _prev: VerifyState,
  formData: FormData,
): Promise<VerifyState> {
  const facilityId = String(formData.get("facilityId") ?? "").trim();
  const verified = String(formData.get("verified") ?? "") === "true";

  if (!facilityId) return { error: "Missing facility." };

  const supabase = await createClient();
  try {
    await verifyFacility(supabase, facilityId, verified);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not update verification.",
    };
  }

  revalidatePath(PATH);
  return { ok: true };
}

/**
 * Operator-only: saves a facility's directory metadata via the guarded
 * update_facility_metadata RPC. `offerings` comes in as newline-separated text
 * (one per line); blank lines are dropped. Blank optional fields are saved as
 * null rather than empty strings.
 */
export async function updateFacilityMetadataAction(
  _prev: VerifyState,
  formData: FormData,
): Promise<VerifyState> {
  const facilityId = String(formData.get("facilityId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();

  if (!facilityId) return { error: "Missing facility." };
  if (!name) return { error: "Name is required." };

  const str = (key: string): string | null => {
    const value = String(formData.get(key) ?? "").trim();
    return value === "" ? null : value;
  };

  const tierRaw = str("tier");
  const tier = tierRaw === null ? null : Number(tierRaw);
  if (tier !== null && Number.isNaN(tier)) {
    return { error: "Tier must be a number." };
  }

  const offerings = String(formData.get("offerings") ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const supabase = await createClient();
  try {
    await updateFacilityMetadata(supabase, {
      facilityId,
      name,
      address: str("address"),
      city: str("city"),
      zip: str("zip"),
      facilityType: str("facilityType"),
      tier,
      offerings,
    });
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not save changes.",
    };
  }

  revalidatePath(PATH);
  return { ok: true };
}
