import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { signedInClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("list_managed_facilities scoping against kickr-test (A8/A9)", () => {
  let fx: PortalFixture;

  beforeAll(async () => {
    fx = await seedPortalFixture();
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  const idsOf = (data: unknown): string[] =>
    (data as Array<{ id: string }>).map((f) => f.id);

  it("a manager sees only their own facility", async () => {
    const manager = await signedInClient(fx.manager);
    const { data, error } = await manager.rpc("list_managed_facilities");
    expect(error).toBeNull();
    expect(idsOf(data)).toContain(fx.facilityA);
    expect(idsOf(data)).not.toContain(fx.facilityB);
  });

  it("the operator sees every facility (both fixtures included)", async () => {
    const operator = await signedInClient(fx.operator);
    const { data } = await operator.rpc("list_managed_facilities");
    expect(idsOf(data)).toEqual(
      expect.arrayContaining([fx.facilityA, fx.facilityB]),
    );
  });

  it("a plain host sees none of the managed facilities", async () => {
    const host = await signedInClient(fx.host);
    const { data } = await host.rpc("list_managed_facilities");
    expect(idsOf(data)).not.toContain(fx.facilityA);
    expect(idsOf(data)).not.toContain(fx.facilityB);
  });
});
