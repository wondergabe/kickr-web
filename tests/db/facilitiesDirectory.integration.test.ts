import { describe, it, expect } from "vitest";
import {
  serviceClient,
  createConfirmedUser,
  signedInClient,
  deleteUser,
} from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const SOURCE = "municipal-sweep-2026-07";

describe.runIf(canRun)("facilities directory columns + Utah sweep seed (kickr-test)", () => {
  // Seed-state checks read via the service role: they verify migration effects
  // (schema + data), NOT RLS behavior, so bypassing RLS here is appropriate. The
  // RLS-sensitive claimable check (Task 2) goes through an authed anon client.
  const svc = serviceClient();

  it("facilities exposes the directory columns", async () => {
    const { error } = await svc
      .from("facilities")
      .select("id, zip, facility_type, tier, offerings, source, verified")
      .limit(1);
    expect(error).toBeNull();
  });

  it("seeds 33 sweep rows split 24 verified / 9 unverified", async () => {
    const total = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE);
    expect(total.count).toBe(33);

    const verified = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE)
      .eq("verified", true);
    expect(verified.count).toBe(24);

    const unverified = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE)
      .eq("verified", false);
    expect(unverified.count).toBe(9);
  });

  it("a seeded row carries the full directory payload", async () => {
    const { data, error } = await svc
      .from("facilities")
      .select("name, address, city, zip, facility_type, tier, offerings, verified, status")
      .eq("source", SOURCE)
      .eq("name", "Sport City Utah")
      .single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      address: "757 W 11400 S",
      city: "Draper",
      zip: "84020",
      facility_type: "multi",
      tier: 1,
      verified: true,
      status: "draft",
    });
    expect(Array.isArray(data!.offerings)).toBe(true);
    expect((data!.offerings as string[]).length).toBeGreaterThan(0);
  });

  it("the seed is idempotent (re-running must not duplicate)", async () => {
    // Two rows sharing a name+city would break the name+city anti-join guarantee.
    const { data, error } = await svc
      .from("facilities")
      .select("name, city")
      .eq("source", SOURCE);
    expect(error).toBeNull();
    const keys = (data as Array<{ name: string; city: string | null }>).map(
      (r) => `${r.name.toLowerCase()}|${(r.city ?? "").toLowerCase()}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("exposes a seeded row to an authed user as claimable", async () => {
    // Get the seeded target's id (names aren't unique on shared kickr-test, so match by id).
    const target = await svc
      .from("facilities")
      .select("id")
      .eq("source", SOURCE)
      .eq("name", "Sport City Utah")
      .single();
    expect(target.error).toBeNull();

    const user = await createConfirmedUser();
    try {
      const client = await signedInClient(user); // sign in ONCE (auth rate limit)
      const { data, error } = await client.rpc("list_claimable_facilities", {
        p_query: "Sport City Utah",
      });
      expect(error).toBeNull();
      const ids = (data as Array<{ id: string }>).map((r) => r.id);
      expect(ids).toContain(target.data!.id);
    } finally {
      await deleteUser(user.id);
    }
  });
});
