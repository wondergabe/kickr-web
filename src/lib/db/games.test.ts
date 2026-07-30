import { describe, expect, it, vi } from "vitest";
import {
  createAssignedGame,
  listApprovedHosts,
  listOpenGameSlots,
  listUpcomingAssignedGames,
} from "./games";

type Client = Parameters<typeof listOpenGameSlots>[0];

function fakeClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn(async () => result);
  return { client: { rpc } as unknown as Client, rpc };
}

describe("operator game RPC wrappers", () => {
  it("maps open slots into the CMS model", async () => {
    const { client, rpc } = fakeClient({
      data: [
        {
          slot_id: "s1",
          facility_id: "f1",
          facility_name: "Peak Indoor",
          facility_timezone: "America/Denver",
          field_id: "field1",
          field_name: "North Field",
          field_size: "7v7",
          start_time: "2026-08-01T18:00:00Z",
          end_time: "2026-08-01T19:30:00Z",
          base_price: 120,
        },
      ],
      error: null,
    });

    await expect(listOpenGameSlots(client)).resolves.toEqual([
      {
        id: "s1",
        facilityId: "f1",
        facilityName: "Peak Indoor",
        facilityTimezone: "America/Denver",
        fieldId: "field1",
        fieldName: "North Field",
        fieldSize: "7v7",
        startTime: "2026-08-01T18:00:00Z",
        endTime: "2026-08-01T19:30:00Z",
        basePrice: 120,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("portal_list_open_game_slots");
  });

  it("maps approved hosts and keeps nullable ratings", async () => {
    const { client } = fakeClient({
      data: [
        {
          user_id: "u1",
          display_name: "Alex",
          host_rating: null,
          hosted_games_count: 3,
        },
      ],
      error: null,
    });

    await expect(listApprovedHosts(client)).resolves.toEqual([
      {
        id: "u1",
        displayName: "Alex",
        hostRating: null,
        hostedGamesCount: 3,
      },
    ]);
  });

  it("maps upcoming assigned games", async () => {
    const { client } = fakeClient({
      data: [
        {
          match_id: "m1",
          facility_name: "Peak Indoor",
          facility_timezone: "America/Denver",
          field_name: "North Field",
          field_size: "7v7",
          start_time: "2026-08-01T18:00:00Z",
          end_time: "2026-08-01T19:30:00Z",
          host_id: "u1",
          host_name: "Alex",
          skill_level: "all",
          gender_mix: "coed",
          player_cap: 14,
          min_players: 12,
          status: "open",
          price_per_player: 1499,
        },
      ],
      error: null,
    });

    await expect(listUpcomingAssignedGames(client)).resolves.toEqual([
      {
        id: "m1",
        facilityName: "Peak Indoor",
        facilityTimezone: "America/Denver",
        fieldName: "North Field",
        fieldSize: "7v7",
        startTime: "2026-08-01T18:00:00Z",
        endTime: "2026-08-01T19:30:00Z",
        hostId: "u1",
        hostName: "Alex",
        skillLevel: "all",
        genderMix: "coed",
        playerCap: 14,
        minPlayers: 12,
        status: "open",
        pricePerPlayerCents: 1499,
      },
    ]);
  });

  it("passes only allowlisted fields to the atomic create RPC", async () => {
    const { client, rpc } = fakeClient({ data: "m1", error: null });
    const input = {
      slotId: "11111111-1111-4111-8111-111111111111",
      hostId: "22222222-2222-4222-8222-222222222222",
      skillLevel: "beginner" as const,
      genderMix: "coed" as const,
      playerCap: 14,
      minPlayers: 12,
      description: "Bring a light and dark shirt.",
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
    };

    await expect(createAssignedGame(client, input)).resolves.toBe("m1");
    expect(rpc).toHaveBeenCalledWith("portal_create_assigned_game", {
      p_slot_id: input.slotId,
      p_host_id: input.hostId,
      p_skill_level: input.skillLevel,
      p_gender_mix: input.genderMix,
      p_player_cap: input.playerCap,
      p_min_players: input.minPlayers,
      p_description: input.description,
      p_idempotency_key: input.idempotencyKey,
    });
  });

  it("surfaces database guard messages", async () => {
    const { client } = fakeClient({
      data: null,
      error: { message: "The selected host already has a game at this time." },
    });
    await expect(listApprovedHosts(client)).rejects.toThrow(/already has a game/i);
  });
});
