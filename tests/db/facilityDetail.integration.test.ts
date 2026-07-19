import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedFacilityMgmtEnv, type FacilityMgmtEnv } from "../support/fixtures";
import { signedInClient, serviceClient } from "../support/testClients";
import {
  listFacilityFields,
  listUpcomingSlots,
  repriceSlot,
  getFacilityDashboard,
} from "@/lib/db/facilities";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("facility detail + slot repricing against kickr-test", () => {
  let env: FacilityMgmtEnv;

  beforeAll(async () => {
    env = await seedFacilityMgmtEnv();
  }, 60000);

  afterAll(async () => {
    await env?.cleanup();
  }, 60000);

  it("a manager reads their facility's fields and upcoming slots", async () => {
    const manager = await signedInClient(env.manager);
    const fields = await listFacilityFields(manager, env.facilityId);
    expect(fields.map((f) => f.id)).toContain(env.fieldId);
    const slots = await listUpcomingSlots(manager, env.facilityId);
    expect(slots.map((s) => s.id)).toContain(env.openSlotId);
  });

  it("a manager can reprice an open slot", async () => {
    const manager = await signedInClient(env.manager);
    await expect(repriceSlot(manager, env.openSlotId, 137.5)).resolves.toBeUndefined();
    const { data } = await serviceClient()
      .from("slots")
      .select("base_price")
      .eq("id", env.openSlotId)
      .single();
    expect(data?.base_price).toBe(137.5);
  });

  it("a non-manager cannot reprice the slot", async () => {
    const outsider = await signedInClient(env.outsider);
    await expect(repriceSlot(outsider, env.openSlotId, 1)).rejects.toThrow();
  });

  it("a claimed slot cannot be repriced (guard)", async () => {
    const manager = await signedInClient(env.manager);
    await expect(repriceSlot(manager, env.claimedSlotId, 1)).rejects.toThrow();
  });

  it("a manager gets dashboard stats for their facility", async () => {
    const manager = await signedInClient(env.manager);
    const dash = await getFacilityDashboard(manager, env.facilityId);
    expect(dash).not.toBeNull();
    expect(typeof dash?.upcomingOpenSlots).toBe("number");
    expect(typeof dash?.fillRate7d).toBe("number");
  });

  it("a non-manager is refused the dashboard", async () => {
    const outsider = await signedInClient(env.outsider);
    await expect(getFacilityDashboard(outsider, env.facilityId)).rejects.toThrow();
  });
});
