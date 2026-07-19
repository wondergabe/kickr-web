import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * True if the signed-in user may access the /admin portal — an active facility
 * manager OR a portal operator (specs A7/A8). Backed by the SECURITY DEFINER
 * `is_portal_admin()` function, the single portal role check. Fails closed: any
 * error is treated as "no access".
 */
export async function isPortalAdmin(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_portal_admin");
  if (error) return false;
  return data === true;
}
