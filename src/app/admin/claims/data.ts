import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/*
 * ─────────────────────────────────────────────────────────────────────────────
 * TEMPORARY FRONTEND SEAM — replace with `@/lib/db/claims` once the backend
 * session ships it (see docs/CLAIMS_HANDOFF.md). This module exists so the claim UI
 * compiles and renders its real empty/pending states today, WITHOUT this session
 * writing the facility_claims table, its RLS, or the RPCs — that's the backend
 * session's job, and it's the security-critical half.
 *
 * Contract (each maps 1:1 to a backend RPC in docs/CLAIMS_HANDOFF.md):
 *   listClaimableFacilities → list_claimable_facilities(p_query)
 *   getMyClaim              → my_facility_claim()
 *   submitFacilityClaim     → submit_facility_claim(...)
 *   listPendingClaims       → list_facility_claims()      [operator only]
 *   reviewClaim            → review_facility_claim(...)   [operator only]
 *
 * Status: listClaimableFacilities is genuinely wired (public facilities read).
 * The rest still stub — other reads return safe empties; writes throw a labeled
 * error so nothing silently "succeeds". When the backend module lands, delete the
 * stub bodies and re-export from `@/lib/db/claims`.
 * ─────────────────────────────────────────────────────────────────────────────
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

const NOT_CONNECTED =
  "Facility claims aren't connected to the database yet. The backend contract " +
  "in docs/CLAIMS_HANDOFF.md needs to be implemented before claims can be submitted.";

type Client = SupabaseClient<Database>;

/**
 * Existing kickr venues the user could claim. This one is genuinely wired: any
 * authenticated user may read the facilities table (RLS "Facilities are viewable
 * by authenticated users", USING(true)), so the manager-to-be can browse venues
 * before they're granted anything. We load all non-archived venues and let the
 * client typeahead filter — kickr is Colorado-only and the list is small.
 *
 * `alreadyClaimed` stays false until the backend's facility_claims table exists;
 * at that point `list_claimable_facilities` (docs/CLAIMS_HANDOFF.md) folds in the flag.
 */
export async function listClaimableFacilities(
  supabase: Client,
  _query?: string,
): Promise<ClaimableFacility[]> {
  const { data, error } = await supabase
    .from("facilities")
    .select("id, name, city, address")
    .neq("status", "archived")
    .order("name");
  if (error) throw new Error(`Failed to load facilities: ${error.message}`);
  return (data ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    city: f.city,
    address: f.address,
    alreadyClaimed: false,
  }));
}

/** The signed-in user's current/most-recent claim, or null if they have none. */
export async function getMyClaim(_supabase: Client): Promise<FacilityClaim | null> {
  return null;
}

/** Submit a pending claim on a facility for the signed-in user. */
export async function submitFacilityClaim(
  _supabase: Client,
  _input: SubmitClaimInput,
): Promise<void> {
  throw new Error(NOT_CONNECTED);
}

/**
 * Whether the signed-in user is the operator (not just a manager). Gates the
 * claims review queue and its header link — managers never review claims.
 * Backend: `is_portal_operator()` / a portal_operators lookup.
 */
export async function isOperator(_supabase: Client): Promise<boolean> {
  return false;
}

/** Operator-only: every pending claim awaiting review. */
export async function listPendingClaims(
  _supabase: Client,
): Promise<FacilityClaim[]> {
  return [];
}

/** Operator-only: approve (grants the manager link) or reject a claim. */
export async function reviewClaim(
  _supabase: Client,
  _claimId: string,
  _approve: boolean,
  _note?: string,
): Promise<void> {
  throw new Error(NOT_CONNECTED);
}
