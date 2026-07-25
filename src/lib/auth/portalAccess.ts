import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isPortalAdmin } from "@/lib/db/portal";

/**
 * Who belongs in the facility portal.
 *
 * The website and the iOS app share one Supabase auth pool, so a player's app
 * credentials would otherwise sign them into the portal. Players have no reason
 * to be here — the app is their whole product — so the portal's sign-in surfaces
 * refuse accounts with no facility-side relationship.
 *
 * The rule is about the ACCOUNT, not about where it was created: one email can
 * be both a player in the app and a manager here, and staying signed in on both
 * is the point. An account is portal-side if any of these hold:
 *
 *  1. it was created on the portal's sign-up form (`role: "manager"` metadata),
 *  2. it manages a facility or is the operator (`is_portal_admin()`), or
 *  3. it has a facility claim on file — i.e. it's mid-onboarding.
 *
 * (2) is what lets an app-created account through the moment its claim is
 * approved. Fails closed: any error reads as "not portal-side".
 */

/** The slice of a Supabase user this check reads. */
export interface PortalAccount {
  user_metadata?: Record<string, unknown> | null;
}

export async function hasPortalAccess(
  supabase: SupabaseClient<Database>,
  user: PortalAccount | null,
): Promise<boolean> {
  if (!user) return false;
  if (user.user_metadata?.role === "manager") return true;
  if (await isPortalAdmin(supabase)) return true;
  return hasFacilityClaim(supabase);
}

/**
 * Existence probe for the caller's claim. Deliberately not `getMyClaim` — that
 * throws, and a portal without the claims migration applied yet (prod, until
 * promotion) must read as "no claim" rather than locking every manager out.
 */
async function hasFacilityClaim(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("my_facility_claim");
  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}
