import { beforeEach, describe, expect, it, vi } from "vitest";

const { createAssignedGame, isOperator, revalidatePath } = vi.hoisted(() => ({
  createAssignedGame: vi.fn(),
  isOperator: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/db/games", () => ({
  createAssignedGame: (...args: unknown[]) => createAssignedGame(...args),
}));
vi.mock("@/lib/db/claims", () => ({
  isOperator: (...args: unknown[]) => isOperator(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ client: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import { createAssignedGameAction } from "./actions";

function validForm(): FormData {
  const form = new FormData();
  form.set("slotId", "11111111-1111-4111-8111-111111111111");
  form.set("hostId", "22222222-2222-4222-8222-222222222222");
  form.set("skillLevel", "all");
  form.set("genderMix", "coed");
  form.set("playerCap", "14");
  form.set("minPlayers", "12");
  form.set("description", "Bring pinnies.");
  form.set("idempotencyKey", "33333333-3333-4333-8333-333333333333");
  return form;
}

beforeEach(() => vi.clearAllMocks());

describe("createAssignedGameAction", () => {
  it("rejects invalid input without creating a client", async () => {
    const form = validForm();
    form.set("minPlayers", "20");

    await expect(createAssignedGameAction({}, form)).resolves.toEqual({
      error: "Minimum players cannot exceed the player cap.",
    });
    expect(isOperator).not.toHaveBeenCalled();
    expect(createAssignedGame).not.toHaveBeenCalled();
  });

  it("fails closed when a non-operator calls the action directly", async () => {
    isOperator.mockResolvedValue(false);

    await expect(createAssignedGameAction({}, validForm())).resolves.toEqual({
      error: "Only a kickr operator can create and assign games.",
    });
    expect(createAssignedGame).not.toHaveBeenCalled();
  });

  it("creates the assigned game and revalidates operator views", async () => {
    isOperator.mockResolvedValue(true);
    createAssignedGame.mockResolvedValue("44444444-4444-4444-8444-444444444444");

    await expect(createAssignedGameAction({}, validForm())).resolves.toEqual({
      ok: true,
      matchId: "44444444-4444-4444-8444-444444444444",
      message: "Game created and host assigned.",
    });
    expect(createAssignedGame).toHaveBeenCalledWith(
      { client: true },
      expect.objectContaining({
        playerCap: 14,
        minPlayers: 12,
        description: "Bring pinnies.",
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/admin/games");
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("surfaces database conflicts as an expected form error", async () => {
    isOperator.mockResolvedValue(true);
    createAssignedGame.mockRejectedValue(
      new Error("The selected host already has a game at this time."),
    );

    await expect(createAssignedGameAction({}, validForm())).resolves.toEqual({
      error: "The selected host already has a game at this time.",
    });
  });
});
