import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedFacilityMgmtEnv, type FacilityMgmtEnv } from "../support/fixtures";
import { signedInClient, serviceClient } from "../support/testClients";
import {
  listFacilityFields,
  listUpcomingSlots,
  repriceSlot,
  getFacilityDashboard,
  updateFieldDefaultPrice,
  setSlotClosed,
} from "@/lib/db/facilities";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("facility detail + slot repricing against kickr-test", () => {
  let env: FacilityMgmtEnv;
  // Signed in once and reused — Supabase Auth rate-limits the token endpoint,
  // and the suite as a whole has to stay under it.
  let managerC: SupabaseClient<Database>;
  let outsiderC: SupabaseClient<Database>;

  beforeAll(async () => {
    env = await seedFacilityMgmtEnv();
    managerC = await signedInClient(env.manager);
    outsiderC = await signedInClient(env.outsider);
  }, 60000);

  afterAll(async () => {
    await env?.cleanup();
  }, 60000);

  it("a manager reads their facility's fields and upcoming slots", async () => {
    const manager = managerC;
    const fields = await listFacilityFields(manager, env.facilityId);
    expect(fields.map((f) => f.id)).toContain(env.fieldId);
    const slots = await listUpcomingSlots(manager, env.facilityId);
    expect(slots.map((s) => s.id)).toContain(env.openSlotId);
  });

  it("a manager can reprice an open slot", async () => {
    const manager = managerC;
    await expect(repriceSlot(manager, env.openSlotId, 137.5)).resolves.toBeUndefined();
    const { data } = await serviceClient()
      .from("slots")
      .select("base_price")
      .eq("id", env.openSlotId)
      .single();
    expect(data?.base_price).toBe(137.5);
  });

  it("a non-manager cannot reprice the slot", async () => {
    const outsider = outsiderC;
    await expect(repriceSlot(outsider, env.openSlotId, 1)).rejects.toThrow();
  });

  it("a claimed slot cannot be repriced (guard)", async () => {
    const manager = managerC;
    await expect(repriceSlot(manager, env.claimedSlotId, 1)).rejects.toThrow();
  });

  it("a manager gets dashboard stats for their facility", async () => {
    const manager = managerC;
    const dash = await getFacilityDashboard(manager, env.facilityId);
    expect(dash).not.toBeNull();
    expect(typeof dash?.upcomingOpenSlots).toBe("number");
    expect(typeof dash?.fillRate7d).toBe("number");
  });

  it("a non-manager is refused the dashboard", async () => {
    const outsider = outsiderC;
    await expect(getFacilityDashboard(outsider, env.facilityId)).rejects.toThrow();
  });

  it("a manager updates their field's default price; a non-manager can't", async () => {
    const manager = managerC;
    await expect(
      updateFieldDefaultPrice(manager, env.fieldId, 150),
    ).resolves.toBeUndefined();
    const { data } = await serviceClient()
      .from("fields")
      .select("default_price")
      .eq("id", env.fieldId)
      .single();
    expect(data?.default_price).toBe(150);

    const outsider = outsiderC;
    await expect(updateFieldDefaultPrice(outsider, env.fieldId, 1)).rejects.toThrow();
  });

  it("a manager closes and reopens an open slot", async () => {
    const manager = managerC;
    const statusOf = async () =>
      (
        await serviceClient()
          .from("slots")
          .select("status")
          .eq("id", env.openSlotId)
          .single()
      ).data?.status;

    await expect(setSlotClosed(manager, env.openSlotId, true)).resolves.toBeUndefined();
    expect(await statusOf()).toBe("closed");
    await expect(setSlotClosed(manager, env.openSlotId, false)).resolves.toBeUndefined();
    expect(await statusOf()).toBe("open");
  });

  it("a claimed slot cannot be closed (guard)", async () => {
    const manager = managerC;
    await expect(setSlotClosed(manager, env.claimedSlotId, true)).rejects.toThrow();
  });
});
