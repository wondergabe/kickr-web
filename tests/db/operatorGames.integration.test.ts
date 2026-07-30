import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { serviceClient, signedInClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

type RpcResult = {
  data: unknown;
  error: { message: string } | null;
};
type UntypedRpcClient = {
  rpc: (
    functionName: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<RpcResult>;
};

function rpc(
  client: SupabaseClient<Database>,
  functionName: string,
  args?: Record<string, unknown>,
): PromiseLike<RpcResult> {
  return (client as unknown as UntypedRpcClient).rpc(functionName, args);
}

describe.runIf(canRun).sequential(
  "operator-created game workflow against kickr-test",
  () => {
    let fx: PortalFixture;
    let operator: SupabaseClient<Database>;
    let manager: SupabaseClient<Database>;
    let cmsOperator: SupabaseClient<Database>;
    let fieldId: string;
    let slotId: string;
    let overlappingSlotId: string;
    let matchId: string;
    const requestKey = "33333333-3333-4333-8333-333333333333";

    beforeAll(async () => {
      fx = await seedPortalFixture();
      const svc = serviceClient();

      await svc
        .from("facilities")
        .update({ status: "active" })
        .eq("id", fx.facilityA);
      const { data: field, error: fieldError } = await svc
        .from("fields")
        .insert({
          facility_id: fx.facilityA,
          name: "Operator Game Field",
          size: "7v7",
          default_price: 120,
        })
        .select("id")
        .single();
      if (fieldError || !field) {
        throw new Error(`field fixture failed: ${fieldError?.message}`);
      }
      fieldId = field.id;

      await svc
        .from("profiles")
        .update({ is_host: true, display_name: "Approved Host" })
        .eq("id", fx.host.id);

      const start = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const end = new Date(start.getTime() + 90 * 60 * 1000);
      const { data: slots, error: slotError } = await svc
        .from("slots")
        .insert([
          {
            facility_id: fx.facilityA,
            field_id: fieldId,
            start_time: start.toISOString(),
            end_time: end.toISOString(),
            field_size: "7v7",
            base_price: 120,
            status: "open",
          },
          {
            facility_id: fx.facilityA,
            field_id: fieldId,
            start_time: new Date(start.getTime() + 15 * 60 * 1000).toISOString(),
            end_time: new Date(end.getTime() + 15 * 60 * 1000).toISOString(),
            field_size: "7v7",
            base_price: 120,
            status: "open",
          },
        ])
        .select("id")
        .order("start_time");
      if (slotError || !slots || slots.length !== 2) {
        throw new Error(`slot fixture failed: ${slotError?.message}`);
      }
      [slotId, overlappingSlotId] = slots.map((slot) => slot.id);

      [operator, manager, cmsOperator] = await Promise.all([
        signedInClient(fx.operator),
        signedInClient(fx.manager),
        signedInClient(fx.cmsOperator),
      ]);
    }, 60000);

    afterAll(async () => {
      if (!fx) return;
      type AuditDeleteClient = {
        from: (table: string) => {
          delete: () => {
            eq: (
              column: string,
              value: string,
            ) => PromiseLike<{ error: { message: string } | null }>;
          };
        };
      };
      const svc = serviceClient() as unknown as AuditDeleteClient;
      await svc
        .from("operator_game_creation_audit")
        .delete()
        .eq("actor_id", fx.operator.id);
      await fx.cleanup();
    }, 60000);

    const gameArgs = (selectedSlotId: string, idempotencyKey: string) => ({
      p_slot_id: selectedSlotId,
      p_host_id: fx.host.id,
      p_skill_level: "all",
      p_gender_mix: "coed",
      p_player_cap: 14,
      p_min_players: 12,
      p_description: "Integration test game",
      p_idempotency_key: idempotencyKey,
    });

    it("fails closed for facility managers and content CMS operators", async () => {
      expect((await rpc(manager, "portal_list_open_game_slots")).error).not.toBeNull();
      expect(
        (await rpc(cmsOperator, "portal_list_approved_hosts")).error,
      ).not.toBeNull();
      expect(
        (
          await rpc(
            manager,
            "portal_create_assigned_game",
            gameArgs(slotId, requestKey),
          )
        ).error,
      ).not.toBeNull();
    });

    it("lists open inventory and approved hosts for the portal operator", async () => {
      const slots = await rpc(operator, "portal_list_open_game_slots");
      const hosts = await rpc(operator, "portal_list_approved_hosts");
      expect(slots.error).toBeNull();
      expect(hosts.error).toBeNull();
      expect(slots.data).toEqual(
        expect.arrayContaining([expect.objectContaining({ slot_id: slotId })]),
      );
      expect(hosts.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ user_id: fx.host.id }),
        ]),
      );
    });

    it("atomically creates the game, claims the slot, and reserves the host", async () => {
      const created = await rpc(
        operator,
        "portal_create_assigned_game",
        gameArgs(slotId, requestKey),
      );
      expect(created.error).toBeNull();
      expect(typeof created.data).toBe("string");
      matchId = created.data as string;

      const svc = serviceClient();
      const [match, slot, reservation] = await Promise.all([
        svc.from("matches").select("*").eq("id", matchId).single(),
        svc.from("slots").select("status").eq("id", slotId).single(),
        svc
          .from("reservations")
          .select("*")
          .eq("match_id", matchId)
          .eq("player_id", fx.host.id)
          .single(),
      ]);
      expect(match.error).toBeNull();
      expect(match.data?.host_id).toBe(fx.host.id);
      expect(slot.data?.status).toBe("claimed");
      expect(reservation.error).toBeNull();
      expect(reservation.data?.status).toBe("confirmed");
    });

    it("returns the original match for an identical idempotent retry", async () => {
      const retried = await rpc(
        operator,
        "portal_create_assigned_game",
        gameArgs(slotId, requestKey),
      );
      expect(retried.error).toBeNull();
      expect(retried.data).toBe(matchId);

      const { count } = await serviceClient()
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("slot_id", slotId);
      expect(count).toBe(1);
    });

    it("rejects assigning the same host to an overlapping game", async () => {
      const conflict = await rpc(
        operator,
        "portal_create_assigned_game",
        gameArgs(
          overlappingSlotId,
          "55555555-5555-4555-8555-555555555555",
        ),
      );
      expect(conflict.error?.message).toMatch(/already has a game/i);

      const { data: slot } = await serviceClient()
        .from("slots")
        .select("status")
        .eq("id", overlappingSlotId)
        .single();
      expect(slot?.status).toBe("open");
    });
  },
);
