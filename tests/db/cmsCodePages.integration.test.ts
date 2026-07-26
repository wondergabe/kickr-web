import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, serviceClient } from "../support/testClients";

/*
 * Phase 1 of the code-pages spec: four new columns that must round-trip through
 * upsert_cms_page and come back out of get_cms_page. The RPC's new parameters
 * carry SQL defaults, so the 13-argument caller must keep working unchanged —
 * that is what makes the migration safe to apply before the app that uses it.
 */
let fx: CmsRoleFixture;
const SLUG = `code-page-${Date.now()}`;

beforeAll(async () => {
  fx = await seedCmsRoleFixture();
});

afterAll(async () => {
  await fx.cleanup();
});

describe("cms_pages code columns", () => {
  it("round-trips headline, css, js and json_ld", async () => {
    const cms = await signedInClient(fx.cmsOperator);

    const { error: upErr } = await cms.rpc("upsert_cms_page", {
      p_slug: SLUG,
      p_title: "Search title",
      p_meta_description: "d",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
      p_headline: "On-page headline",
      p_page_css: "h2 { color: red; }",
      p_page_js: "console.log('hi')",
      p_json_ld: { "@type": "FAQPage" },
    });
    expect(upErr).toBeNull();

    const { data } = await cms.rpc("get_cms_page", { p_slug: SLUG });
    const row = data![0];
    expect(row.headline).toBe("On-page headline");
    expect(row.page_css).toBe("h2 { color: red; }");
    expect(row.page_js).toBe("console.log('hi')");
    expect(row.json_ld).toEqual({ "@type": "FAQPage" });
  });

  // The deploy-window guarantee: the migration can land before the app. An
  // `error === null` from the 13-arg call alone can't tell that guarantee apart
  // from the bug 20260726140000 fixed: a stale 13-arg overload of
  // upsert_cms_page resolving ahead of the widened one (an exact-arity match
  // beats one that relies on defaults) also returns error === null, while
  // silently writing none of the four new columns. Reading the row back is
  // what actually distinguishes "used SQL defaults" from "used the wrong
  // function" — and the pg_proc count below is what would have caught the
  // stale overload directly, without depending on this row-shape inference.
  it("still accepts the old 13-argument call, without silently dropping the new columns onto a stale overload", async () => {
    const cms = await signedInClient(fx.cmsOperator);
    const oldSlug = `${SLUG}-old`;
    const { error } = await cms.rpc("upsert_cms_page", {
      p_slug: oldSlug,
      p_title: "Old caller",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
    });
    expect(error).toBeNull();

    const { data } = await cms.rpc("get_cms_page", { p_slug: oldSlug });
    const row = data![0];
    expect(row.headline).toBeNull();
    expect(row.page_css).toBeNull();
    expect(row.page_js).toBeNull();
    expect(row.json_ld).toBeNull();
  });

  // Direct check for the failure mode itself: CREATE OR REPLACE does not
  // replace a function whose argument list differs from the version already in
  // the catalog, it adds an overload — so a re-applied or drifted migration
  // could resurrect the dropped 13-arg upsert_cms_page alongside the current
  // one without any RPC call ever failing. PostgREST only exposes `public`
  // (see tests/support/testClients.ts's serviceClient — the RPC calls above go
  // through the anon-signed-in client instead, which is why this needs its
  // own client), so pg_proc itself is reached through a tiny SQL wrapper
  // (public.count_functions_named, added alongside this fix) rather than a
  // direct Postgres connection.
  it("has exactly one upsert_cms_page function in the catalog", async () => {
    const svc = serviceClient();
    const { data, error } = await svc.rpc("count_functions_named", {
      p_name: "upsert_cms_page",
    });
    expect(error).toBeNull();
    expect(data).toBe(1);
  });

  it("refuses a non-operator", async () => {
    const portal = await signedInClient(fx.portalOperator);
    const { error } = await portal.rpc("upsert_cms_page", {
      p_slug: `${SLUG}-nope`,
      p_title: "x",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
    });
    expect(error).not.toBeNull();
  });
});
