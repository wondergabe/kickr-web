import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  cancelGame,
  createAssignedGame,
  createBookedGame,
  createBookedVenue,
  isOperator,
  revalidatePath,
} = vi.hoisted(() => ({
  cancelGame: vi.fn(),
  createAssignedGame: vi.fn(),
  createBookedGame: vi.fn(),
  createBookedVenue: vi.fn(),
  isOperator: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/db/games", () => ({
  cancelGame: (...args: unknown[]) => cancelGame(...args),
  createAssignedGame: (...args: unknown[]) => createAssignedGame(...args),
  createBookedGame: (...args: unknown[]) => createBookedGame(...args),
  createBookedVenue: (...args: unknown[]) => createBookedVenue(...args),
}));
vi.mock("@/lib/db/claims", () => ({
  isOperator: (...args: unknown[]) => isOperator(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ client: true })),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

import {
  cancelGameAction,
  createAssignedGameAction,
  createBookedGameAction,
  createBookedVenueAction,
} from "./actions";

function validBookedForm(): FormData {
  const form = new FormData();
  form.set("facilityId", "11111111-1111-4111-8111-111111111111");
  form.set("localDate", "2026-09-04");
  form.set("localStart", "19:30");
  form.set("durationMinutes", "60");
  form.set("fieldSize", "5v5");
  form.set("fieldCost", "210");
  form.set("hostId", "22222222-2222-4222-8222-222222222222");
  form.set("skillLevel", "all");
  form.set("genderMix", "coed");
  form.set("playerCap", "10");
  form.set("minPlayers", "8");
  form.set("description", "Turf shoes.");
  form.set("idempotencyKey", "33333333-3333-4333-8333-333333333333");
  return form;
}

function validVenueForm(): FormData {
  const form = new FormData();
  form.set("name", "TOCA Foothills");
  form.set("city", "Lakewood");
  form.set("address", "");
  form.set("timezone", "America/Denver");
  return form;
}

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

describe("createBookedGameAction", () => {
  it("rejects invalid input without creating a client", async () => {
    const form = validBookedForm();
    form.set("localStart", "half past seven");

    await expect(createBookedGameAction({}, form)).resolves.toEqual({
      error: "Choose the kickoff time.",
    });
    expect(isOperator).not.toHaveBeenCalled();
    expect(createBookedGame).not.toHaveBeenCalled();
  });

  it("fails closed when a non-operator calls the action directly", async () => {
    isOperator.mockResolvedValue(false);

    await expect(
      createBookedGameAction({}, validBookedForm()),
    ).resolves.toEqual({ error: "Only a kickr operator can publish games." });
    expect(createBookedGame).not.toHaveBeenCalled();
  });

  it("publishes the game and revalidates operator views", async () => {
    isOperator.mockResolvedValue(true);
    createBookedGame.mockResolvedValue("44444444-4444-4444-8444-444444444444");

    await expect(
      createBookedGameAction({}, validBookedForm()),
    ).resolves.toEqual({
      ok: true,
      matchId: "44444444-4444-4444-8444-444444444444",
      message: "Game published.",
    });
    expect(createBookedGame).toHaveBeenCalledWith(
      { client: true },
      expect.objectContaining({
        localDate: "2026-09-04",
        localStart: "19:30",
        durationMinutes: 60,
        fieldCost: 210,
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/admin/games");
    expect(revalidatePath).toHaveBeenCalledWith("/admin");
  });

  it("surfaces a double-booked field as an expected form error", async () => {
    isOperator.mockResolvedValue(true);
    createBookedGame.mockRejectedValue(
      new Error("That field is already booked for an overlapping time."),
    );

    await expect(
      createBookedGameAction({}, validBookedForm()),
    ).resolves.toEqual({
      error: "That field is already booked for an overlapping time.",
    });
  });
});

describe("createBookedVenueAction", () => {
  it("rejects a nameless venue without creating a client", async () => {
    const form = validVenueForm();
    form.set("name", "   ");

    await expect(createBookedVenueAction({}, form)).resolves.toEqual({
      error: "Enter the venue name.",
    });
    expect(isOperator).not.toHaveBeenCalled();
    expect(createBookedVenue).not.toHaveBeenCalled();
  });

  it("fails closed when a non-operator calls the action directly", async () => {
    isOperator.mockResolvedValue(false);

    await expect(createBookedVenueAction({}, validVenueForm())).resolves.toEqual(
      { error: "Only a kickr operator can add a venue." },
    );
    expect(createBookedVenue).not.toHaveBeenCalled();
  });

  it("adds the venue and revalidates operator views", async () => {
    isOperator.mockResolvedValue(true);
    createBookedVenue.mockResolvedValue("55555555-5555-4555-8555-555555555555");

    await expect(createBookedVenueAction({}, validVenueForm())).resolves.toEqual(
      {
        ok: true,
        facilityId: "55555555-5555-4555-8555-555555555555",
        message: "TOCA Foothills is ready to book.",
      },
    );
    expect(createBookedVenue).toHaveBeenCalledWith(
      { client: true },
      { name: "TOCA Foothills", city: "Lakewood", address: null, timezone: "America/Denver" },
    );
    expect(revalidatePath).toHaveBeenCalledWith("/admin/games");
  });
});

describe("cancelGameAction", () => {
  function form(matchId: string, reason = ""): FormData {
    const data = new FormData();
    data.set("matchId", matchId);
    data.set("reason", reason);
    return data;
  }

  beforeEach(() => {
    cancelGame.mockReset();
    isOperator.mockReset();
    revalidatePath.mockReset();
  });

  it("refuses a caller who is not an operator, without touching the game", async () => {
    isOperator.mockResolvedValue(false);

    const state = await cancelGameAction({}, form("match-1"));

    expect(state.error).toMatch(/only a kickr operator/i);
    expect(cancelGame).not.toHaveBeenCalled();
  });

  it("says plainly when there was nothing to refund", async () => {
    isOperator.mockResolvedValue(true);
    cancelGame.mockResolvedValue({
      cancelled: true,
      alreadyCancelled: false,
      refundedCount: 0,
      failedCount: 0,
    });

    const state = await cancelGameAction({}, form("match-1"));

    expect(state.ok).toBe(true);
    expect(state.needsAttention).toBeUndefined();
    expect(state.message).toMatch(/nothing to refund/i);
  });

  it("flags a partial refund failure so the money is not forgotten", async () => {
    isOperator.mockResolvedValue(true);
    cancelGame.mockResolvedValue({
      cancelled: true,
      alreadyCancelled: false,
      refundedCount: 4,
      failedCount: 1,
    });

    const state = await cancelGameAction({}, form("match-1"));

    expect(state.ok).toBe(true);
    expect(state.needsAttention).toBe(true);
    expect(state.message).toMatch(/1 refund failed/i);
    expect(state.message).toMatch(/still owed/i);
  });

  it("reports a refund count when players were paid back", async () => {
    isOperator.mockResolvedValue(true);
    cancelGame.mockResolvedValue({
      cancelled: true,
      alreadyCancelled: false,
      refundedCount: 2,
      failedCount: 0,
    });

    const state = await cancelGameAction({}, form("match-1"));

    expect(state.message).toMatch(/2 players refunded in full/i);
    expect(state.needsAttention).toBeUndefined();
  });

  it("rejects an empty match id before reaching the database", async () => {
    isOperator.mockResolvedValue(true);

    const state = await cancelGameAction({}, form("  "));

    expect(state.error).toMatch(/choose a game/i);
    expect(cancelGame).not.toHaveBeenCalled();
  });
});
