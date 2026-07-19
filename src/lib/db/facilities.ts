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
