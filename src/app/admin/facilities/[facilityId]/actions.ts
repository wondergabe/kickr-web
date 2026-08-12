"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  repriceSlot,
  updateFieldDefaultPrice,
  setSlotClosed,
} from "@/lib/db/facilities";

export type RepriceState = { ok?: boolean; error?: string };

/**
 * Sets a session's field cost on behalf of the signed-in manager. Authorization,
 * the re-quote of any attached game, and the paid-player lock all live in the DB
 * (update_slot_price); this validates input and surfaces the DB's message on any
 * violation.
 */
export async function repriceSlotAction(
  _prev: RepriceState,
  formData: FormData,
): Promise<RepriceState> {
  const slotId = String(formData.get("slotId") ?? "");
  const facilityId = String(formData.get("facilityId") ?? "");
  const price = Number(formData.get("price"));

  if (!slotId || Number.isNaN(price) || price < 0) {
    return { error: "Enter a valid field cost (0 or more)." };
  }

  const supabase = await createClient();
  try {
    await repriceSlot(supabase, slotId, price);
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "Could not update the field cost.",
    };
  }

  if (facilityId) revalidatePath(`/admin/facilities/${facilityId}`);
  return { ok: true };
}

/** Sets a field's default price on behalf of the signed-in manager. */
export async function updateFieldPriceAction(
  _prev: RepriceState,
  formData: FormData,
): Promise<RepriceState> {
  const fieldId = String(formData.get("fieldId") ?? "");
  const facilityId = String(formData.get("facilityId") ?? "");
  const price = Number(formData.get("price"));

  if (!fieldId || Number.isNaN(price) || price < 0) {
    return { error: "Enter a valid price (0 or more)." };
  }

  const supabase = await createClient();
  try {
    await updateFieldDefaultPrice(supabase, fieldId, price);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not update the field.",
    };
  }

  if (facilityId) revalidatePath(`/admin/facilities/${facilityId}`);
  return { ok: true };
}

/** Opens or closes a slot (takes it off / puts it back on the board). */
export async function toggleSlotAction(
  _prev: RepriceState,
  formData: FormData,
): Promise<RepriceState> {
  const slotId = String(formData.get("slotId") ?? "");
  const facilityId = String(formData.get("facilityId") ?? "");
  const closed = formData.get("closed") === "true";

  if (!slotId) return { error: "Missing slot." };

  const supabase = await createClient();
  try {
    await setSlotClosed(supabase, slotId, closed);
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Could not update the slot.",
    };
  }

  if (facilityId) revalidatePath(`/admin/facilities/${facilityId}`);
  return { ok: true };
}
