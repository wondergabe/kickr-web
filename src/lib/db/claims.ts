import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Facility claims — the manager self-onboarding flow (docs/CLAIMS_HANDOFF.md).
 * Each function maps 1:1 to a SECURITY DEFINER RPC on the shared Supabase
 * project (migration: supabase/pending/20260720154500_facility_claims.sql).
 * Write violations throw the database's message verbatim — the UI surfaces it.
 */

export type ClaimStatus = "pending" | "approved" | "rejected";

export interface FacilityClaim {
  id: string;
  facilityId: string;
  facilityName: string;
  facilityCity: string | null;
  userId: string;
  claimantName: string;
  claimantRole: string;
  contactEmail: string;
  contactPhone: string;
  message: string | null;
  status: ClaimStatus;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface ClaimableFacility {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  /** True if the signed-in user already manages it or has a live claim on it. */
  alreadyClaimed: boolean;
}

export interface SubmitClaimInput {
  facilityId: string;
  claimantName: string;
  claimantRole: string;
  contactEmail: string;
  contactPhone: string;
  message: string;
}

type Client = SupabaseClient<Database>;

/**
 * A claim row as my_facility_claim / list_facility_claims return it. Typegen
 * marks RETURNS TABLE columns non-null, but the underlying columns are nullable
 * — this type reflects the runtime truth so the mapper coalesces safely.
 */
interface ClaimRpcRow {
  id: string;
  facility_id: string;
  facility_name: string;
  facility_city: string | null;
  user_id: string;
  claimant_name: string;
  claimant_role: string;
  contact_email: string | null;
  contact_phone: string | null;
  message: string | null;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
}

function mapClaimRow(row: ClaimRpcRow): FacilityClaim {
  return {
    id: row.id,
    facilityId: row.facility_id,
    facilityName: row.facility_name,
    facilityCity: row.facility_city,
    userId: row.user_id,
    claimantName: row.claimant_name,
    claimantRole: row.claimant_role,
    contactEmail: row.contact_email ?? "",
    contactPhone: row.contact_phone ?? "",
    message: row.message,
    status: row.status as ClaimStatus,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
  };
}

/**
 * Existing kickr venues the user could claim, with `alreadyClaimed` set by the
 * database (the caller manages it, or has a pending/approved claim on it). The
 * optional query filters by facility name/city server-side; the claim page's
 * typeahead still filters client-side on the full list.
 */
export async function listClaimableFacilities(
  supabase: Client,
  query?: string,
): Promise<ClaimableFacility[]> {
  const q = query?.trim();
  const { data, error } = await supabase.rpc(
    "list_claimable_facilities",
    q ? { p_query: q } : {},
  );
  if (error) throw new Error(`Failed to load facilities: ${error.message}`);
  return (data ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    city: f.city,
    address: f.address,
    alreadyClaimed: f.already_claimed,
  }));
}

/** The signed-in user's current/most-recent claim, or null if they have none. */
export async function getMyClaim(supabase: Client): Promise<FacilityClaim | null> {
  const { data, error } = await supabase.rpc("my_facility_claim");
  if (error) throw new Error(`Failed to load your claim: ${error.message}`);
  const row = (data as ClaimRpcRow[] | null)?.[0];
  return row ? mapClaimRow(row) : null;
}

/** Submit a pending claim on a facility for the signed-in user. */
export async function submitFacilityClaim(
  supabase: Client,
  input: SubmitClaimInput,
): Promise<void> {
  const { error } = await supabase.rpc("submit_facility_claim", {
    p_facility_id: input.facilityId,
    p_name: input.claimantName,
    p_role: input.claimantRole,
    p_email: input.contactEmail,
    p_phone: input.contactPhone,
    p_message: input.message,
  });
  if (error) throw new Error(error.message);
}

/**
 * Whether the signed-in user is the operator (not just a manager). Gates the
 * claims review queue and its header link — managers never review claims.
 * Fails closed: any error is treated as "not the operator".
 */
export async function isOperator(supabase: Client): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_portal_operator");
  if (error) return false;
  return data === true;
}

/** Operator-only: every pending claim awaiting review, oldest first. */
export async function listPendingClaims(supabase: Client): Promise<FacilityClaim[]> {
  const { data, error } = await supabase.rpc("list_facility_claims");
  if (error) throw new Error(error.message);
  return ((data as ClaimRpcRow[] | null) ?? []).map(mapClaimRow);
}

/** Operator-only: approve (grants the manager link) or reject a claim. */
export async function reviewClaim(
  supabase: Client,
  claimId: string,
  approve: boolean,
  note?: string,
): Promise<void> {
  const { error } = await supabase.rpc("review_facility_claim", {
    p_claim_id: claimId,
    p_approve: approve,
    ...(note === undefined ? {} : { p_note: note }),
  });
  if (error) throw new Error(error.message);
}
