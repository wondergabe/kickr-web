import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { anonClient, serviceClient, signedInClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const draftSlug = `cms-test-draft-${stamp}`;
const pubSlug = `cms-test-pub-${stamp}`;

describe.runIf(canRun)("CMS pages against kickr-test", () => {
  let fx: PortalFixture;
  type Client = SupabaseClient<Database>;
  let cmsOperatorC: Client;
  let managerC: Client;
  let anon: Client;
  const svc = serviceClient();

  beforeAll(async () => {
    fx = await seedPortalFixture();
    // upsert_cms_page/list_all_cms_pages/etc. gate on is_cms_operator(),
    // not is_portal_operator() (kickr-web CMS isolation), so this needs the
    // fixture's CMS operator rather than its portal operator.
    cmsOperatorC = await signedInClient(fx.cmsOperator);
    managerC = await signedInClient(fx.manager);
    anon = anonClient();
  }, 120000);

  afterAll(async () => {
    await svc.from("cms_pages").delete().in("slug", [draftSlug, pubSlug]);
    await fx.cleanup();
  });

  it("blocks anon and non-operator writes", async () => {
    const anonRes = await anon.rpc("upsert_cms_page", {
      p_slug: draftSlug, p_title: "x", p_meta_description: "", p_og_image_url: "",
      p_body_html: "<p>x</p>", p_body_json: [], p_status: "draft",
    });
    expect(anonRes.error).not.toBeNull();

    const mgrRes = await managerC.rpc("upsert_cms_page", {
      p_slug: draftSlug, p_title: "x", p_meta_description: "", p_og_image_url: "",
      p_body_html: "<p>x</p>", p_body_json: [], p_status: "draft",
    });
    expect(mgrRes.error?.message).toMatch(/not authorized/i);
  });

  it("operator creates a draft and a published page", async () => {
    const d = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: draftSlug, p_title: "Draft page", p_meta_description: "A draft.",
      p_og_image_url: "", p_body_html: "<p>draft body</p>", p_body_json: [], p_status: "draft",
    });
    expect(d.error).toBeNull();

    const p = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "Live.",
      p_og_image_url: "", p_body_html: "<h2>Hello</h2><p>live body</p>", p_body_json: [], p_status: "published",
    });
    expect(p.error).toBeNull();
  });

  it("anon sees only the published page in the public list", async () => {
    const { data } = await anon.rpc("list_published_cms_pages");
    const slugs = (data ?? []).map((r) => r.slug);
    expect(slugs).toContain(pubSlug);
    expect(slugs).not.toContain(draftSlug);
  });

  it("anon can get the published page but not the draft", async () => {
    const pub = await anon.rpc("get_cms_page", { p_slug: pubSlug });
    expect(pub.data?.[0]?.title).toBe("Published page");
    expect(pub.data?.[0]?.body_html).toContain("live body");

    const draft = await anon.rpc("get_cms_page", { p_slug: draftSlug });
    expect(draft.data ?? []).toHaveLength(0);
  });

  it("round-trips page-builder blocks through body_json", async () => {
    const blocks = [
      { id: "b1", type: "hero", heading: "Play tonight", align: "center" },
      { id: "b2", type: "faq", items: [{ q: "How long?", a: "60 minutes." }] },
    ];
    const saved = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "Live.",
      p_og_image_url: "", p_body_html: "", p_body_json: blocks, p_status: "published",
    });
    expect(saved.error).toBeNull();

    const { data } = await anon.rpc("get_cms_page", { p_slug: pubSlug });
    expect(data?.[0]?.body_json).toEqual(blocks);
  });

  it("rejects a body_json that is not an array of blocks", async () => {
    const bad = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "",
      p_og_image_url: "", p_body_html: "", p_body_json: { nope: true }, p_status: "published",
    });
    expect(bad.error?.message).toMatch(/array of blocks/i);
  });

  it("round-trips the page-level SEO fields", async () => {
    const saved = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "Live.",
      p_og_image_url: "", p_body_html: "", p_body_json: [], p_status: "published",
      p_page_type: "article", p_author_name: "Gabe", p_canonical_url: "https://getkickr.com/x",
      p_noindex: true, p_is_template: true, p_template_label: "City guide",
    });
    expect(saved.error).toBeNull();

    const { data } = await cmsOperatorC.rpc("get_cms_page", { p_slug: pubSlug });
    expect(data?.[0]).toMatchObject({
      page_type: "article",
      author_name: "Gabe",
      canonical_url: "https://getkickr.com/x",
      noindex: true,
      is_template: true,
      template_label: "City guide",
    });

    // The sitemap reads noindex off the public list, so it has to be there.
    const pub = await anon.rpc("list_published_cms_pages");
    expect(pub.data?.find((r) => r.slug === pubSlug)?.noindex).toBe(true);
  });

  it("stores blank SEO fields as null rather than empty strings", async () => {
    const saved = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "Live.",
      p_og_image_url: "", p_body_html: "", p_body_json: [], p_status: "published",
      p_page_type: "page", p_author_name: "  ", p_canonical_url: "",
      p_noindex: false, p_is_template: false, p_template_label: "",
    });
    expect(saved.error).toBeNull();

    const { data } = await cmsOperatorC.rpc("get_cms_page", { p_slug: pubSlug });
    expect(data?.[0]?.author_name).toBeNull();
    expect(data?.[0]?.canonical_url).toBeNull();
  });

  it("rejects a page type that isn't page or article", async () => {
    const bad = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "",
      p_og_image_url: "", p_body_html: "", p_body_json: [], p_status: "published",
      p_page_type: "listicle",
    });
    expect(bad.error?.message).toMatch(/page or article/i);
  });

  it("still accepts the pre-SEO 7-argument call, defaulting the new fields", async () => {
    // The deployed app calls this arity until the SEO code ships. It writes —
    // but the SEO fields fall back to their defaults, so an old caller saving a
    // page reverts them. That window closes when the app deploys.
    const saved = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: pubSlug, p_title: "Published page", p_meta_description: "Live.",
      p_og_image_url: "", p_body_html: "", p_body_json: [], p_status: "published",
    });
    expect(saved.error).toBeNull();

    const { data } = await cmsOperatorC.rpc("get_cms_page", { p_slug: pubSlug });
    expect(data?.[0]?.page_type).toBe("page");
    expect(data?.[0]?.noindex).toBe(false);
  });

  it("operator can get the draft (preview) and list all pages", async () => {
    const draft = await cmsOperatorC.rpc("get_cms_page", { p_slug: draftSlug });
    expect(draft.data?.[0]?.status).toBe("draft");

    const all = await cmsOperatorC.rpc("list_all_cms_pages");
    const slugs = (all.data ?? []).map((r) => r.slug);
    expect(slugs).toEqual(expect.arrayContaining([draftSlug, pubSlug]));

    // Manager cannot list all.
    const mgr = await managerC.rpc("list_all_cms_pages");
    expect(mgr.error?.message).toMatch(/not authorized/i);
  });

  it("stamps published_at on publish and clears it on unpublish", async () => {
    const before = await cmsOperatorC.rpc("get_cms_page", { p_slug: pubSlug });
    expect(before.data?.[0]?.published_at).not.toBeNull();

    const unpub = await cmsOperatorC.rpc("set_cms_page_status", {
      p_slug: pubSlug, p_status: "draft",
    });
    expect(unpub.error).toBeNull();
    const after = await cmsOperatorC.rpc("get_cms_page", { p_slug: pubSlug });
    expect(after.data?.[0]?.published_at).toBeNull();
  });

  it("rejects a bad slug and an over-long meta description", async () => {
    const badSlug = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: "Bad Slug", p_title: "x", p_meta_description: "", p_og_image_url: "",
      p_body_html: "", p_body_json: [], p_status: "draft",
    });
    expect(badSlug.error?.message).toMatch(/kebab-case/i);

    const longMeta = await cmsOperatorC.rpc("upsert_cms_page", {
      p_slug: `${draftSlug}-2`, p_title: "x", p_meta_description: "x".repeat(161),
      p_og_image_url: "", p_body_html: "", p_body_json: [], p_status: "draft",
    });
    expect(longMeta.error).not.toBeNull();
  });

  it("operator deletes a page", async () => {
    const del = await cmsOperatorC.rpc("delete_cms_page", { p_slug: draftSlug });
    expect(del.error).toBeNull();
    const gone = await cmsOperatorC.rpc("get_cms_page", { p_slug: draftSlug });
    expect(gone.data ?? []).toHaveLength(0);
  });
});
