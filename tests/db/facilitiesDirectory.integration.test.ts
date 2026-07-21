import { describe, it, expect } from "vitest";
import { serviceClient } from "../support/testClients";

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
});
