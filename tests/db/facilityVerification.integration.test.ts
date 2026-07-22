import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { anonClient, serviceClient, signedInClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("facility verification RPCs against kickr-test (Slice 2)", () => {
  type Client = SupabaseClient<Database>;
  // update_facility_metadata's SQL params carry no nullability info for the type
  // generator (Postgres function args aren't "not null"-typed the way columns are),
  // so the generated Args type is all-required/non-null. These tests intentionally
  // send null/invalid values to exercise the RPC's own runtime validation, which a
  // correctly-typed caller would never construct — hence the deliberate cast.
  type UpdateMetadataArgs = Database["public"]["Functions"]["update_facility_metadata"]["Args"];
  let fx: PortalFixture;
  let operatorC: Client, managerC: Client, hostC: Client;
  let targetId: string;
  const svc = serviceClient();

  beforeAll(async () => {
    fx = await seedPortalFixture();
    operatorC = await signedInClient(fx.operator);
    managerC = await signedInClient(fx.manager);
    hostC = await signedInClient(fx.host);
    const { data, error } = await svc
      .from("facilities")
      .insert({ name: "Verify Target FC", city: "Testville", verified: false })
      .select("id")
      .single();
    if (error || !data) throw new Error(`seed target failed: ${error?.message}`);
    targetId = data.id;
  }, 120000);

  afterAll(async () => {
    await svc.from("facilities").delete().eq("id", targetId);
    await fx?.cleanup();
  }, 120000);

  it("list_unverified_facilities: operator sees the unverified target; non-operators denied", async () => {
    const list = await operatorC.rpc("list_unverified_facilities");
    expect(list.error).toBeNull();
    expect((list.data as Array<{ id: string }>).map((f) => f.id)).toContain(targetId);

    expect((await managerC.rpc("list_unverified_facilities")).error).not.toBeNull();
    expect((await hostC.rpc("list_unverified_facilities")).error).not.toBeNull();
    expect((await anonClient().rpc("list_unverified_facilities")).error).not.toBeNull();
  });

  it("verify_facility: operator flips verified + stamps verified_at/by; non-operators denied", async () => {
    const denied = await hostC.rpc("verify_facility", { p_facility_id: targetId, p_verified: true });
    expect(denied.error).not.toBeNull();
    expect(denied.error?.message).toMatch(/not authorized/i);
    expect((await managerC.rpc("verify_facility", { p_facility_id: targetId, p_verified: true })).error).not.toBeNull();
    expect((await anonClient().rpc("verify_facility", { p_facility_id: targetId, p_verified: true })).error).not.toBeNull();

    const ok = await operatorC.rpc("verify_facility", { p_facility_id: targetId, p_verified: true });
    expect(ok.error).toBeNull();

    const row = await svc
      .from("facilities")
      .select("verified, verified_at, verified_by")
      .eq("id", targetId)
      .single();
    expect(row.data?.verified).toBe(true);
    expect(row.data?.verified_at).not.toBeNull();
    expect(row.data?.verified_by).toBe(fx.operator.id);

    // now verified -> drops off the queue
    const list = await operatorC.rpc("list_unverified_facilities");
    expect((list.data as Array<{ id: string }>).map((f) => f.id)).not.toContain(targetId);

    // reset for later assertions
    await operatorC.rpc("verify_facility", { p_facility_id: targetId, p_verified: false });
  });

  it("update_facility_metadata: operator updates fields; validates; non-operators denied", async () => {
    const ok = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId,
      p_name: "Verify Target FC",
      p_address: "500 S Main St",
      p_city: "Provo",
      p_zip: "84601",
      p_facility_type: "indoor_soccer",
      p_tier: 1,
      p_offerings: ["turf field", "leagues"],
    });
    expect(ok.error).toBeNull();
    const row = await svc
      .from("facilities")
      .select("address, city, zip, facility_type, tier, offerings")
      .eq("id", targetId)
      .single();
    expect(row.data).toMatchObject({ address: "500 S Main St", city: "Provo", zip: "84601", facility_type: "indoor_soccer", tier: 1 });

    const blank = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "   ", p_address: null, p_city: null, p_zip: null,
      p_facility_type: null, p_tier: null, p_offerings: null,
    } as unknown as UpdateMetadataArgs);
    expect(blank.error?.message).toMatch(/name/i);

    const badType = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "X", p_address: null, p_city: null, p_zip: null,
      p_facility_type: "bowling", p_tier: null, p_offerings: null,
    } as unknown as UpdateMetadataArgs);
    expect(badType.error).not.toBeNull();

    const deniedHost = await hostC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "Hax", p_address: null, p_city: null, p_zip: null,
      p_facility_type: null, p_tier: null, p_offerings: null,
    } as unknown as UpdateMetadataArgs);
    expect(deniedHost.error?.message).toMatch(/not authorized/i);

    // manager (a portal admin, but NOT an operator) and anon are also denied.
    // Fully-populated non-null payload so no cast is needed.
    const fullArgs = {
      p_facility_id: targetId, p_name: "Hax", p_address: "A", p_city: "C", p_zip: "Z",
      p_facility_type: "multi", p_tier: 2, p_offerings: ["x"],
    };
    expect((await managerC.rpc("update_facility_metadata", fullArgs)).error).not.toBeNull();
    expect((await anonClient().rpc("update_facility_metadata", fullArgs)).error).not.toBeNull();
  });
});
