import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient } from "../support/testClients";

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

  // The deploy-window guarantee: the migration can land before the app.
  it("still accepts the old 13-argument call", async () => {
    const cms = await signedInClient(fx.cmsOperator);
    const { error } = await cms.rpc("upsert_cms_page", {
      p_slug: `${SLUG}-old`,
      p_title: "Old caller",
      p_meta_description: "",
      p_og_image_url: "",
      p_body_html: "",
      p_body_json: [],
      p_status: "draft",
    });
    expect(error).toBeNull();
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
