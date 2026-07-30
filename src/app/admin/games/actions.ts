"use server";

import { revalidatePath } from "next/cache";
import { isOperator } from "@/lib/db/claims";
import { createAssignedGame } from "@/lib/db/games";
import { createClient } from "@/lib/supabase/server";
import { parseCreateGameForm } from "./gameForm";

export type CreateGameState = {
  ok?: boolean;
  matchId?: string;
  message?: string;
  error?: string;
};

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
    revalidatePath("/admin/games");
    revalidatePath("/admin");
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
