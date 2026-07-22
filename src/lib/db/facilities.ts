import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Facility = Database["public"]["Tables"]["facilities"]["Row"];
export type Field = Database["public"]["Tables"]["fields"]["Row"];
export type Slot = Database["public"]["Tables"]["slots"]["Row"];

/**
 * Facilities the signed-in user may manage — their own for a manager, all for the
 * operator, none for anyone else (specs A8/A9). Backed by list_managed_facilities(),
 * which filters through the central can_manage_facility() helper in the database.
 */
export async function listManagedFacilities(
  supabase: SupabaseClient<Database>,
): Promise<Facility[]> {
  const { data, error } = await supabase.rpc("list_managed_facilities");
  if (error) throw new Error(`Failed to load facilities: ${error.message}`);
  return data ?? [];
}

export interface FacilityDashboard {
  upcomingOpenSlots: number;
  claimedMatchesUpcoming: number;
  confirmedPlayers7d: number;
  fillRate7d: number;
}

/**
 * At-a-glance stats for a facility (last 7 days + upcoming), via the existing
 * facility_dashboard RPC — which asserts the caller manages the facility, so a
 * non-manager call throws. Returns null if the RPC yields no row.
 */
export async function getFacilityDashboard(
  supabase: SupabaseClient<Database>,
  facilityId: string,
): Promise<FacilityDashboard | null> {
  const { data, error } = await supabase.rpc("facility_dashboard", {
    p_facility_id: facilityId,
  });
  if (error) throw new Error(`Failed to load dashboard: ${error.message}`);
  const row = data?.[0];
  if (!row) return null;
  return {
    upcomingOpenSlots: row.upcoming_open_slots,
    claimedMatchesUpcoming: row.claimed_matches_upcoming,
    confirmedPlayers7d: row.confirmed_players_7d,
    fillRate7d: Number(row.fill_rate_7d),
  };
}

/** A facility's fields (SELECT is open to authenticated; the page gates by ownership). */
export async function listFacilityFields(
  supabase: SupabaseClient<Database>,
  facilityId: string,
): Promise<Field[]> {
  const { data, error } = await supabase
    .from("fields")
    .select("*")
    .eq("facility_id", facilityId)
    .order("name");
  if (error) throw new Error(`Failed to load fields: ${error.message}`);
  return data ?? [];
}

/** A facility's upcoming slots (soonest first). */
export async function listUpcomingSlots(
  supabase: SupabaseClient<Database>,
  facilityId: string,
): Promise<Slot[]> {
  const { data, error } = await supabase
    .from("slots")
    .select("*")
    .eq("facility_id", facilityId)
    .gte("start_time", new Date().toISOString())
    .order("start_time")
    .limit(200);
  if (error) throw new Error(`Failed to load slots: ${error.message}`);
  return data ?? [];
}

/**
 * Reprices a slot via the guarded update_slot_price RPC, which asserts the caller
 * manages the facility and refuses a slot that isn't open/unreserved. Throws the
 * DB's message on any violation.
 */
export async function repriceSlot(
  supabase: SupabaseClient<Database>,
  slotId: string,
  newPrice: number,
): Promise<void> {
  const { error } = await supabase.rpc("update_slot_price", {
    p_slot_id: slotId,
    p_new_price: newPrice,
  });
  if (error) throw new Error(error.message);
}

/**
 * Sets a field's default price. RLS gates ownership — a caller who doesn't manage
 * the facility updates zero rows, which we surface as an error (not a silent no-op).
 */
export async function updateFieldDefaultPrice(
  supabase: SupabaseClient<Database>,
  fieldId: string,
  newPrice: number,
): Promise<void> {
  const { data, error } = await supabase
    .from("fields")
    .update({ default_price: newPrice })
    .eq("id", fieldId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error("You don't have permission to edit this field.");
  }
}

/**
 * Takes an open slot off the board (closed) or puts a closed one back. The status
 * filter guarantees a claimed/reserved slot is never touched; RLS gates ownership.
 */
export async function setSlotClosed(
  supabase: SupabaseClient<Database>,
  slotId: string,
  closed: boolean,
): Promise<void> {
  const from = closed ? "open" : "closed";
  const to = closed ? "closed" : "open";
  const { data, error } = await supabase
    .from("slots")
    .update({ status: to })
    .eq("id", slotId)
    .eq("status", from)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) {
    throw new Error(
      closed
        ? "Only an open slot can be closed."
        : "Only a closed slot can be reopened.",
    );
  }
}

export interface FacilityMetadataInput {
  facilityId: string;
  name: string;
  address: string | null;
  city: string | null;
  zip: string | null;
  facilityType: string | null;
  tier: number | null;
  offerings: string[];
}

/**
 * Operator-only: every facility awaiting verification, via the guarded
 * list_unverified_facilities RPC (mirrors the claims queue's operator gating).
 */
export async function listUnverifiedFacilities(
  supabase: SupabaseClient<Database>,
): Promise<Facility[]> {
  const { data, error } = await supabase.rpc("list_unverified_facilities");
  if (error) throw new Error(error.message);
  return (data ?? []) as Facility[];
}

/**
 * Operator-only: marks a facility verified/unverified via the guarded
 * verify_facility RPC. Throws the DB's message verbatim on violation.
 */
export async function verifyFacility(
  supabase: SupabaseClient<Database>,
  facilityId: string,
  verified: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("verify_facility", {
    p_facility_id: facilityId,
    p_verified: verified,
  });
  if (error) throw new Error(error.message);
}

/**
 * Operator-only: edits a facility's directory metadata via the guarded
 * update_facility_metadata RPC. Throws the DB's message verbatim on violation.
 */
export async function updateFacilityMetadata(
  supabase: SupabaseClient<Database>,
  input: FacilityMetadataInput,
): Promise<void> {
  const { error } = await supabase.rpc("update_facility_metadata", {
    p_facility_id: input.facilityId,
    p_name: input.name,
    // The generated Args type marks these non-null, but the RPC (and the
    // underlying columns) genuinely accept null — see
    // supabase/pending/20260721140000_facility_verification.sql, which
    // checks `p_tier is not null` / `p_facility_type is not null` in-body.
    // Typegen just doesn't express param nullability; cast to match reality.
    p_address: input.address as string,
    p_city: input.city as string,
    p_zip: input.zip as string,
    p_facility_type: input.facilityType as string,
    p_tier: input.tier as number,
    p_offerings: input.offerings,
  });
  if (error) throw new Error(error.message);
}
