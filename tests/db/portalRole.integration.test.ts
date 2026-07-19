import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { signedInClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("portal role gate against kickr-test (A7/A8/A9)", () => {
  let fx: PortalFixture;

  beforeAll(async () => {
    fx = await seedPortalFixture();
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("A7: a plain host is NOT a portal admin and manages no facility", async () => {
    const host = await signedInClient(fx.host);
    expect((await host.rpc("is_portal_admin")).data).toBe(false);
    expect(
      (await host.rpc("can_manage_facility", { p_facility_id: fx.facilityA })).data,
    ).toBe(false);
  });

  it("A8: a manager IS a portal admin and can manage their own facility", async () => {
    const manager = await signedInClient(fx.manager);
    expect((await manager.rpc("is_portal_admin")).data).toBe(true);
    expect(
      (await manager.rpc("can_manage_facility", { p_facility_id: fx.facilityA })).data,
    ).toBe(true);
  });

  it("A9: a manager canNOT manage a facility that isn't theirs", async () => {
    const manager = await signedInClient(fx.manager);
    expect(
      (await manager.rpc("can_manage_facility", { p_facility_id: fx.facilityB })).data,
    ).toBe(false);
  });

  it("A8 (operator): the operator is a portal admin and manages EVERY facility", async () => {
    const operator = await signedInClient(fx.operator);
    expect((await operator.rpc("is_portal_admin")).data).toBe(true);
    expect(
      (await operator.rpc("can_manage_facility", { p_facility_id: fx.facilityA })).data,
    ).toBe(true);
    expect(
      (await operator.rpc("can_manage_facility", { p_facility_id: fx.facilityB })).data,
    ).toBe(true);
  });
});
