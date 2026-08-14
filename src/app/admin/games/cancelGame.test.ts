import { describe, expect, it, vi } from "vitest";
import { cancelGame } from "@/lib/db/games";

/*
 * Cancelling moves real money, so the cases that matter are the ones where the
 * refund did not fully succeed. A cancellation that silently reports success
 * while a player is still owed money is the failure worth guarding against.
 */

type InvokeResult = { data: unknown; error: unknown };

function clientWith(result: InvokeResult, session: unknown = { access_token: "jwt" }) {
  const invoke = vi.fn().mockResolvedValue(result);
  const client = {
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session } }) },
    functions: { invoke },
  };
  // The helper only touches auth.getSession and functions.invoke.
  return { client: client as never, invoke };
}

describe("cancelGame", () => {
  it("sends the match id and the caller's bearer token", async () => {
    const { client, invoke } = clientWith({
      data: { ok: true, cancelled: true, refundedCount: 0, failedCount: 0 },
      error: null,
    });

    await cancelGame(client, { matchId: "match-1", reason: "Field flooded" });

    expect(invoke).toHaveBeenCalledWith("cancel-match", {
      body: { match_id: "match-1", reason: "Field flooded" },
      headers: { Authorization: "Bearer jwt" },
    });
  });

  it("reports failed refunds instead of swallowing them", async () => {
    const { client } = clientWith({
      data: { ok: true, cancelled: true, refundedCount: 3, failedCount: 2 },
      error: null,
    });

    const result = await cancelGame(client, { matchId: "match-1" });

    expect(result.failedCount).toBe(2);
    expect(result.refundedCount).toBe(3);
    expect(result.cancelled).toBe(true);
  });

  it("treats an already-cancelled game as success, not an error", async () => {
    const { client } = clientWith({
      data: {
        ok: true,
        cancelled: true,
        alreadyCancelled: true,
        refundedCount: 0,
        failedCount: 0,
      },
      error: null,
    });

    const result = await cancelGame(client, { matchId: "match-1" });

    expect(result.alreadyCancelled).toBe(true);
    expect(result.cancelled).toBe(true);
  });

  it("surfaces the function's own message rather than the generic HTTP one", async () => {
    const { client } = clientWith({
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: new Response(
          JSON.stringify({ error: "Only the host can cancel this game." }),
          { status: 403 },
        ),
      },
    });

    await expect(cancelGame(client, { matchId: "match-1" })).rejects.toThrow(
      "Only the host can cancel this game.",
    );
  });

  it("refuses to call the function without a session", async () => {
    const { client, invoke } = clientWith(
      { data: null, error: null },
      null,
    );

    await expect(cancelGame(client, { matchId: "match-1" })).rejects.toThrow(
      /session expired/i,
    );
    expect(invoke).not.toHaveBeenCalled();
  });
});
