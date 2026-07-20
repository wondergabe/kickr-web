import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedHostMatchEnv, type HostMatchEnv } from "../support/fixtures";
import { signedInClient, serviceClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("host_update_match write-path against kickr-test (D1-D4)", () => {
  let env: HostMatchEnv;
  // Signed in once and reused — Supabase Auth rate-limits the token endpoint,
  // and the suite as a whole has to stay under it.
  let hostC: SupabaseClient<Database>;
  let otherC: SupabaseClient<Database>;

  beforeAll(async () => {
    env = await seedHostMatchEnv();
    hostC = await signedInClient(env.host);
    otherC = await signedInClient(env.otherHost);
  }, 60000);

  afterAll(async () => {
    await env?.cleanup();
  }, 60000);

  async function readMatch(id: string) {
    const { data, error } = await serviceClient()
      .from("matches")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !data) throw new Error(`readMatch failed: ${error?.message}`);
    return data;
  }

  it("D1: the host edits allowlisted fields; protected columns stay untouched", async () => {
    const matchId = await env.newMatch({ playerCap: 10, minPlayers: 2 });
    const before = await readMatch(matchId);
    const host = hostC;

    const { error } = await host.rpc("host_update_match", {
      p_match_id: matchId,
      p_description: "updated desc",
      p_skill_level: "advanced",
      p_player_cap: 12,
    });
    expect(error).toBeNull();

    const after = await readMatch(matchId);
    expect(after.description).toBe("updated desc");
    expect(after.skill_level).toBe("advanced");
    expect(after.player_cap).toBe(12);
    // Protected columns — unchanged.
    expect(after.price_per_player).toBe(before.price_per_player);
    expect(after.status).toBe(before.status);
    expect(after.host_id).toBe(before.host_id);
    expect(after.slot_id).toBe(before.slot_id);
  });

  it("D2: a direct PATCH of price_per_player by the host is rejected", async () => {
    const matchId = await env.newMatch();
    const host = hostC;

    const { error } = await host
      .from("matches")
      .update({ price_per_player: 999 })
      .eq("id", matchId);
    expect(error).not.toBeNull(); // UPDATE privilege revoked — the hole is closed

    expect((await readMatch(matchId)).price_per_player).toBeNull();
  });

  it("D3: a non-owner host cannot edit the match", async () => {
    const matchId = await env.newMatch();
    const other = otherC;

    const { error } = await other.rpc("host_update_match", {
      p_match_id: matchId,
      p_description: "hacked",
    });
    expect(error).not.toBeNull();
    expect((await readMatch(matchId)).description).toBe("original");
  });

  it("Guard 1: player_cap cannot drop below the confirmed headcount", async () => {
    const matchId = await env.newMatch({ playerCap: 5, minPlayers: 1 });
    await env.addConfirmedReservation(matchId, env.player1);
    await env.addConfirmedReservation(matchId, env.player2);
    const host = hostC;

    const { error } = await host.rpc("host_update_match", {
      p_match_id: matchId,
      p_player_cap: 1,
    });
    expect(error).not.toBeNull();
    expect((await readMatch(matchId)).player_cap).toBe(5);
  });

  it("Guard 2: min_players cannot exceed player_cap", async () => {
    const matchId = await env.newMatch({ playerCap: 10, minPlayers: 2 });
    const host = hostC;

    const { error } = await host.rpc("host_update_match", {
      p_match_id: matchId,
      p_min_players: 20,
    });
    expect(error).not.toBeNull();
    expect((await readMatch(matchId)).min_players).toBe(2);
  });

  it("Guard 3: a cancelled match can no longer be edited", async () => {
    const matchId = await env.newMatch();
    await serviceClient()
      .from("matches")
      .update({ status: "cancelled" })
      .eq("id", matchId);
    const host = hostC;

    const { error } = await host.rpc("host_update_match", {
      p_match_id: matchId,
      p_description: "late edit",
    });
    expect(error).not.toBeNull();
    expect((await readMatch(matchId)).description).toBe("original");
  });

  it("D4: status triggers still fire, and status is not writable through the RPC", async () => {
    const matchId = await env.newMatch({ playerCap: 1, minPlayers: 1 });
    // Filling the last spot flips status to 'full' via the unchanged sync_match_fullness trigger.
    await env.addConfirmedReservation(matchId, env.player1);
    expect((await readMatch(matchId)).status).toBe("full");

    // host_update_match takes no status arg — an allowlisted edit on a full match
    // succeeds and leaves status 'full' (trigger-owned column untouched).
    const host = hostC;
    const { error } = await host.rpc("host_update_match", {
      p_match_id: matchId,
      p_description: "full-desc",
    });
    expect(error).toBeNull();
    expect((await readMatch(matchId)).status).toBe("full");
  });
});
