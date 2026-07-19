import { describe, it, expect, vi } from "vitest";
import {
  listManagedFacilities,
  listFacilityFields,
  listUpcomingSlots,
  repriceSlot,
  getFacilityDashboard,
  updateFieldDefaultPrice,
  setSlotClosed,
} from "./facilities";

type Arg = Parameters<typeof listManagedFacilities>[0];

function fakeClient(result: { data: unknown; error: unknown }): Arg {
  return { rpc: vi.fn(async () => result) } as unknown as Arg;
}

// Chainable query-builder mock: each method returns the chain; awaiting it (via
// `then`) resolves to `result`. Covers both .from(...) chains and .rpc(...).
function fakeDb(result: { data: unknown; error: unknown }): Arg {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gte", "order", "limit", "update"]) {
    chain[m] = () => chain;
  }
  (chain as { then: (r: (v: unknown) => void) => void }).then = (r) => r(result);
  return {
    from: () => chain,
    rpc: async () => result,
  } as unknown as Arg;
}

describe("listManagedFacilities", () => {
  it("returns the rows the RPC gives back", async () => {
    const rows = [{ id: "f1", name: "A" }];
    expect(
      await listManagedFacilities(fakeClient({ data: rows, error: null })),
    ).toEqual(rows);
  });

  it("returns [] when the RPC returns null", async () => {
    expect(
      await listManagedFacilities(fakeClient({ data: null, error: null })),
    ).toEqual([]);
  });

  it("throws with a clear message when the RPC errors", async () => {
    await expect(
      listManagedFacilities(fakeClient({ data: null, error: { message: "boom" } })),
    ).rejects.toThrow(/boom/);
  });
});

describe("listFacilityFields / listUpcomingSlots", () => {
  it("returns the rows the query yields", async () => {
    const rows = [{ id: "x" }];
    expect(
      await listFacilityFields(fakeDb({ data: rows, error: null }), "f1"),
    ).toEqual(rows);
    expect(
      await listUpcomingSlots(fakeDb({ data: rows, error: null }), "f1"),
    ).toEqual(rows);
  });

  it("throws on a query error", async () => {
    await expect(
      listFacilityFields(fakeDb({ data: null, error: { message: "nope" } }), "f1"),
    ).rejects.toThrow(/nope/);
    await expect(
      listUpcomingSlots(fakeDb({ data: null, error: { message: "nope" } }), "f1"),
    ).rejects.toThrow(/nope/);
  });
});

describe("repriceSlot", () => {
  it("resolves when the RPC succeeds", async () => {
    await expect(
      repriceSlot(fakeDb({ data: null, error: null }), "s1", 100),
    ).resolves.toBeUndefined();
  });

  it("throws the DB message on a guard violation", async () => {
    await expect(
      repriceSlot(fakeDb({ data: null, error: { message: "Cannot reprice" } }), "s1", 100),
    ).rejects.toThrow(/Cannot reprice/);
  });
});

describe("getFacilityDashboard", () => {
  it("maps the first RPC row to camelCase", async () => {
    const row = {
      upcoming_open_slots: 3,
      claimed_matches_upcoming: 2,
      confirmed_players_7d: 14,
      fill_rate_7d: 0.42,
    };
    expect(
      await getFacilityDashboard(fakeClient({ data: [row], error: null }), "f1"),
    ).toEqual({
      upcomingOpenSlots: 3,
      claimedMatchesUpcoming: 2,
      confirmedPlayers7d: 14,
      fillRate7d: 0.42,
    });
  });

  it("returns null when the RPC yields no row", async () => {
    expect(
      await getFacilityDashboard(fakeClient({ data: [], error: null }), "f1"),
    ).toBeNull();
  });

  it("throws when the RPC errors (e.g. not authorized)", async () => {
    await expect(
      getFacilityDashboard(fakeClient({ data: null, error: { message: "denied" } }), "f1"),
    ).rejects.toThrow(/denied/);
  });
});

describe("updateFieldDefaultPrice", () => {
  it("resolves when a row is updated", async () => {
    await expect(
      updateFieldDefaultPrice(fakeDb({ data: [{ id: "x" }], error: null }), "x", 120),
    ).resolves.toBeUndefined();
  });

  it("throws when no row is updated (not permitted)", async () => {
    await expect(
      updateFieldDefaultPrice(fakeDb({ data: [], error: null }), "x", 120),
    ).rejects.toThrow(/permission/i);
  });

  it("throws on a DB error", async () => {
    await expect(
      updateFieldDefaultPrice(fakeDb({ data: null, error: { message: "boom" } }), "x", 120),
    ).rejects.toThrow(/boom/);
  });
});

describe("setSlotClosed", () => {
  it("resolves when a slot is toggled", async () => {
    await expect(
      setSlotClosed(fakeDb({ data: [{ id: "s" }], error: null }), "s", true),
    ).resolves.toBeUndefined();
  });

  it("explains when no row matches the status filter", async () => {
    await expect(
      setSlotClosed(fakeDb({ data: [], error: null }), "s", true),
    ).rejects.toThrow(/open slot can be closed/i);
    await expect(
      setSlotClosed(fakeDb({ data: [], error: null }), "s", false),
    ).rejects.toThrow(/closed slot can be reopened/i);
  });
});
