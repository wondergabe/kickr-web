import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { anonClient, serviceClient, signedInClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const testPath = `/seo-test-${stamp}`;
const testPillarSlug = `seo-test-pillar-${stamp}`;
const testSpokeSlug = `seo-test-spoke-${stamp}`;

describe.runIf(canRun)("SEO content against kickr-test", () => {
  let fx: PortalFixture;

  type Client = SupabaseClient<Database>;
  let cmsOperatorC: Client;
  let managerC: Client;
  let anon: Client;
  const svc = serviceClient();

  beforeAll(async () => {
    fx = await seedPortalFixture();
    // The SEO write RPCs gate on is_cms_operator(), not is_portal_operator()
    // (kickr-web CMS isolation), so this needs the fixture's CMS operator
    // rather than its portal operator.
    cmsOperatorC = await signedInClient(fx.cmsOperator);
    managerC = await signedInClient(fx.manager);
    anon = anonClient();
  }, 120000);

  afterAll(async () => {
    // Belt-and-suspenders cleanup in case a test failed before its own delete.
    await svc.from("seo_page_meta").delete().eq("path", testPath);
    await svc.from("seo_resource_pillars").delete().eq("slug", testPillarSlug);
    await svc
      .from("seo_faqs")
      .delete()
      .ilike("question", `%seo-test-${stamp}%`);
    await fx.cleanup();
  });

  describe("public reads", () => {
    it("anon can list the seeded home FAQs", async () => {
      const { data, error } = await anon.rpc("list_seo_faqs", { p_group: "home" });
      expect(error).toBeNull();
      expect(data!.length).toBeGreaterThanOrEqual(5);
      // Ordered by sort_order.
      const orders = data!.map((r) => r.sort_order);
      expect(orders).toEqual([...orders].sort((a, b) => a - b));
    });

    it("anon gets no override for a path that has none", async () => {
      const { data, error } = await anon.rpc("get_seo_page_meta", {
        p_path: "/definitely-not-set",
      });
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("anon can list the seeded pillar and its spokes", async () => {
      const pillars = await anon.rpc("list_seo_pillars");
      expect(pillars.error).toBeNull();
      expect(pillars.data!.some((p) => p.slug === "pickup-soccer")).toBe(true);

      const spokes = await anon.rpc("list_seo_spokes", {
        p_pillar_slug: "pickup-soccer",
      });
      expect(spokes.error).toBeNull();
      expect(spokes.data!.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("write authorization", () => {
    it("refuses an anonymous write", async () => {
      const { error } = await anon.rpc("upsert_seo_page_meta", {
        p_path: testPath,
        p_title: "nope",
        p_description: "nope",
      });
      expect(error).not.toBeNull();
    });

    it("refuses a non-operator (manager) write", async () => {
      const { error } = await managerC.rpc("upsert_seo_page_meta", {
        p_path: testPath,
        p_title: "nope",
        p_description: "nope",
      });
      expect(error?.message).toMatch(/not authorized/i);
    });
  });

  describe("page meta (operator)", () => {
    it("upserts, reads back, then deletes an override", async () => {
      const { error: upErr } = await cmsOperatorC.rpc("upsert_seo_page_meta", {
        p_path: testPath,
        p_title: "Test title",
        p_description: "Test description",
      });
      expect(upErr).toBeNull();

      const read = await anon.rpc("get_seo_page_meta", { p_path: testPath });
      expect(read.data?.[0]).toEqual({
        title: "Test title",
        description: "Test description",
      });

      const { error: delErr } = await cmsOperatorC.rpc("delete_seo_page_meta", {
        p_path: testPath,
      });
      expect(delErr).toBeNull();

      const readAfter = await anon.rpc("get_seo_page_meta", { p_path: testPath });
      expect(readAfter.data).toEqual([]);
    });

    it("rejects a description over 160 characters", async () => {
      const { error } = await cmsOperatorC.rpc("upsert_seo_page_meta", {
        p_path: testPath,
        p_title: "x",
        p_description: "x".repeat(161),
      });
      expect(error).not.toBeNull();
      await cmsOperatorC.rpc("delete_seo_page_meta", { p_path: testPath });
    });
  });

  describe("FAQs (operator)", () => {
    it("inserts, updates in place, then deletes", async () => {
      const insert = await cmsOperatorC.rpc("upsert_seo_faq", {
        p_group: "home",
        p_question: `seo-test-${stamp} question`,
        p_answer: "original answer",
        p_sort_order: 99,
      });
      expect(insert.error).toBeNull();
      const id = insert.data as string;

      const update = await cmsOperatorC.rpc("upsert_seo_faq", {
        p_group: "home",
        p_question: `seo-test-${stamp} question`,
        p_answer: "updated answer",
        p_sort_order: 99,
        p_id: id,
      });
      expect(update.error).toBeNull();
      expect(update.data).toBe(id);

      const list = await anon.rpc("list_seo_faqs", { p_group: "home" });
      const row = list.data!.find((r) => r.id === id);
      expect(row?.answer).toBe("updated answer");

      const del = await cmsOperatorC.rpc("delete_seo_faq", { p_id: id });
      expect(del.error).toBeNull();

      const listAfter = await anon.rpc("list_seo_faqs", { p_group: "home" });
      expect(listAfter.data!.some((r) => r.id === id)).toBe(false);
    });

    it("rejects a blank question", async () => {
      const { error } = await cmsOperatorC.rpc("upsert_seo_faq", {
        p_group: "home",
        p_question: "   ",
        p_answer: "answer",
        p_sort_order: 0,
      });
      expect(error).not.toBeNull();
    });
  });

  describe("resources: pillar + spoke (operator)", () => {
    it("creates a pillar and spoke, then cascade-deletes on pillar delete", async () => {
      const pillar = await cmsOperatorC.rpc("upsert_seo_pillar", {
        p_slug: testPillarSlug,
        p_title: "Test pillar",
        p_meta_description: "A test pillar for the integration suite.",
        p_quick_answer: "This is a test.",
        p_anchor: "the test pillar",
        p_intro: ["intro paragraph"],
        p_sections: [{ heading: "H", paragraphs: ["P"] }],
      });
      expect(pillar.error).toBeNull();

      const spoke = await cmsOperatorC.rpc("upsert_seo_spoke", {
        p_pillar_slug: testPillarSlug,
        p_slug: testSpokeSlug,
        p_title: "Test spoke",
        p_meta_description: "A test spoke for the integration suite.",
        p_quick_answer: "This is a test spoke.",
        p_anchor: "the test spoke",
        p_sections: [{ heading: "H", paragraphs: ["P"] }],
      });
      expect(spoke.error).toBeNull();

      const spokesBefore = await anon.rpc("list_seo_spokes", {
        p_pillar_slug: testPillarSlug,
      });
      expect(spokesBefore.data).toHaveLength(1);

      const del = await cmsOperatorC.rpc("delete_seo_pillar", { p_slug: testPillarSlug });
      expect(del.error).toBeNull();

      const spokesAfter = await anon.rpc("list_seo_spokes", {
        p_pillar_slug: testPillarSlug,
      });
      expect(spokesAfter.data).toHaveLength(0);
    });

    it("rejects a spoke under a pillar that does not exist", async () => {
      const { error } = await cmsOperatorC.rpc("upsert_seo_spoke", {
        p_pillar_slug: "no-such-pillar",
        p_slug: testSpokeSlug,
        p_title: "Test spoke",
        p_meta_description: "desc",
        p_quick_answer: "answer",
        p_anchor: "anchor",
        p_sections: [],
      });
      expect(error?.message).toMatch(/does not exist/i);
    });

    it("rejects an uppercase slug", async () => {
      const { error } = await cmsOperatorC.rpc("upsert_seo_pillar", {
        p_slug: "Not-Kebab-Case",
        p_title: "x",
        p_meta_description: "x",
        p_quick_answer: "x",
        p_anchor: "x",
        p_intro: [],
        p_sections: [],
      });
      expect(error?.message).toMatch(/kebab-case/i);
    });
  });
});
