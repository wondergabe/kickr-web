import { describe, it, expect, vi } from "vitest";
import { listManagedFacilities } from "./facilities";

type Arg = Parameters<typeof listManagedFacilities>[0];

function fakeClient(result: { data: unknown; error: unknown }): Arg {
  return { rpc: vi.fn(async () => result) } as unknown as Arg;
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
