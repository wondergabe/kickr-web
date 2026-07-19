import { describe, it, expect, vi } from "vitest";
import { isPortalAdmin } from "./portal";

type Arg = Parameters<typeof isPortalAdmin>[0];

function fakeClient(result: { data: unknown; error: unknown }): Arg {
  return { rpc: vi.fn(async () => result) } as unknown as Arg;
}

describe("isPortalAdmin", () => {
  it("is true when is_portal_admin() returns true", async () => {
    expect(await isPortalAdmin(fakeClient({ data: true, error: null }))).toBe(true);
  });

  it("is false when is_portal_admin() returns false", async () => {
    expect(await isPortalAdmin(fakeClient({ data: false, error: null }))).toBe(false);
  });

  it("fails closed (false) when the RPC errors", async () => {
    expect(
      await isPortalAdmin(fakeClient({ data: null, error: { message: "boom" } })),
    ).toBe(false);
  });
});
