import { describe, it, expect, vi } from "vitest";
import {
  listManagedFacilities,
  listFacilityFields,
  listUpcomingSlots,
  repriceSlot,
} from "./facilities";

type Arg = Parameters<typeof listManagedFacilities>[0];

function fakeClient(result: { data: unknown; error: unknown }): Arg {
  return { rpc: vi.fn(async () => result) } as unknown as Arg;
}

// Chainable query-builder mock: each method returns the chain; awaiting it (via
// `then`) resolves to `result`. Covers both .from(...) chains and .rpc(...).
function fakeDb(result: { data: unknown; error: unknown }): Arg {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "gte", "order", "limit"]) {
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
