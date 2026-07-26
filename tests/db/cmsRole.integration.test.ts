import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, anonClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

type Client = SupabaseClient<Database>;

describe.runIf(canRun)("is_cms_operator against kickr-test", () => {
  let fx: CmsRoleFixture;
  // One signed-in client per user, shared across tests — kickr-test's
  // Supabase Auth rate-limits the token endpoint (~30 password grants / 5
  // min / IP), so every DB-integration suite signs in exactly once per user
  // in beforeAll and reuses the client (see tests/db/facilityClaims
  // .integration.test.ts for the same pattern).
  let cmsC: Client;
  let portalC: Client;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
    cmsC = await signedInClient(fx.cmsOperator);
    portalC = await signedInClient(fx.portalOperator);
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("is true for a user with a cms_operators row", async () => {
    expect((await cmsC.rpc("is_cms_operator")).data).toBe(true);
  });

  it("is false for a portal operator who is not a CMS operator", async () => {
    expect((await portalC.rpc("is_cms_operator")).data).toBe(false);
  });

  it("is false for an anonymous caller", async () => {
    expect((await anonClient().rpc("is_cms_operator")).data).toBe(false);
  });
});

describe.runIf(canRun)("the two operator roles are disjoint", () => {
  let fx: CmsRoleFixture;
  let cmsC: Client;
  let portalC: Client;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
    cmsC = await signedInClient(fx.cmsOperator);
    portalC = await signedInClient(fx.portalOperator);
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("refuses a portal-only operator at a CMS write RPC", async () => {
    const { error } = await portalC.rpc("upsert_seo_page_meta", {
      p_path: "/__role_split_probe",
      p_title: "probe",
      p_description: "probe",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  // This is the most important assertion in the suite (per the CMS operator
  // isolation spec): migration 20260726100100 repoints 13 RPCs from
  // is_portal_operator() to is_cms_operator(), and a missed repoint on any
  // one of them would silently let a portal-only operator write through it.
  // Probing only upsert_seo_page_meta above wouldn't catch a repoint that
  // was missed on, say, upsert_cms_page — so this spreads the same check
  // across a representative sample of the other repointed RPCs: the CMS page
  // write path (upsert/status/delete) and one more SEO write RPC beyond the
  // page-meta one already covered. All four raise before ever touching a
  // row when the caller isn't a CMS operator, so none of this needs cleanup.

  it("refuses a portal-only operator at upsert_cms_page", async () => {
    const { error } = await portalC.rpc("upsert_cms_page", {
      p_slug: "__role_split_probe",
      p_title: "probe",
      p_meta_description: "probe",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  it("refuses a portal-only operator at set_cms_page_status", async () => {
    const { error } = await portalC.rpc("set_cms_page_status", {
      p_slug: "__role_split_probe",
      p_status: "draft",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  it("refuses a portal-only operator at delete_cms_page", async () => {
    const { error } = await portalC.rpc("delete_cms_page", {
      p_slug: "__role_split_probe",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  it("refuses a portal-only operator at upsert_seo_faq", async () => {
    const { error } = await portalC.rpc("upsert_seo_faq", {
      p_group: "home",
      p_question: "probe?",
      p_answer: "probe.",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  it("refuses a CMS-only operator at a claims RPC", async () => {
    const { error } = await cmsC.rpc("list_facility_claims");
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });
});
