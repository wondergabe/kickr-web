import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Facility = Database["public"]["Tables"]["facilities"]["Row"];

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
