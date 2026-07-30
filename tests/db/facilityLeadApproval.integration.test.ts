import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

type Client = SupabaseClient<Database>;
type RpcResult = {
  data: unknown;
  error: { message: string } | null;
};
type UntypedClient = {
  rpc(
    functionName: string,
    args?: Record<string, unknown>,
  ): PromiseLike<RpcResult>;
  from(table: string): {
    select(columns?: string): {
      eq(
        column: string,
        value: string,
      ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
      then: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>["then"];
    };
    insert(values: Record<string, unknown> | Record<string, unknown>[]): {
      select(columns: string): {
        single(): PromiseLike<{
          data: Record<string, unknown> | null;
          error: { message: string } | null;
        }>;
      };
    };
    delete(): {
      in(
        column: string,
        values: string[],
      ): PromiseLike<{ error: { message: string } | null }>;
    };
  };
};

function raw(client: Client): UntypedClient {
  return client as unknown as UntypedClient;
}

function rpc(
  client: Client,
  name: string,
  args?: Record<string, unknown>,
): PromiseLike<RpcResult> {
  return raw(client).rpc(name, args);
}

describe.runIf(canRun).sequential(
  "private facility-request approval against kickr-test",
  () => {
    let fx: PortalFixture;
    let player: TestUser;
    let operator: Client;
    let manager: Client;
    let host: Client;
    let playerClient: Client;
    let cmsOperator: Client;
    const leadIds: string[] = [];
    const createdFacilityIds: string[] = [];
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

    async function submitLead(
      facilityName: string,
      email: string,
      city = "Denver",
    ): Promise<string> {
      const result = await rpc(anonClient(), "submit_venue_lead", {
        p: {
          facility_name: facilityName,
          contact_name: "Facility Applicant",
          email,
          phone: "555-0199",
          city,
          message: "Integration test request",
          source: "integration-test",
        },
      });
      if (result.error || typeof result.data !== "string") {
        throw new Error(`lead setup failed: ${result.error?.message}`);
      }
      leadIds.push(result.data);
      return result.data;
    }

    beforeAll(async () => {
      fx = await seedPortalFixture();
      player = await createConfirmedUser();
      await serviceClient()
        .from("profiles")
        .update({ is_host: true })
        .eq("id", fx.host.id);
      [operator, manager, host, playerClient, cmsOperator] = await Promise.all([
        signedInClient(fx.operator),
        signedInClient(fx.manager),
        signedInClient(fx.host),
        signedInClient(player),
        signedInClient(fx.cmsOperator),
      ]);
    }, 120000);

    afterAll(async () => {
      const svc = raw(serviceClient());
      if (leadIds.length) {
        await svc.from("venue_leads").delete().in("id", leadIds);
      }
      if (createdFacilityIds.length) {
        await svc.from("facilities").delete().in("id", createdFacilityIds);
      }
      if (player) await deleteUser(player.id);
      await fx?.cleanup();
    }, 120000);

    it("blocks anon, players, hosts, managers, and CMS-only operators", async () => {
      const leadId = await submitLead(
        `Private Queue Probe ${stamp}`,
        `probe-${stamp}@kickrtest.local`,
      );

      const anonRead = await raw(anonClient()).from("venue_leads").select("id");
      expect(anonRead.error).not.toBeNull();

      for (const denied of [playerClient, host, manager, cmsOperator]) {
        const direct = await raw(denied).from("venue_leads").select("id");
        expect(direct.error).toBeNull();
        expect(direct.data).toEqual([]);

        const list = await rpc(denied, "portal_list_facility_leads");
        expect(list.error?.message).toMatch(/operator required/i);

        const review = await rpc(denied, "portal_review_facility_lead", {
          p_lead_id: leadId,
          p_approve: true,
        });
        expect(review.error?.message).toMatch(/operator required/i);
      }
    });

    it("shows applicant PII only to the portal operator and collapses duplicates", async () => {
      const name = `Duplicate Facility ${stamp}`;
      const email = `duplicate-${stamp}@kickrtest.local`;
      const newestId = await submitLead(name, email);

      const duplicate = await raw(serviceClient())
        .from("venue_leads")
        .insert({
          facility_name: name,
          contact_name: "Older Applicant",
          email,
          city: "Denver",
          source: "integration-test",
        })
        .select("id")
        .single();
      expect(duplicate.error).toBeNull();
      const duplicateId = String(duplicate.data?.id);
      leadIds.push(duplicateId);

      const queue = await rpc(operator, "portal_list_facility_leads");
      expect(queue.error).toBeNull();
      const rows = queue.data as Array<Record<string, unknown>>;
      const row = rows.find(
        (candidate) =>
          candidate.id === newestId || candidate.id === duplicateId,
      );
      expect(row).toMatchObject({
        facility_name: name,
        email,
        duplicate_submission_count: 2,
      });
      expect(
        rows.filter(
          (candidate) =>
            candidate.id === newestId || candidate.id === duplicateId,
        ),
      ).toHaveLength(1);
    });

    it("approves atomically, creates one draft, closes duplicates, and grants no access", async () => {
      const name = `Approved Facility ${stamp}`;
      const email = `approve-${stamp}@kickrtest.local`;
      const leadId = await submitLead(name, email);

      const duplicate = await raw(serviceClient())
        .from("venue_leads")
        .insert({
          facility_name: `  ${name.toUpperCase()}  `,
          email: email.toUpperCase(),
          city: "Denver",
          source: "integration-test",
        })
        .select("id")
        .single();
      const duplicateId = String(duplicate.data?.id);
      leadIds.push(duplicateId);

      const approved = await rpc(operator, "portal_review_facility_lead", {
        p_lead_id: leadId,
        p_approve: true,
        p_note: "Verified by phone",
      });
      expect(approved.error).toBeNull();
      expect(typeof approved.data).toBe("string");
      const facilityId = approved.data as string;
      createdFacilityIds.push(facilityId);

      const svc = raw(serviceClient());
      const facilities = await svc
        .from("facilities")
        .select("id, name, status")
        .eq("id", facilityId);
      expect(facilities.data).toEqual([
        expect.objectContaining({ id: facilityId, name, status: "draft" }),
      ]);

      const leads = await svc
        .from("venue_leads")
        .select("id, status, facility_id, reviewed_by")
        .eq("facility_id", facilityId);
      expect(leads.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: leadId,
            status: "converted",
            reviewed_by: fx.operator.id,
          }),
          expect.objectContaining({
            id: duplicateId,
            status: "declined",
            reviewed_by: fx.operator.id,
          }),
        ]),
      );

      const grants = await svc
        .from("facility_managers")
        .select("user_id")
        .eq("facility_id", facilityId);
      expect(grants.data).toEqual([]);

      const retry = await rpc(operator, "portal_review_facility_lead", {
        p_lead_id: leadId,
        p_approve: true,
      });
      expect(retry.error).toBeNull();
      expect(retry.data).toBe(facilityId);
    });

    it("reuses an exact existing facility instead of creating a duplicate", async () => {
      const leadId = await submitLead(
        "Fixture Facility B",
        `reuse-${stamp}@kickrtest.local`,
        "",
      );
      const result = await rpc(operator, "portal_review_facility_lead", {
        p_lead_id: leadId,
        p_approve: true,
      });
      expect(result.error).toBeNull();
      expect(result.data).toBe(fx.facilityB);
    });

    it("declines without creating or linking a facility", async () => {
      const name = `Declined Facility ${stamp}`;
      const leadId = await submitLead(
        name,
        `decline-${stamp}@kickrtest.local`,
      );
      const result = await rpc(operator, "portal_review_facility_lead", {
        p_lead_id: leadId,
        p_approve: false,
        p_note: "Could not verify",
      });
      expect(result.error).toBeNull();
      expect(result.data).toBeNull();

      const declined = await raw(serviceClient())
        .from("venue_leads")
        .select("status, facility_id, review_note")
        .eq("id", leadId);
      expect(declined.data).toEqual([
        expect.objectContaining({
          status: "declined",
          facility_id: null,
          review_note: "Could not verify",
        }),
      ]);
    });
  },
);
