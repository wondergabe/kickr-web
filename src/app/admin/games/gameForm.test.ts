import { describe, expect, it } from "vitest";
import {
  parseCreateGameForm,
  recommendedRoster,
  type CreateGameFormInput,
} from "./gameForm";

const VALID: CreateGameFormInput = {
  slotId: "11111111-1111-4111-8111-111111111111",
  hostId: "22222222-2222-4222-8222-222222222222",
  skillLevel: "all",
  genderMix: "coed",
  playerCap: "14",
  minPlayers: "12",
  description: "Bring a light and dark shirt.",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
};

describe("recommendedRoster", () => {
  it("uses two full teams and a cap-minus-two minimum", () => {
    expect(recommendedRoster("7v7")).toEqual({ playerCap: 14, minPlayers: 12 });
    expect(recommendedRoster("8v8")).toEqual({ playerCap: 16, minPlayers: 14 });
  });

  it("falls back safely for an unknown field size", () => {
    expect(recommendedRoster("Full field")).toEqual({
      playerCap: 12,
      minPlayers: 10,
    });
  });
});

describe("parseCreateGameForm", () => {
  it("returns normalized allowlisted values", () => {
    expect(
      parseCreateGameForm({ ...VALID, description: "  Bring pinnies.  " }),
    ).toEqual({
      ok: true,
      value: {
        slotId: VALID.slotId,
        hostId: VALID.hostId,
        skillLevel: "all",
        genderMix: "coed",
        playerCap: 14,
        minPlayers: 12,
        description: "Bring pinnies.",
        idempotencyKey: VALID.idempotencyKey,
      },
    });
  });

  it("rejects forged identifiers and options", () => {
    expect(parseCreateGameForm({ ...VALID, hostId: "not-a-uuid" })).toEqual({
      ok: false,
      error: "Choose an approved host.",
    });
    expect(
      parseCreateGameForm({ ...VALID, skillLevel: "elite" }),
    ).toEqual({
      ok: false,
      error: "Choose a valid game vibe.",
    });
  });

  it("rejects an invalid roster before the database is called", () => {
    expect(parseCreateGameForm({ ...VALID, minPlayers: "15" })).toEqual({
      ok: false,
      error: "Minimum players cannot exceed the player cap.",
    });
    expect(parseCreateGameForm({ ...VALID, playerCap: "31" })).toEqual({
      ok: false,
      error: "Player cap must be between 2 and 30.",
    });
  });

  it("rejects oversized notes", () => {
    expect(
      parseCreateGameForm({ ...VALID, description: "x".repeat(1001) }),
    ).toEqual({
      ok: false,
      error: "Game details must be 1,000 characters or fewer.",
    });
  });
});
