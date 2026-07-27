import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, serviceClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

type Client = SupabaseClient<Database>;

const SLUG = "zz-category-test-page";

describe.runIf(canRun)("cms_pages category", () => {
  let fx: CmsRoleFixture;
  // One signed-in client, reused across tests — kickr-test's Supabase Auth
  // rate-limits the token endpoint (~30 password grants / 5 min / IP), so
  // every DB-integration suite signs in exactly once per user in beforeAll
  // (see tests/db/cmsRole.integration.test.ts for the same pattern).
  let operator: Client;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
    operator = await signedInClient(fx.cmsOperator);
  }, 60000);

  afterAll(async () => {
    await operator.rpc("delete_cms_page", { p_slug: SLUG });
    await fx?.cleanup();
  }, 60000);

  it("round-trips a category through upsert and get", async () => {
    const { error } = await operator.rpc("upsert_cms_page", {
      p_slug: SLUG,
      p_title: "Category test page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_category: "blog",
    });
    expect(error).toBeNull();

    const { data } = await operator.rpc("get_cms_page", { p_slug: SLUG });
    expect(data?.[0]?.category).toBe("blog");
  });

  // The deploy-window guarantee: the currently deployed 17-argument caller must
  // keep working after the migration and before the app ships.
  it("accepts a 17-argument call and stores a null category", async () => {
    const { error } = await operator.rpc("upsert_cms_page", {
      p_slug: SLUG,
      p_title: "Category test page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_page_type: "page",
      p_author_name: "",
      p_canonical_url: "",
      p_noindex: false,
      p_is_template: false,
      p_template_label: "",
      p_headline: "",
      p_page_css: "",
      p_page_js: "",
      p_json_ld: null,
    });
    expect(error).toBeNull();

    const { data } = await operator.rpc("get_cms_page", { p_slug: SLUG });
    expect(data?.[0]?.category).toBeNull();
  });

  // Asserting error===null is not enough: it was true while a stale overload
  // was live and silently dropping the new column. Prove there is exactly one.
  //
  // count_functions_named is granted to service_role only (see
  // 20260726150000_test_count_functions_named.sql and
  // tests/db/cmsCodePages.integration.test.ts, which calls it the same way) —
  // it is test tooling, not an application RPC, so the CMS-operator client
  // cannot call it; a service-role client is required here.
  it("leaves exactly one upsert_cms_page — no stale overload", async () => {
    const svc = serviceClient();
    const { data, error } = await svc.rpc("count_functions_named", {
      p_name: "upsert_cms_page",
    });
    expect(error).toBeNull();
    expect(data).toBe(1);
  });

  it("stores an empty-string category as null", async () => {
    await operator.rpc("upsert_cms_page", {
      p_slug: SLUG,
      p_title: "Category test page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_category: "",
    });
    const { data } = await operator.rpc("get_cms_page", { p_slug: SLUG });
    expect(data?.[0]?.category).toBeNull();
  });

  it("rejects a category that isn't kebab-case", async () => {
    const { error } = await operator.rpc("upsert_cms_page", {
      p_slug: SLUG,
      p_title: "Category test page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_category: "Blog Posts",
    });
    expect(error?.message).toMatch(/kebab-case/i);
  });
});
