"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { repriceSlot } from "@/lib/db/facilities";

export type RepriceState = { ok?: boolean; error?: string };

/**
 * Reprices a slot on behalf of the signed-in manager. Authorization and the
 * open/unreserved guards live in the DB (update_slot_price); this validates input
 * and surfaces the DB's message on any violation.
 */
export async function repriceSlotAction(
  _prev: RepriceState,
  formData: FormData,
): Promise<RepriceState> {
  const slotId = String(formData.get("slotId") ?? "");
  const facilityId = String(formData.get("facilityId") ?? "");
  const price = Number(formData.get("price"));

  if (!slotId || Number.isNaN(price) || price < 0) {
    return { error: "Enter a valid price (0 or more)." };
  }

  const supabase = await createClient();
  try {
    await repriceSlot(supabase, slotId, price);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not update the price.",
    };
  }

  if (facilityId) revalidatePath(`/admin/facilities/${facilityId}`);
  return { ok: true };
}
