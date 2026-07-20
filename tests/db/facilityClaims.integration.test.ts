import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import {
  anonClient,
  createConfirmedUser,
  deleteUser,
  serviceClient,
  signedInClient,
  type TestUser,
} from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

/** Raw row shape returned by my_facility_claim / list_facility_claims. */
interface ClaimRow {
  id: string;
  facility_id: string;
  facility_name: string;
  facility_city: string | null;
  user_id: string;
  claimant_name: string;
  claimant_role: string;
  contact_email: string | null;
  contact_phone: string | null;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  review_note: string | null;
}

/** Raw row shape returned by list_claimable_facilities. */
interface ClaimableRow {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  already_claimed: boolean;
}

function submitArgs(facilityId: string, overrides?: Record<string, string>) {
  return {
    p_facility_id: facilityId,
    p_name: "Casey Claimant",
    p_role: "Owner",
    p_email: "casey@kickrtest.local",
    p_phone: "555-0100",
    p_message: "I run this facility.",
    ...overrides,
  };
}

describe.runIf(canRun)("facility claims against kickr-test (CLAIMS_HANDOFF)", () => {
  let fx: PortalFixture;
  // Extra claimants so each review path owns its own state.
  let approvee: TestUser;
  let rejectee: TestUser;
  let premgr: TestUser;

  // One signed-in client per user, shared across tests — Supabase Auth
  // rate-limits the token endpoint, so we sign in exactly once per user.
  type Client = SupabaseClient<Database>;
  let operatorC: Client;
  let managerC: Client;
  let hostC: Client;
  let approveeC: Client;
  let rejecteeC: Client;
  let premgrC: Client;

  // Filled in by the earlier tests, consumed by the later ones.
  let hostClaimId: string;

  beforeAll(async () => {
    fx = await seedPortalFixture();
    approvee = await createConfirmedUser();
    rejectee = await createConfirmedUser();
    premgr = await createConfirmedUser();
    operatorC = await signedInClient(fx.operator);
    managerC = await signedInClient(fx.manager);
    hostC = await signedInClient(fx.host);
    approveeC = await signedInClient(approvee);
    rejecteeC = await signedInClient(rejectee);
    premgrC = await signedInClient(premgr);
  }, 120000);

  afterAll(async () => {
    await Promise.all([
      deleteUser(approvee.id),
      deleteUser(rejectee.id),
      deleteUser(premgr.id),
    ]);
    await fx?.cleanup();
  }, 120000);

  // ── is_portal_operator ────────────────────────────────────────────────────

  it("is_portal_operator: true for the operator, false for manager/host, false for anon", async () => {
    expect((await operatorC.rpc("is_portal_operator")).data).toBe(true);
    expect((await managerC.rpc("is_portal_operator")).data).toBe(false);
    expect((await hostC.rpc("is_portal_operator")).data).toBe(false);

    // Fail closed for anon (policy-guard convention: callable, returns false).
    expect((await anonClient().rpc("is_portal_operator")).data).toBe(false);
  });

  // ── anon is locked out entirely ───────────────────────────────────────────

  it("anon can do NOTHING against facility_claims (select/insert/RPCs all denied)", async () => {
    const anon = anonClient();

    const sel = await anon.from("facility_claims").select("id");
    expect(sel.error).not.toBeNull();

    const ins = await anon.from("facility_claims").insert({
      user_id: fx.host.id,
      facility_id: fx.facilityB,
      claimant_name: "Anon",
      claimant_role: "Owner",
    });
    expect(ins.error).not.toBeNull();

    const submit = await anon.rpc("submit_facility_claim", submitArgs(fx.facilityB));
    expect(submit.error).not.toBeNull();

    const list = await anon.rpc("list_facility_claims");
    expect(list.error).not.toBeNull();
  });

  // ── submitting + reading own claims ───────────────────────────────────────

  it("a claimant can submit their own pending claim and read it back", async () => {
    const host = hostC;

    const { data: claimId, error } = await host.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityB),
    );
    expect(error).toBeNull();
    expect(claimId).toBeTruthy();
    hostClaimId = claimId as string;

    // my_facility_claim returns it, joined with the facility.
    const mine = await host.rpc("my_facility_claim");
    expect(mine.error).toBeNull();
    const rows = mine.data as unknown as ClaimRow[];
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(hostClaimId);
    expect(rows[0].status).toBe("pending");
    expect(rows[0].facility_id).toBe(fx.facilityB);
    expect(rows[0].facility_name).toBe("Fixture Facility B");
    expect(rows[0].claimant_name).toBe("Casey Claimant");
    expect(rows[0].reviewed_at).toBeNull();

    // Direct table read (RLS "claimants read their own") also sees it.
    const direct = await host.from("facility_claims").select("id, status");
    expect(direct.error).toBeNull();
    expect(direct.data?.map((r) => r.id)).toContain(hostClaimId);
  });

  it("a claimant cannot read someone else's claim", async () => {
    const manager = managerC;

    // Direct read: the host's claim must be invisible to another non-operator.
    const direct = await manager.from("facility_claims").select("id");
    expect(direct.error).toBeNull();
    expect(direct.data?.map((r) => r.id)).not.toContain(hostClaimId);

    // And my_facility_claim is empty for a user who never claimed.
    const mine = await manager.rpc("my_facility_claim");
    expect(mine.error).toBeNull();
    expect(mine.data as unknown as ClaimRow[]).toHaveLength(0);
  });

  it("RLS blocks inserting a claim as someone else or with a non-pending status", async () => {
    const host = hostC;

    // Spoofed user_id → WITH CHECK (user_id = auth.uid()) rejects it.
    const spoofed = await host.from("facility_claims").insert({
      user_id: fx.manager.id,
      facility_id: fx.facilityA,
      claimant_name: "Spoof",
      claimant_role: "Owner",
    });
    expect(spoofed.error).not.toBeNull();

    // Self-approved insert → WITH CHECK (status = 'pending') rejects it.
    const preApproved = await host.from("facility_claims").insert({
      user_id: fx.host.id,
      facility_id: fx.facilityA,
      claimant_name: "Sneaky",
      claimant_role: "Owner",
      status: "approved",
    });
    expect(preApproved.error).not.toBeNull();
  });

  // ── submit guards ─────────────────────────────────────────────────────────

  it("a second pending claim by the same user is rejected with a clear message", async () => {
    const host = hostC;
    const { error } = await host.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityA),
    );
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/already have a pending claim/i);
  });

  it("claiming a facility the user already manages is rejected with a clear message", async () => {
    const manager = managerC;
    const { error } = await manager.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityA),
    );
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/already manage/i);
  });

  it("a blank claimant name is rejected (server-side validation)", async () => {
    const manager = managerC;
    const { error } = await manager.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityB, { p_name: "   " }),
    );
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/name/i);
  });

  // ── operator-only gates (fail closed) ─────────────────────────────────────

  it("non-operators calling list_facility_claims are denied — including managers", async () => {
    const host = hostC;
    const hostList = await host.rpc("list_facility_claims");
    expect(hostList.error).not.toBeNull();
    expect(hostList.error?.message).toMatch(/not authorized/i);

    // A manager IS a portal admin, but the queue is operator-only.
    const manager = managerC;
    const mgrList = await manager.rpc("list_facility_claims");
    expect(mgrList.error).not.toBeNull();
    expect(mgrList.error?.message).toMatch(/not authorized/i);
  });

  it("non-operators calling review_facility_claim are denied and nothing changes", async () => {
    const manager = managerC;
    const { error } = await manager.rpc("review_facility_claim", {
      p_claim_id: hostClaimId,
      p_approve: true,
    });
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/not authorized/i);

    // The claim is untouched and no manager grant appeared.
    const svc = serviceClient();
    const claim = await svc
      .from("facility_claims")
      .select("status, reviewed_at")
      .eq("id", hostClaimId)
      .single();
    expect(claim.data?.status).toBe("pending");
    expect(claim.data?.reviewed_at).toBeNull();

    const grants = await svc
      .from("facility_managers")
      .select("user_id")
      .eq("user_id", fx.host.id);
    expect(grants.data).toHaveLength(0);
  });

  it("claimants cannot UPDATE their claim directly (no UPDATE policy)", async () => {
    const host = hostC;
    const upd = await host
      .from("facility_claims")
      .update({ status: "approved" })
      .eq("id", hostClaimId)
      .select("id");
    // No UPDATE policy → zero rows affected (or an outright error).
    if (upd.error === null) {
      expect(upd.data).toHaveLength(0);
    }

    const svc = serviceClient();
    const claim = await svc
      .from("facility_claims")
      .select("status")
      .eq("id", hostClaimId)
      .single();
    expect(claim.data?.status).toBe("pending");
  });

  // ── review: approve ───────────────────────────────────────────────────────

  it("approve → review fields set, EXACTLY ONE facility_managers row, is_portal_admin flips true", async () => {
    const claimant = approveeC;

    // Fresh signup: no portal access yet.
    expect((await claimant.rpc("is_portal_admin")).data).toBe(false);

    const { data: claimId, error: submitErr } = await claimant.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityB, { p_name: "Avery Approved" }),
    );
    expect(submitErr).toBeNull();

    const operator = operatorC;
    const { error: reviewErr } = await operator.rpc("review_facility_claim", {
      p_claim_id: claimId as string,
      p_approve: true,
      p_note: "Welcome aboard",
    });
    expect(reviewErr).toBeNull();

    // Review metadata written.
    const svc = serviceClient();
    const reviewed = await svc
      .from("facility_claims")
      .select("status, reviewed_at, reviewed_by, review_note")
      .eq("id", claimId as string)
      .single();
    expect(reviewed.data?.status).toBe("approved");
    expect(reviewed.data?.reviewed_at).not.toBeNull();
    expect(reviewed.data?.reviewed_by).toBe(fx.operator.id);
    expect(reviewed.data?.review_note).toBe("Welcome aboard");

    // Exactly one manager grant, role 'manager'.
    const grants = await svc
      .from("facility_managers")
      .select("role")
      .eq("user_id", approvee.id)
      .eq("facility_id", fx.facilityB);
    expect(grants.data).toHaveLength(1);
    expect(grants.data?.[0].role).toBe("manager");

    // The grant IS the portal access.
    expect((await claimant.rpc("is_portal_admin")).data).toBe(true);

    // The claimant sees the outcome.
    const mine = await claimant.rpc("my_facility_claim");
    const rows = mine.data as unknown as ClaimRow[];
    expect(rows[0].status).toBe("approved");
    expect(rows[0].review_note).toBe("Welcome aboard");
  });

  it("approve is idempotent when the manager row already exists (on conflict do nothing)", async () => {
    const claimant = premgrC;
    const { data: claimId, error: submitErr } = await claimant.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityB, { p_name: "Pat Premanaged" }),
    );
    expect(submitErr).toBeNull();

    // Simulate the race: the grant lands (e.g. via admin_add_manager) while the
    // claim sits in the queue.
    const svc = serviceClient();
    const preInsert = await svc
      .from("facility_managers")
      .insert({ facility_id: fx.facilityB, user_id: premgr.id, role: "manager" });
    expect(preInsert.error).toBeNull();

    const operator = operatorC;
    const { error: reviewErr } = await operator.rpc("review_facility_claim", {
      p_claim_id: claimId as string,
      p_approve: true,
    });
    expect(reviewErr).toBeNull();

    // Still exactly one row — the approve did not duplicate or error.
    const grants = await svc
      .from("facility_managers")
      .select("role")
      .eq("user_id", premgr.id)
      .eq("facility_id", fx.facilityB);
    expect(grants.data).toHaveLength(1);
  });

  // ── review: reject ────────────────────────────────────────────────────────

  it("reject → no manager row, claimant sees the note and can submit a fresh claim", async () => {
    const claimant = rejecteeC;
    const { data: claimId, error: submitErr } = await claimant.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityA, { p_name: "Riley Rejected" }),
    );
    expect(submitErr).toBeNull();

    const operator = operatorC;
    const { error: reviewErr } = await operator.rpc("review_facility_claim", {
      p_claim_id: claimId as string,
      p_approve: false,
      p_note: "Need proof of ownership",
    });
    expect(reviewErr).toBeNull();

    // No grant, no portal access.
    const svc = serviceClient();
    const grants = await svc
      .from("facility_managers")
      .select("user_id")
      .eq("user_id", rejectee.id);
    expect(grants.data).toHaveLength(0);
    expect((await claimant.rpc("is_portal_admin")).data).toBe(false);

    // The claimant can read the review note…
    const mine = await claimant.rpc("my_facility_claim");
    const rows = mine.data as unknown as ClaimRow[];
    expect(rows[0].status).toBe("rejected");
    expect(rows[0].review_note).toBe("Need proof of ownership");

    // …and the partial unique index no longer blocks a fresh attempt.
    const retry = await claimant.rpc(
      "submit_facility_claim",
      submitArgs(fx.facilityB, { p_name: "Riley Rejected" }),
    );
    expect(retry.error).toBeNull();
    expect(retry.data).not.toBe(claimId);

    // my_facility_claim now shows the NEW pending claim (most recent wins).
    const after = await claimant.rpc("my_facility_claim");
    const afterRows = after.data as unknown as ClaimRow[];
    expect(afterRows[0].id).toBe(retry.data as string);
    expect(afterRows[0].status).toBe("pending");
  });

  // ── operator queue ────────────────────────────────────────────────────────

  it("the operator queue lists pending claims oldest-first with facility name/city", async () => {
    const operator = operatorC;
    const { data, error } = await operator.rpc("list_facility_claims");
    expect(error).toBeNull();

    const rows = data as unknown as ClaimRow[];
    const ids = rows.map((r) => r.id);

    // Our two still-pending claims are in the queue (other rows may exist —
    // kickr-test is shared — so assert membership + relative order, not length).
    expect(ids).toContain(hostClaimId);
    const rejecteeRetry = rows.find((r) => r.user_id === rejectee.id);
    expect(rejecteeRetry).toBeDefined();
    expect(rejecteeRetry?.status).toBe("pending");

    // Oldest first: the host claimed before the rejectee's retry.
    expect(ids.indexOf(hostClaimId)).toBeLessThan(ids.indexOf(rejecteeRetry!.id));

    // Joined facility columns are present.
    const hostRow = rows.find((r) => r.id === hostClaimId);
    expect(hostRow?.facility_name).toBe("Fixture Facility B");

    // Approved/rejected claims never appear in the queue.
    expect(rows.every((r) => r.status === "pending")).toBe(true);
    expect(rows.map((r) => r.user_id)).not.toContain(approvee.id);
  });

  // ── list_claimable_facilities ─────────────────────────────────────────────

  it("list_claimable_facilities flags managed facilities and live claims", async () => {
    // The host has a pending claim on B and no grant on A.
    const host = hostC;
    const hostList = await host.rpc("list_claimable_facilities");
    expect(hostList.error).toBeNull();
    const hostRows = hostList.data as unknown as ClaimableRow[];
    expect(hostRows.find((r) => r.id === fx.facilityB)?.already_claimed).toBe(true);
    expect(hostRows.find((r) => r.id === fx.facilityA)?.already_claimed).toBe(false);

    // The manager manages A (no claim needed for the flag).
    const manager = managerC;
    const mgrList = await manager.rpc("list_claimable_facilities");
    const mgrRows = mgrList.data as unknown as ClaimableRow[];
    expect(mgrRows.find((r) => r.id === fx.facilityA)?.already_claimed).toBe(true);
    expect(mgrRows.find((r) => r.id === fx.facilityB)?.already_claimed).toBe(false);

    // p_query filters by name (id-based assertions — names aren't unique on a
    // shared test project).
    const filtered = await host.rpc("list_claimable_facilities", {
      p_query: "Fixture Facility A",
    });
    const filteredRows = filtered.data as unknown as ClaimableRow[];
    expect(filteredRows.map((r) => r.id)).toContain(fx.facilityA);
    expect(filteredRows.map((r) => r.id)).not.toContain(fx.facilityB);

    // Anon is denied outright.
    const anon = await anonClient().rpc("list_claimable_facilities");
    expect(anon.error).not.toBeNull();
  });
});
