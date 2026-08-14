"use server";

import { revalidatePath } from "next/cache";
import { isOperator } from "@/lib/db/claims";
import {
  cancelGame,
  createAssignedGame,
  createBookedGame,
  createBookedVenue,
} from "@/lib/db/games";
import { createClient } from "@/lib/supabase/server";
import {
  parseCreateBookedGameForm,
  parseCreateVenueForm,
} from "./bookedGameForm";
import { parseCreateGameForm } from "./gameForm";

export type CreateGameState = {
  ok?: boolean;
  matchId?: string;
  message?: string;
  error?: string;
};

export type CancelGameState = {
  ok?: boolean;
  message?: string;
  error?: string;
  /** Set when Stripe rejected at least one refund; the money needs a human. */
  needsAttention?: boolean;
};

export type CreateVenueState = {
  ok?: boolean;
  facilityId?: string;
  message?: string;
  error?: string;
};

function revalidateOperatorViews(): void {
  revalidatePath("/admin/games");
  revalidatePath("/admin");
}

export async function createAssignedGameAction(
  _previous: CreateGameState,
  formData: FormData,
): Promise<CreateGameState> {
  const parsed = parseCreateGameForm({
    slotId: String(formData.get("slotId") ?? ""),
    hostId: String(formData.get("hostId") ?? ""),
    skillLevel: String(formData.get("skillLevel") ?? ""),
    genderMix: String(formData.get("genderMix") ?? ""),
    playerCap: String(formData.get("playerCap") ?? ""),
    minPlayers: String(formData.get("minPlayers") ?? ""),
    description: String(formData.get("description") ?? ""),
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  // Re-check inside the mutation boundary. The page guard is presentation only,
  // and Server Actions are independently callable POST endpoints.
  if (!(await isOperator(supabase))) {
    return { error: "Only a kickr operator can create and assign games." };
  }

  try {
    const matchId = await createAssignedGame(supabase, parsed.value);
    revalidateOperatorViews();
    return {
      ok: true,
      matchId,
      message: "Game created and host assigned.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Could not create and assign the game.",
    };
  }
}

/**
 * Publishes a game at a kickr-booked venue straight from a date and time. No
 * slot has to exist first — the venue runs its own booking system and kickr
 * settles with it after the game.
 */
export async function createBookedGameAction(
  _previous: CreateGameState,
  formData: FormData,
): Promise<CreateGameState> {
  const parsed = parseCreateBookedGameForm({
    facilityId: String(formData.get("facilityId") ?? ""),
    localDate: String(formData.get("localDate") ?? ""),
    localStart: String(formData.get("localStart") ?? ""),
    durationMinutes: String(formData.get("durationMinutes") ?? ""),
    fieldSize: String(formData.get("fieldSize") ?? ""),
    fieldCost: String(formData.get("fieldCost") ?? ""),
    hostId: String(formData.get("hostId") ?? ""),
    skillLevel: String(formData.get("skillLevel") ?? ""),
    genderMix: String(formData.get("genderMix") ?? ""),
    playerCap: String(formData.get("playerCap") ?? ""),
    minPlayers: String(formData.get("minPlayers") ?? ""),
    description: String(formData.get("description") ?? ""),
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  // Re-check inside the mutation boundary. The page guard is presentation only,
  // and Server Actions are independently callable POST endpoints.
  if (!(await isOperator(supabase))) {
    return { error: "Only a kickr operator can publish games." };
  }

  try {
    const matchId = await createBookedGame(supabase, parsed.value);
    revalidateOperatorViews();
    return { ok: true, matchId, message: "Game published." };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Could not publish the game.",
    };
  }
}

/** Adds a venue kickr books by hand, so it can be picked in the publish form. */
export async function createBookedVenueAction(
  _previous: CreateVenueState,
  formData: FormData,
): Promise<CreateVenueState> {
  const parsed = parseCreateVenueForm({
    name: String(formData.get("name") ?? ""),
    city: String(formData.get("city") ?? ""),
    address: String(formData.get("address") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
  });
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  if (!(await isOperator(supabase))) {
    return { error: "Only a kickr operator can add a venue." };
  }

  try {
    const facilityId = await createBookedVenue(supabase, parsed.value);
    revalidateOperatorViews();
    return {
      ok: true,
      facilityId,
      message: `${parsed.value.name} is ready to book.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Could not add the venue.",
    };
  }
}

/**
 * Cancels a game and refunds everyone who paid.
 *
 * Cancelling is the only removal offered on purpose — see `cancelGame`. The
 * partial-failure case is reported rather than hidden: if Stripe rejects a
 * refund the game is still cancelled, but somebody is owed money.
 */
export async function cancelGameAction(
  _previous: CancelGameState,
  formData: FormData,
): Promise<CancelGameState> {
  const matchId = String(formData.get("matchId") ?? "").trim();
  if (!matchId) return { error: "Choose a game to cancel." };
  const reason = String(formData.get("reason") ?? "").trim();

  const supabase = await createClient();
  // Re-check inside the mutation boundary. The page guard is presentation only,
  // and Server Actions are independently callable POST endpoints.
  if (!(await isOperator(supabase))) {
    return { error: "Only a kickr operator can cancel games." };
  }

  try {
    const result = await cancelGame(supabase, {
      matchId,
      reason: reason || null,
    });
    revalidateOperatorViews();

    if (result.alreadyCancelled) {
      return { ok: true, message: "That game was already cancelled." };
    }
    if (result.failedCount > 0) {
      return {
        ok: true,
        needsAttention: true,
        message:
          `Game cancelled, but ${result.failedCount} refund` +
          `${result.failedCount === 1 ? "" : "s"} failed in Stripe. ` +
          "Those players are still owed their money — check the payment ledger.",
      };
    }
    return {
      ok: true,
      message:
        result.refundedCount > 0
          ? `Game cancelled and ${result.refundedCount} player` +
            `${result.refundedCount === 1 ? "" : "s"} refunded in full.`
          : "Game cancelled. Nobody had paid, so there was nothing to refund.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Could not cancel the game.",
    };
  }
}
