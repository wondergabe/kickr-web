import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * True when the signed-in user may author the public website.
 *
 * Deliberately NOT the same role as isOperator() (`portal_operators`), which
 * gates the claims and verification queues. Splitting the two is the point of
 * the CMS operator isolation spec — a facility-portal operator must not be able
 * to publish. Fails closed on RPC error.
 */
export async function isCmsOperator(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_cms_operator");
  if (error) return false;
  return data === true;
}
