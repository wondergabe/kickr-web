import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, serviceClient, anonClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

type Client = SupabaseClient<Database>;

// Timestamped, not a literal: a crashed run must not leave a permanent row
// behind in kickr-test, a shared project. Same shape as
// tests/db/cmsCodePages.integration.test.ts's `code-page-${Date.now()}`.
const SLUG = `category-test-page-${Date.now()}`;
// The deploy-window test below must prove the fresh-insert path rather than
// distinguish itself only via a leftover row on SLUG — see finding notes on
// cmsCodePages.integration.test.ts's `${SLUG}-old`.
const OLD_CALLER_SLUG = `${SLUG}-old`;
// A published fixture page: list_published_cms_pages and anon's get_cms_page
// access both require status = 'published', which SLUG (used for the
// draft-only validation tests above) never is.
const PUBLISHED_SLUG = `${SLUG}-published`;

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
    // `operator` can be undefined if beforeAll failed at signedInClient (the
    // auth rate limit this comment warns about) — an unguarded call here
    // would throw and bury the real failure under a TypeError.
    await operator?.rpc("delete_cms_page", { p_slug: SLUG });
    await operator?.rpc("delete_cms_page", { p_slug: OLD_CALLER_SLUG });
    await operator?.rpc("delete_cms_page", { p_slug: PUBLISHED_SLUG });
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
  // keep working after the migration and before the app ships. A distinct,
  // never-before-touched slug proves this call took the fresh-insert path
  // rather than merely inheriting SLUG's leftover category from the previous
  // test — run this test in isolation and it must still mean something.
  it("accepts a 17-argument call and stores a null category", async () => {
    const { error } = await operator.rpc("upsert_cms_page", {
      p_slug: OLD_CALLER_SLUG,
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

    const { data } = await operator.rpc("get_cms_page", { p_slug: OLD_CALLER_SLUG });
    expect(data?.[0]?.category).toBeNull();
  });

  // The deploy-window test above only covers a 17-argument INSERT (OLD_CALLER_SLUG
  // is fresh). What would actually happen during the deploy window is an
  // already-deployed app UPDATING a row that already has a category — the app
  // was in production before this migration shipped, so any row it touches
  // predates category existing, but a row seeded by the migration's own test
  // fixtures, or written by a since-updated caller, would have one. The
  // `on conflict (slug) do update set category = excluded.category` clause
  // means a 17-argument call — which never sends p_category, so it defaults
  // to null — NULLS OUT the existing category on update. Prove that's the
  // real, if surprising, behavior: this is not a bug this migration
  // introduces (the app is never simultaneously on 13-arg calls with a
  // category already set — categories only exist post-migration), but the
  // deploy window is exactly when a 17-argument (pre-app-deploy) caller CAN
  // collide with a row a human already gave a category via SQL or the
  // dashboard, and silently wiping it is worth having in writing.
  it("accepts a 17-argument call updating an already-categorised row, and nulls the category", async () => {
    const { error: seedError } = await operator.rpc("upsert_cms_page", {
      p_slug: OLD_CALLER_SLUG,
      p_title: "Category test page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_category: "blog",
    });
    expect(seedError).toBeNull();

    const { data: seeded } = await operator.rpc("get_cms_page", { p_slug: OLD_CALLER_SLUG });
    expect(seeded?.[0]?.category).toBe("blog");

    const { error: updateError } = await operator.rpc("upsert_cms_page", {
      p_slug: OLD_CALLER_SLUG,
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
    expect(updateError).toBeNull();

    const { data: updated } = await operator.rpc("get_cms_page", { p_slug: OLD_CALLER_SLUG });
    expect(updated?.[0]?.category).toBeNull();
  });

  // Asserting error===null is not enough: it was true while a stale overload
  // was live and silently dropping the new column. Prove there is exactly one
  // of each RPC this migration drops and recreates — get_cms_page's return
  // type widens here too, so it is exactly as exposed to the same trap as
  // upsert_cms_page.
  //
  // count_functions_named is granted to service_role only (see
  // 20260726150000_test_count_functions_named.sql and
  // tests/db/cmsCodePages.integration.test.ts, which calls it the same way) —
  // it is test tooling, not an application RPC, so the CMS-operator client
  // cannot call it; a service-role client is required here.
  it("leaves exactly one upsert_cms_page and get_cms_page — no stale overload", async () => {
    const svc = serviceClient();

    const upsertCount = await svc.rpc("count_functions_named", {
      p_name: "upsert_cms_page",
    });
    expect(upsertCount.error).toBeNull();
    expect(upsertCount.data).toBe(1);

    const getCount = await svc.rpc("count_functions_named", {
      p_name: "get_cms_page",
    });
    expect(getCount.error).toBeNull();
    expect(getCount.data).toBe(1);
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
    // Loosely matching /kebab-case/i would also match the slug-format error
    // message ("Slug must be lowercase-kebab-case..."), which would pass even
    // if this validation fired on the wrong field. Anchor on the category
    // wording specifically.
    expect(error?.message).toMatch(/Category must be/);
  });

  it("returns category from list_published_cms_pages and list_all_cms_pages for a published page", async () => {
    const { error: upErr } = await operator.rpc("upsert_cms_page", {
      p_slug: PUBLISHED_SLUG,
      p_title: "Published category page",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "published",
      p_category: "blog",
    });
    expect(upErr).toBeNull();

    const { data: publishedList, error: publishedErr } =
      await operator.rpc("list_published_cms_pages");
    expect(publishedErr).toBeNull();
    expect(publishedList?.find((p) => p.slug === PUBLISHED_SLUG)?.category).toBe(
      "blog",
    );

    const { data: allList, error: allErr } = await operator.rpc("list_all_cms_pages");
    expect(allErr).toBeNull();
    expect(allList?.find((p) => p.slug === PUBLISHED_SLUG)?.category).toBe("blog");
  });

  // The assertion that would catch list_all_cms_pages being accidentally
  // recreated against is_portal_operator() instead of is_cms_operator() — see
  // the same probe pattern in tests/db/cmsRole.integration.test.ts. This
  // migration restates the function body verbatim, but a drift here would be
  // a silent authorization regression, not a query error.
  it("still refuses a portal operator who is not a CMS operator at list_all_cms_pages", async () => {
    const portal = await signedInClient(fx.portalOperator);
    const { error } = await portal.rpc("list_all_cms_pages");
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  // A published page must stay reachable by an anonymous caller through
  // get_cms_page — every public /{slug} page and the sitemap depend on it.
  // If the DROP + CREATE in this migration had dropped that grant, every
  // public CMS page and the sitemap would 500 in production while the rest
  // of this suite (which only ever calls through an authenticated operator
  // client) stayed green.
  it("lets an anon client read a published page via get_cms_page", async () => {
    const { data, error } = await anonClient().rpc("get_cms_page", {
      p_slug: PUBLISHED_SLUG,
    });
    expect(error).toBeNull();
    expect(data?.[0]?.slug).toBe(PUBLISHED_SLUG);
    expect(data?.[0]?.category).toBe("blog");
  });

  // list_all_cms_pages must stay unreachable by anon at the Postgres ACL
  // level, not merely gated by the function body's is_cms_operator() check —
  // this is exactly the property finding #1 restores (the restated revoke
  // dropped `anon`, and Supabase's default privileges hand a fresh CREATE
  // EXECUTE on that role back). A permission-denied error is raised by
  // Postgres before the function body ever runs, so it is a different shape
  // from the body's own "Not authorized" exception — asserting the
  // permission-denied shape (and NOT the body's message) is what would catch
  // the revoke silently eroding back to `from public` only.
  it("refuses an anon client at list_all_cms_pages with a permission error, not the body's authorization message", async () => {
    const { error } = await anonClient().rpc("list_all_cms_pages");
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/permission denied/i);
    expect(error!.message).not.toMatch(/not authorized/i);
  });
});
