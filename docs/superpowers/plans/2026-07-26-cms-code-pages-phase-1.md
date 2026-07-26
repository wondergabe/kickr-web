# CMS Code Pages — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the operator author a CMS page as code — hand-written HTML, page-level CSS and JavaScript, a JSON-LD block, a separate on-page headline, and an image panel that hands back pasteable URLs.

**Architecture:** HTML keeps living in the existing `customHtml` block; CSS, JavaScript and JSON-LD become new page-level columns on `cms_pages`, because there is exactly one of each per page and its position never varies. Page CSS is scoped at render with native `@scope`, the same technique block CSS already uses. Nothing the public site currently serves moves: URLs, the sitemap and the breadcrumb trail are untouched.

**Tech Stack:** Next.js 16.2.11 (App Router, `src/app/[slug]/page.tsx`), React 19, Supabase (Postgres RLS + `SECURITY DEFINER` RPCs), Vitest (`unit` = jsdom, `server` = node), `sanitize-html`.

**Spec:** `docs/superpowers/specs/2026-07-26-cms-code-pages-design.md` (§13 phase 1)

## Global Constraints

- **Phase 2 is out of scope.** Do not add a `category` column, do not touch `src/app/[slug]/page.tsx`'s route shape, the sitemap, `RESERVED_SLUGS`, or the `/seo` page-meta form. Those belong to the category-URL plan.
- **`headline` falls back to `title` when blank** — no published page may change appearance when the column is added.
- **`<h1>` and `<script>` stay stripped from block HTML.** `ALLOWED_TAGS` in `src/lib/cms/customHtml.ts` is not modified. The page has dedicated fields for both now.
- **CSS is scoped at render, never on save.** The editor preview renders unsaved CSS; scoping on save would let a bare `h2 {}` repaint the CMS admin itself.
- **Caps:** `page_css` and `page_js` 40,000 characters each. (`docs/blog-templates/kickr-blog.css` is 9,939.)
- **The only blocking publish check stays the single-`h1` rule.** The new JSON-LD check is `severity: "warning"`.
- **New RPC parameters carry SQL defaults**, so the currently deployed caller keeps working during the deploy window.
- **kickr-test is `drcysaebqkelijbpxtln`. Never apply a migration to `xrduhifwueagtlwibhme` (production) as part of this plan.**

## File Structure

**Created:**
- `supabase/pending/20260726140000_cms_code_pages.sql` — the four columns + RPC changes
- `src/lib/cms/pageCss.ts` — page-level CSS scoping (pure, shared by renderer and preview)
- `src/lib/cms/pageCss.test.ts`
- `src/lib/cms/jsonLd.ts` — parse/validate operator JSON-LD, list its `@type`s
- `src/lib/cms/jsonLd.test.ts`
- `src/components/cms/PageCode.tsx` — renders scoped CSS, operator JSON-LD and page JS
- `src/components/cms/PageCode.test.tsx`
- `src/app/cms/(authenticated)/CodePanes.tsx` — the four code textareas
- `src/app/cms/(authenticated)/CodePanes.test.tsx`
- `src/app/cms/(authenticated)/MediaPanel.tsx` — bucket listing + copy-URL
- `src/app/cms/(authenticated)/MediaPanel.test.tsx`
- `tests/db/cmsCodePages.integration.test.ts`

**Modified:**
- `src/lib/supabase/database.types.ts` — hand-edit for the four columns and RPC args
- `src/lib/db/cms.ts` — `CmsPage`, `UpsertPageInput`, `upsertPage`, row mapping
- `src/lib/cms/seo/checks.ts` — `SeoInput.jsonLdTypes`, duplicate-`@type` warning
- `src/lib/cms/seo/checks.test.ts`
- `src/app/[slug]/page.tsx` — `headline` as the `<h1>`, mount `PageCode`
- `src/app/cms/(authenticated)/PageForm.tsx` — headline field, code-page mode
- `src/app/cms/(authenticated)/actions.ts` — carry the four new fields

---

## Task 1: The four columns

**Files:**
- Create: `supabase/pending/20260726140000_cms_code_pages.sql`
- Create: `tests/db/cmsCodePages.integration.test.ts`
- Modify: `src/lib/supabase/database.types.ts`
- Modify: `src/lib/db/cms.ts`

**Interfaces:**
- Produces: `CmsPage.headline: string | null`, `CmsPage.pageCss: string | null`, `CmsPage.pageJs: string | null`, `CmsPage.jsonLd: unknown | null`; `UpsertPageInput.headline/pageCss/pageJs/jsonLd: string | string | string | unknown`.

- [ ] **Step 1: Read the model this mirrors**

Read `supabase/pending/20260726000000_cms_seo_layer.sql`. It added six columns and six defaulted parameters to `upsert_cms_page` in exactly the shape this task needs. Copy its structure, not its content.

Note the live signature you are extending — 13 arguments, verified on both projects:

```
upsert_cms_page(p_slug text, p_title text, p_meta_description text,
  p_og_image_url text, p_body_html text, p_body_json jsonb, p_status text,
  p_page_type text DEFAULT 'page', p_author_name text DEFAULT NULL,
  p_canonical_url text DEFAULT NULL, p_noindex boolean DEFAULT false,
  p_is_template boolean DEFAULT false, p_template_label text DEFAULT NULL)
```

- [ ] **Step 2: Write the failing DB test**

Create `tests/db/cmsCodePages.integration.test.ts`:

```ts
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
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run tests/db/cmsCodePages.integration.test.ts`
Expected: FAIL — `p_headline` is not a known parameter of `upsert_cms_page`.

- [ ] **Step 4: Write the migration**

Create `supabase/pending/20260726140000_cms_code_pages.sql`:

```sql
-- Code pages: the operator authors HTML in the customHtml block, and the page
-- carries its own CSS, JavaScript and JSON-LD alongside it. See
-- docs/superpowers/specs/2026-07-26-cms-code-pages-design.md (phase 1).
--
-- `headline` splits the on-page <h1> off from `title`, which until now did both
-- jobs. It falls back to `title` when blank, so no published page changes.
--
-- The four new upsert parameters carry SQL DEFAULTs rather than becoming a
-- second overload, so the currently deployed 13-argument caller keeps working
-- during the deploy window — the same technique the SEO layer used.

alter table public.cms_pages
  add column if not exists headline  text,
  add column if not exists page_css  text,
  add column if not exists page_js   text,
  add column if not exists json_ld   jsonb;

create or replace function public.upsert_cms_page(
  p_slug text, p_title text, p_meta_description text, p_og_image_url text,
  p_body_html text, p_body_json jsonb, p_status text,
  p_page_type text default 'page', p_author_name text default null,
  p_canonical_url text default null, p_noindex boolean default false,
  p_is_template boolean default false, p_template_label text default null,
  p_headline text default null, p_page_css text default null,
  p_page_js text default null, p_json_ld jsonb default null)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_cms_operator() then
    raise exception 'Not authorized: only the operator can manage pages.';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Slug must be lowercase-kebab-case, e.g. "how-it-works".';
  end if;
  if btrim(coalesce(p_title, '')) = '' then
    raise exception 'Title is required.';
  end if;
  if char_length(coalesce(p_meta_description, '')) > 160 then
    raise exception 'Meta description must be 160 characters or fewer.';
  end if;
  if p_status not in ('draft', 'published') then
    raise exception 'Status must be draft or published.';
  end if;
  -- Blocks are an ordered array; anything else is a caller bug, not content.
  if p_body_json is not null and jsonb_typeof(p_body_json) <> 'array' then
    raise exception 'Page body must be an array of blocks.';
  end if;
  if coalesce(p_page_type, 'page') not in ('page', 'article') then
    raise exception 'Page type must be page or article.';
  end if;
  -- Caps match the editor's. Enforced here too: this RPC is the only door in.
  if char_length(coalesce(p_page_css, '')) > 40000 then
    raise exception 'Page CSS must be 40000 characters or fewer.';
  end if;
  if char_length(coalesce(p_page_js, '')) > 40000 then
    raise exception 'Page JavaScript must be 40000 characters or fewer.';
  end if;

  insert into public.cms_pages
    (slug, title, meta_description, og_image_url, body_html, body_json, status,
     page_type, author_name, canonical_url, noindex, is_template, template_label,
     headline, page_css, page_js, json_ld, published_at, updated_at)
  values (
    p_slug, btrim(p_title), nullif(btrim(coalesce(p_meta_description, '')), ''),
    nullif(btrim(coalesce(p_og_image_url, '')), ''), coalesce(p_body_html, ''),
    coalesce(p_body_json, '[]'::jsonb), p_status,
    coalesce(p_page_type, 'page'),
    nullif(btrim(coalesce(p_author_name, '')), ''),
    nullif(btrim(coalesce(p_canonical_url, '')), ''),
    coalesce(p_noindex, false),
    coalesce(p_is_template, false),
    nullif(btrim(coalesce(p_template_label, '')), ''),
    nullif(btrim(coalesce(p_headline, '')), ''),
    nullif(coalesce(p_page_css, ''), ''),
    nullif(coalesce(p_page_js, ''), ''),
    p_json_ld,
    case when p_status = 'published' then now() else null end,
    now()
  )
  on conflict (slug) do update set
    title = excluded.title,
    meta_description = excluded.meta_description,
    og_image_url = excluded.og_image_url,
    body_html = excluded.body_html,
    body_json = excluded.body_json,
    status = excluded.status,
    page_type = excluded.page_type,
    author_name = excluded.author_name,
    canonical_url = excluded.canonical_url,
    noindex = excluded.noindex,
    is_template = excluded.is_template,
    template_label = excluded.template_label,
    headline = excluded.headline,
    page_css = excluded.page_css,
    page_js = excluded.page_js,
    json_ld = excluded.json_ld,
    -- Stamp published_at the first time it goes live; keep the original after.
    published_at = case
      when excluded.status = 'published' and public.cms_pages.published_at is null then now()
      when excluded.status = 'published' then public.cms_pages.published_at
      else null
    end,
    updated_at = now();
end;
$function$
;

-- get_cms_page's return type widens, so it must be dropped and recreated.
drop function if exists public.get_cms_page(text);

create or replace function public.get_cms_page(p_slug text)
returns table(slug text, title text, meta_description text, og_image_url text,
  body_html text, body_json jsonb, status text, page_type text, author_name text,
  canonical_url text, noindex boolean, is_template boolean, template_label text,
  headline text, page_css text, page_js text, json_ld jsonb,
  published_at timestamptz, updated_at timestamptz)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.meta_description, p.og_image_url,
         p.body_html, p.body_json, p.status, p.page_type,
         p.author_name, p.canonical_url, p.noindex, p.is_template,
         p.template_label, p.headline, p.page_css, p.page_js, p.json_ld,
         p.published_at, p.updated_at
  from public.cms_pages p
  where p.slug = p_slug
    and (p.status = 'published' or public.is_cms_operator());
$function$
;

grant execute on function public.get_cms_page(text) to anon, authenticated, service_role;
```

- [ ] **Step 5: Apply to kickr-test**

Apply the file to project `drcysaebqkelijbpxtln` (kickr-test) only. Then verify:

```sql
select count(*) from information_schema.columns
where table_name = 'cms_pages'
  and column_name in ('headline','page_css','page_js','json_ld');
```

Expected: `4`.

- [ ] **Step 6: Run the DB test to verify it passes**

Run: `npx vitest run tests/db/cmsCodePages.integration.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 7: Hand-edit the generated types**

In `src/lib/supabase/database.types.ts`, add to the `cms_pages` Row/Insert/Update shapes:

```ts
headline: string | null
page_css: string | null
page_js: string | null
json_ld: Json | null
```

and add `p_headline?: string; p_page_css?: string; p_page_js?: string; p_json_ld?: Json` to the `upsert_cms_page` Args, plus the four fields to `get_cms_page`'s Returns.

- [ ] **Step 8: Extend the typed wrappers**

In `src/lib/db/cms.ts`, add to `CmsPage`:

```ts
  headline: string | null;
  pageCss: string | null;
  pageJs: string | null;
  jsonLd: unknown | null;
```

to `UpsertPageInput`:

```ts
  headline: string;
  pageCss: string;
  pageJs: string;
  jsonLd: unknown | null;
```

in the row mapper:

```ts
    headline: r.headline,
    pageCss: r.page_css,
    pageJs: r.page_js,
    jsonLd: r.json_ld,
```

and in `upsertPage`'s RPC arguments:

```ts
    p_headline: input.headline,
    p_page_css: input.pageCss,
    p_page_js: input.pageJs,
    p_json_ld: input.jsonLd as Json,
```

- [ ] **Step 9: Verify nothing else broke**

Run: `npx vitest run src/ && npx tsc --noEmit && npm run lint`
Expected: all pass. Existing callers of `upsertPage` will fail to typecheck until Task 5 supplies the new fields — if so, pass `""`/`null` there temporarily and let Task 5 wire the real values.

- [ ] **Step 10: Commit**

```bash
git add supabase/pending/20260726140000_cms_code_pages.sql tests/db/cmsCodePages.integration.test.ts src/lib/supabase/database.types.ts src/lib/db/cms.ts
git commit -m "Code pages 1: headline, page_css, page_js and json_ld columns"
```

---

## Task 2: Page-level CSS scoping

**Files:**
- Create: `src/lib/cms/pageCss.ts`
- Create: `src/lib/cms/pageCss.test.ts`

**Interfaces:**
- Consumes: `cssProblem` from `src/lib/cms/customCss.ts`.
- Produces: `PAGE_SCOPE_ATTR = "data-cms-page"`, `scopePageCss(css: string, slug: string): string`.

- [ ] **Step 1: Read the model this mirrors**

Read `src/lib/cms/customCss.ts`. `scopeCss` binds block CSS with native `@scope ([data-cms-html="<id>"])`. This task is the page-level twin: same technique, different attribute, and it must reuse `cssProblem` rather than re-implementing validation.

- [ ] **Step 2: Write the failing test**

Create `src/lib/cms/pageCss.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { scopePageCss, PAGE_SCOPE_ATTR } from "./pageCss";

describe("scopePageCss", () => {
  it("binds the author's CSS to the page wrapper, verbatim", () => {
    const out = scopePageCss("h2 { color: red; }", "how-it-works");
    expect(out).toBe(
      `@scope ([${PAGE_SCOPE_ATTR}="how-it-works"]) { h2 { color: red; } }`,
    );
  });

  // The whole reason for scoping: a bare selector must not reach site chrome.
  it("keeps a bare element selector inside the wrapper", () => {
    expect(scopePageCss("h2{}", "p")).toContain(`@scope ([${PAGE_SCOPE_ATTR}="p"])`);
  });

  it("drops CSS that fails the shared validator", () => {
    expect(scopePageCss("h2 { color: red; } </style>", "p")).toBe("");
  });

  it("drops CSS when the slug would not survive quoting", () => {
    expect(scopePageCss("h2{}", 'a"b')).toBe("");
  });

  it("returns empty for blank input", () => {
    expect(scopePageCss("", "p")).toBe("");
    expect(scopePageCss("   ", "p")).toBe("");
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `npx vitest run src/lib/cms/pageCss.test.ts`
Expected: FAIL — cannot resolve `./pageCss`.

- [ ] **Step 4: Implement**

Create `src/lib/cms/pageCss.ts`:

```ts
/*
 * Page-level CSS scoping — the page twin of customCss.ts's block scoping.
 *
 * Pure, no server imports: the public renderer and the editor's live preview
 * both run it, and scoping at render (not on save) is what makes the preview
 * honest. A bare `h2 { }` typed in the editor stays inside the page there
 * exactly as it will once published — and cannot repaint the CMS admin around
 * it, which save-time scoping would allow.
 */
import { cssProblem } from "./customCss";

/** Marks the element author CSS is bound to. */
export const PAGE_SCOPE_ATTR = "data-cms-page";

/**
 * Bind a page's CSS to that page's wrapper. `@scope` is native, so the author's
 * CSS is preserved verbatim — no selector rewriting, and a bare element
 * selector simply cannot match anything outside the wrapper.
 *
 * Returns empty for CSS that fails `cssProblem`, or for a slug that would not
 * survive being quoted into the selector: dropping the styles beats emitting a
 * rule that matches something else.
 */
export function scopePageCss(css: string, slug: string): string {
  const body = css.trim();
  if (!body || cssProblem(body) || !/^[a-z0-9-]+$/.test(slug)) return "";
  return `@scope ([${PAGE_SCOPE_ATTR}="${slug}"]) { ${body} }`;
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `npx vitest run src/lib/cms/pageCss.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/cms/pageCss.ts src/lib/cms/pageCss.test.ts
git commit -m "Code pages 2: scope page-level CSS to the page wrapper"
```

---

## Task 3: JSON-LD validation and the duplicate-`@type` warning

**Files:**
- Create: `src/lib/cms/jsonLd.ts`
- Create: `src/lib/cms/jsonLd.test.ts`
- Modify: `src/lib/cms/seo/checks.ts`
- Modify: `src/lib/cms/seo/checks.test.ts`

**Interfaces:**
- Consumes: `SeoInput`, `SeoCheck` from `src/lib/cms/seo/checks.ts`.
- Produces: `parseJsonLd(text: string): { ok: true; value: unknown } | { ok: false; error: string }`, `jsonLdTypes(value: unknown): string[]`; `SeoInput` gains `jsonLdTypes?: string[]`.

- [ ] **Step 1: Write the failing test for the helpers**

Create `src/lib/cms/jsonLd.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parseJsonLd, jsonLdTypes } from "./jsonLd";

describe("parseJsonLd", () => {
  it("accepts an object and returns it", () => {
    expect(parseJsonLd('{"@type":"FAQPage"}')).toEqual({
      ok: true,
      value: { "@type": "FAQPage" },
    });
  });

  it("treats blank as absent, not as an error", () => {
    expect(parseJsonLd("   ")).toEqual({ ok: true, value: null });
  });

  // The operator sees this string, so it has to say what is wrong.
  it("reports the parse error rather than swallowing it", () => {
    const out = parseJsonLd("{nope}");
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error.length).toBeGreaterThan(0);
  });

  it("rejects a bare string or number — JSON-LD is an object or array", () => {
    expect(parseJsonLd('"hello"').ok).toBe(false);
    expect(parseJsonLd("42").ok).toBe(false);
  });
});

describe("jsonLdTypes", () => {
  it("finds the @type of a single node", () => {
    expect(jsonLdTypes({ "@type": "FAQPage" })).toEqual(["FAQPage"]);
  });

  it("finds every @type in an array", () => {
    expect(jsonLdTypes([{ "@type": "FAQPage" }, { "@type": "Article" }]))
      .toEqual(["FAQPage", "Article"]);
  });

  it("looks inside @graph, which is how most people paste it", () => {
    expect(jsonLdTypes({ "@graph": [{ "@type": "WebPage" }] })).toEqual(["WebPage"]);
  });

  it("returns empty for null or a typeless object", () => {
    expect(jsonLdTypes(null)).toEqual([]);
    expect(jsonLdTypes({ name: "x" })).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/lib/cms/jsonLd.test.ts`
Expected: FAIL — cannot resolve `./jsonLd`.

- [ ] **Step 3: Implement the helpers**

Create `src/lib/cms/jsonLd.ts`:

```ts
/*
 * The operator's own JSON-LD — parsed on save so a typo is caught in the editor
 * rather than shipped as a broken script tag, and inspected so the SEO panel can
 * warn when it duplicates a graph the route already emits.
 *
 * Pure: the editor and the save action both run it.
 */

export type ParseResult =
  | { ok: true; value: unknown }
  | { ok: false; error: string };

/** Blank is absent, not invalid — an empty field must not block a save. */
export function parseJsonLd(text: string): ParseResult {
  if (!text.trim()) return { ok: true, value: null };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON." };
  }
  if (value === null || typeof value !== "object") {
    return { ok: false, error: "JSON-LD must be an object or an array of objects." };
  }
  return { ok: true, value };
}

/**
 * Every `@type` in the value, including inside `@graph` — the shape most people
 * paste. Used only to warn about duplication, so it is deliberately shallow:
 * one level of array or graph, not a full walk.
 */
export function jsonLdTypes(value: unknown): string[] {
  const nodes = toNodes(value);
  return nodes
    .map((n) => (typeof n["@type"] === "string" ? (n["@type"] as string) : null))
    .filter((t): t is string => t !== null);
}

function toNodes(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  if (Array.isArray(value["@graph"])) return value["@graph"].filter(isRecord);
  return [value];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/lib/cms/jsonLd.test.ts`
Expected: PASS (8 tests)

- [ ] **Step 5: Write the failing test for the warning**

Append to `src/lib/cms/seo/checks.test.ts`:

```ts
describe("runSeoChecks — operator JSON-LD", () => {
  const base = {
    title: "A title long enough to clear the length advice here",
    metaDescription:
      "A meta description comfortably inside the 70-160 window that the panel asks for, so it does not warn.",
    ogImageUrl: "https://example.com/a.png",
    blocks: [],
  };

  // The route always emits WebPage and BreadcrumbList; a second one is almost
  // always a paste mistake. A warning, not a block — there are legitimate uses.
  it("warns when operator JSON-LD repeats a type the route already emits", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["WebPage"] });
    const dup = checks.find((c) => c.id === "jsonld-duplicate");
    expect(dup).toBeDefined();
    expect(dup!.severity).toBe("warning");
    expect(dup!.message).toContain("WebPage");
  });

  it("says nothing for a type the route does not emit", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["HowTo"] });
    expect(checks.find((c) => c.id === "jsonld-duplicate")).toBeUndefined();
  });

  it("says nothing when there is no operator JSON-LD", () => {
    expect(runSeoChecks(base).find((c) => c.id === "jsonld-duplicate")).toBeUndefined();
  });

  // The single-h1 rule must stay the only thing that can block a publish.
  it("never raises an error severity", () => {
    const checks = runSeoChecks({ ...base, jsonLdTypes: ["WebPage", "BreadcrumbList"] });
    expect(checks.filter((c) => c.severity === "error")).toHaveLength(0);
  });
});
```

- [ ] **Step 6: Run to verify it fails**

Run: `npx vitest run src/lib/cms/seo/checks.test.ts`
Expected: FAIL — no check with id `jsonld-duplicate`.

- [ ] **Step 7: Implement the warning**

In `src/lib/cms/seo/checks.ts`, add `jsonLdTypes?: string[]` to `SeoInput`, and add this inside `runSeoChecks` before the return:

```ts
  // The route emits these itself for every CMS page (see src/app/[slug]/page.tsx).
  // Two graphs of one type is legal but nearly always a paste mistake, so it is
  // worth saying — and only worth saying, which is why it is not an error.
  const ROUTE_EMITS = ["WebPage", "BreadcrumbList", "Article", "FAQPage"];
  const duplicated = (input.jsonLdTypes ?? []).filter((t) => ROUTE_EMITS.includes(t));
  if (duplicated.length > 0) {
    checks.push({
      id: "jsonld-duplicate",
      severity: "warning",
      message: `Your JSON-LD repeats ${[...new Set(duplicated)].join(", ")}, which this page already publishes on its own.`,
    });
  }
```

- [ ] **Step 8: Run to verify it passes**

Run: `npx vitest run src/lib/cms/seo/checks.test.ts src/lib/cms/jsonLd.test.ts`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/lib/cms/jsonLd.ts src/lib/cms/jsonLd.test.ts src/lib/cms/seo/checks.ts src/lib/cms/seo/checks.test.ts
git commit -m "Code pages 3: validate operator JSON-LD and warn on duplicate @type"
```

---

## Task 4: Render the code page

**Files:**
- Create: `src/components/cms/PageCode.tsx`
- Create: `src/components/cms/PageCode.test.tsx`
- Modify: `src/app/[slug]/page.tsx`

**Interfaces:**
- Consumes: `scopePageCss`, `PAGE_SCOPE_ATTR` (Task 2); `CmsPage.headline/pageCss/pageJs/jsonLd` (Task 1).
- Produces: `<PageCode slug={string} css={string | null} js={string | null} jsonLd={unknown} />`.

- [ ] **Step 1: Write the failing test**

Create `src/components/cms/PageCode.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { PageCode } from "./PageCode";
import { PAGE_SCOPE_ATTR } from "@/lib/cms/pageCss";

describe("PageCode", () => {
  it("emits page CSS scoped to the page", () => {
    const { container } = render(
      <PageCode slug="guide" css="h2 { color: red; }" js={null} jsonLd={null} />,
    );
    const style = container.querySelector("style")!;
    expect(style.innerHTML).toContain(`@scope ([${PAGE_SCOPE_ATTR}="guide"])`);
  });

  it("emits operator JSON-LD as application/ld+json", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js={null} jsonLd={{ "@type": "HowTo" }} />,
    );
    const script = container.querySelector('script[type="application/ld+json"]')!;
    expect(JSON.parse(script.innerHTML)).toEqual({ "@type": "HowTo" });
  });

  it("emits page JavaScript", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js="window.x = 1" jsonLd={null} />,
    );
    const scripts = Array.from(container.querySelectorAll("script")).filter(
      (s) => s.getAttribute("type") !== "application/ld+json",
    );
    expect(scripts[0].innerHTML).toBe("window.x = 1");
  });

  it("emits nothing at all when every field is empty", () => {
    const { container } = render(
      <PageCode slug="guide" css={null} js={null} jsonLd={null} />,
    );
    expect(container.innerHTML).toBe("");
  });

  // Serialising with JSON.stringify alone would let a "</script>" inside a
  // string close the tag early.
  it("escapes a closing script tag hidden in the JSON-LD", () => {
    const { container } = render(
      <PageCode slug="g" css={null} js={null} jsonLd={{ name: "</script>" }} />,
    );
    expect(container.innerHTML).not.toContain("</script><");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/components/cms/PageCode.test.tsx`
Expected: FAIL — cannot resolve `./PageCode`.

- [ ] **Step 3: Implement**

Create `src/components/cms/PageCode.tsx`:

```tsx
import { scopePageCss } from "@/lib/cms/pageCss";

/**
 * A code page's CSS, JSON-LD and JavaScript.
 *
 * The operator's JSON-LD is emitted as its OWN script rather than merged into
 * the route's `@graph`: a malformed graph from the editor would otherwise
 * invalidate the WebPage and BreadcrumbList data the route emits for every page,
 * turning one bad paste into a sitewide structured-data regression.
 *
 * The JavaScript is not sanitised — see §8 of the code-pages spec for what
 * carries that risk instead.
 */
export function PageCode({
  slug,
  css,
  js,
  jsonLd,
}: {
  slug: string;
  css: string | null;
  js: string | null;
  jsonLd: unknown;
}) {
  const scoped = css ? scopePageCss(css, slug) : "";
  const script = js?.trim() ?? "";
  const ld = jsonLd == null ? "" : escapeJson(JSON.stringify(jsonLd));

  return (
    <>
      {scoped ? <style dangerouslySetInnerHTML={{ __html: scoped }} /> : null}
      {ld ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      ) : null}
      {script ? <script dangerouslySetInnerHTML={{ __html: script }} /> : null}
    </>
  );
}

/** `<` is escaped so a string containing `</script>` cannot close the tag. */
function escapeJson(json: string): string {
  return json.replace(/</g, "\\u003c");
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/components/cms/PageCode.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Mount it on the public route**

In `src/app/[slug]/page.tsx`:

1. Import `PageCode` and `PAGE_SCOPE_ATTR`.
2. Replace the `<h1>` source — `CmsPageHeader title={page.title}` becomes
   `CmsPageHeader title={page.headline || page.title}`. The `||` is the fallback
   the spec requires: blank headline means today's behaviour exactly.
3. Wrap the returned fragment's body in the scope attribute and mount `PageCode`:

```tsx
    <div {...{ [PAGE_SCOPE_ATTR]: page.slug }}>
      <PageCode slug={page.slug} css={page.pageCss} js={page.pageJs} jsonLd={page.jsonLd} />
      {/* existing CmsPageHeader + BlockRenderer / CmsProse go inside here */}
    </div>
```

Leave `webPage.name`, `article.headline` and the breadcrumb trail on `page.title` — those are the search-facing title, which is what `title` now exclusively means.

- [ ] **Step 6: Verify**

Run: `npx vitest run src/ && npx tsc --noEmit && npm run lint`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/components/cms/PageCode.tsx src/components/cms/PageCode.test.tsx "src/app/[slug]/page.tsx"
git commit -m "Code pages 4: render page CSS, JS and operator JSON-LD"
```

---

## Task 5: The code-page editor

**Files:**
- Create: `src/app/cms/(authenticated)/CodePanes.tsx`
- Create: `src/app/cms/(authenticated)/CodePanes.test.tsx`
- Modify: `src/app/cms/(authenticated)/PageForm.tsx`
- Modify: `src/app/cms/(authenticated)/actions.ts`

**Interfaces:**
- Consumes: `parseJsonLd`, `jsonLdTypes` (Task 3); `UpsertPageInput` (Task 1).
- Produces: `<CodePanes html css js jsonLd onChange />` where `onChange(field: "html" | "css" | "js" | "jsonLd", value: string): void`.

- [ ] **Step 1: Write the failing test**

Create `src/app/cms/(authenticated)/CodePanes.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodePanes } from "./CodePanes";

function field(label: string) {
  return screen.getByRole("textbox", { name: new RegExp(label, "i") });
}

describe("CodePanes", () => {
  it("shows a pane for each of the four fields", () => {
    render(<CodePanes html="" css="" js="" jsonLd="" onChange={vi.fn()} />);
    for (const label of ["HTML", "CSS", "JavaScript", "JSON-LD"]) {
      expect(field(label)).toBeTruthy();
    }
  });

  it("reports edits by field name", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<CodePanes html="" css="" js="" jsonLd="" onChange={onChange} />);
    await user.type(field("CSS"), "h");
    expect(onChange).toHaveBeenCalledWith("css", "h");
  });

  // The operator sees this before saving, not after a rejected round-trip.
  it("shows the JSON error inline while typing", () => {
    render(<CodePanes html="" css="" js="" jsonLd="{nope}" onChange={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toBeTruthy();
  });

  it("shows no error for valid or empty JSON-LD", () => {
    const { rerender } = render(
      <CodePanes html="" css="" js="" jsonLd="" onChange={vi.fn()} />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<CodePanes html="" css="" js="" jsonLd='{"@type":"HowTo"}' onChange={vi.fn()} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run "src/app/cms/(authenticated)/CodePanes.test.tsx"`
Expected: FAIL — cannot resolve `./CodePanes`.

- [ ] **Step 3: Implement the panes**

Create `src/app/cms/(authenticated)/CodePanes.tsx`:

```tsx
"use client";

import { parseJsonLd } from "@/lib/cms/jsonLd";
import { inputCls } from "./controls";

export type CodeField = "html" | "css" | "js" | "jsonLd";

const PANES: { field: CodeField; label: string; hint: string }[] = [
  { field: "html", label: "HTML", hint: "Starts at <h2> — the <h1> comes from Headline." },
  { field: "css", label: "CSS", hint: "Scoped to this page. A bare h2 {} can't reach the site header." },
  { field: "js", label: "JavaScript", hint: "Runs on the published page and in the preview." },
  { field: "jsonLd", label: "JSON-LD", hint: "FAQ schema and the like. Must be valid JSON." },
];

/**
 * Four plain textareas. Deliberately not a syntax-highlighting editor: that
 * would be the largest dependency in the project, for a surface with one user.
 */
export function CodePanes({
  html,
  css,
  js,
  jsonLd,
  onChange,
}: {
  html: string;
  css: string;
  js: string;
  jsonLd: string;
  onChange: (field: CodeField, value: string) => void;
}) {
  const values: Record<CodeField, string> = { html, css, js, jsonLd };
  const jsonProblem = parseJsonLd(jsonLd);

  return (
    <div className="flex flex-col gap-4">
      {PANES.map(({ field, label, hint }) => (
        <div key={field} className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted" htmlFor={`pane-${field}`}>
            {label}
          </label>
          <textarea
            id={`pane-${field}`}
            aria-label={label}
            className={`${inputCls} min-h-48 font-mono text-xs`}
            spellCheck={false}
            value={values[field]}
            onChange={(e) => onChange(field, e.target.value)}
          />
          <p className="text-xs text-secondary">{hint}</p>
          {field === "jsonLd" && !jsonProblem.ok && (
            <p role="alert" className="text-xs text-red-700">
              {jsonProblem.error}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run "src/app/cms/(authenticated)/CodePanes.test.tsx"`
Expected: PASS (4 tests)

- [ ] **Step 5: Add the state, the headline field and the hidden inputs**

In `PageForm.tsx`, add alongside the existing `useState` calls:

```tsx
  const [headline, setHeadline] = useState(page?.headline ?? "");
  const [pageCss, setPageCss] = useState(page?.pageCss ?? "");
  const [pageJs, setPageJs] = useState(page?.pageJs ?? "");
  const [jsonLdText, setJsonLdText] = useState(
    page?.jsonLd == null ? "" : JSON.stringify(page.jsonLd, null, 2),
  );

  // A page is a code page when its body is empty (new) or exactly one HTML
  // block. Anything else is a block page and opens in the block editor.
  const codeMode =
    blocks.length === 0 || (blocks.length === 1 && blocks[0].type === "customHtml");
  const codeHtml = blocks[0]?.type === "customHtml" ? blocks[0].html : "";
```

Add the headline input directly under the existing Title field:

```tsx
  <div>
    <label className="block text-xs font-medium text-muted" htmlFor="headline">
      Headline — the H1 on the page
    </label>
    <input
      id="headline"
      className={`${inputCls} mt-1`}
      value={headline}
      onChange={(e) => setHeadline(e.target.value)}
    />
    <p className="mt-1 text-xs text-secondary">
      Leave blank to reuse the title above. The title is what search results show.
    </p>
  </div>
```

Add the hidden inputs beside the existing `bodyJson` one:

```tsx
  <input type="hidden" name="headline" value={headline} />
  <input type="hidden" name="pageCss" value={pageCss} />
  <input type="hidden" name="pageJs" value={pageJs} />
  <input type="hidden" name="jsonLd" value={jsonLdText} />
```

Render the panes in code mode, writing HTML edits back into the single block:

```tsx
  {codeMode && (
    <CodePanes
      html={codeHtml}
      css={pageCss}
      js={pageJs}
      jsonLd={jsonLdText}
      onChange={(field, value) => {
        if (field === "css") setPageCss(value);
        else if (field === "js") setPageJs(value);
        else if (field === "jsonLd") setJsonLdText(value);
        else
          setBlocks((prev) =>
            prev.length === 1 && prev[0].type === "customHtml"
              ? [{ ...prev[0], html: value }]
              : [{ id: newBlockId(), type: "customHtml", html: value, css: "" }],
          );
      }}
    />
  )}
```

Note the functional `setBlocks(prev => …)` — the closure form loses a block when two edits land in one React batch, which is a bug this codebase has already had once.

Finally, feed the SEO panel the operator's types:

```tsx
  const parsedLd = parseJsonLd(jsonLdText);
  // …then pass jsonLdTypes={parsedLd.ok ? jsonLdTypes(parsedLd.value) : []} to SeoPanel
```

**Carry the status on the submitter, not in state** — the buttons already use `name="status" value="published|draft"`, and any new submit control must do the same.

- [ ] **Step 6: Wire the save action**

In `actions.ts`, inside `savePageAction`, read and validate before saving:

```ts
  const headline = String(formData.get("headline") ?? "");
  const pageCss = String(formData.get("pageCss") ?? "");
  const pageJs = String(formData.get("pageJs") ?? "");
  const parsed = parseJsonLd(String(formData.get("jsonLd") ?? ""));
  if (!parsed.ok) return { error: `JSON-LD: ${parsed.error}` };
  if (pageCss.length > 40000) return { error: "Page CSS must be 40000 characters or fewer." };
  if (pageJs.length > 40000) return { error: "Page JavaScript must be 40000 characters or fewer." };
```

then add `headline, pageCss, pageJs, jsonLd: parsed.value` to the `upsertPage` call, and `jsonLdTypes: jsonLdTypes(parsed.value)` to the `runSeoChecks` input in the publish gate.

- [ ] **Step 7: Write the failing test for the sandboxed preview**

Spec §8 requires the preview to execute `page_js` — a widget you cannot run is a widget you cannot build — and to be sandboxed, because a `while(true)` in a half-written widget would otherwise lock up the CMS tab and lose unsaved work.

Append to `src/app/cms/(authenticated)/CodePanes.test.tsx`:

```tsx
import { CodePreview } from "./CodePanes";

describe("CodePreview", () => {
  it("runs in a sandboxed iframe that allows scripts and nothing else", () => {
    const { container } = render(
      <CodePreview slug="g" html="<h2>Hi</h2>" css="" js="" />,
    );
    const frame = container.querySelector("iframe")!;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
  });

  // allow-same-origin alongside allow-scripts would let the previewed page
  // reach back into the CMS document and defeat the sandbox entirely.
  it("never grants same-origin access", () => {
    const { container } = render(<CodePreview slug="g" html="" css="" js="" />);
    expect(container.querySelector("iframe")!.getAttribute("sandbox")).not.toContain(
      "allow-same-origin",
    );
  });

  it("includes the author's html, css and js in the document it renders", () => {
    const { container } = render(
      <CodePreview slug="g" html="<h2>Hi</h2>" css="h2{color:red}" js="window.x=1" />,
    );
    const doc = container.querySelector("iframe")!.getAttribute("srcdoc")!;
    expect(doc).toContain("<h2>Hi</h2>");
    expect(doc).toContain("h2{color:red}");
    expect(doc).toContain("window.x=1");
  });
});
```

- [ ] **Step 8: Run to verify it fails**

Run: `npx vitest run "src/app/cms/(authenticated)/CodePanes.test.tsx"`
Expected: FAIL — `CodePreview` is not exported.

- [ ] **Step 9: Implement the preview**

Append to `src/app/cms/(authenticated)/CodePanes.tsx`:

```tsx
/**
 * The code page as it will render, in a sandboxed iframe.
 *
 * `sandbox="allow-scripts"` WITHOUT `allow-same-origin` is the whole point: the
 * author's JavaScript runs, so a widget can actually be tested before
 * publishing, but it cannot reach the CMS document around it. Granting both
 * together is equivalent to no sandbox at all.
 *
 * An iframe rather than a div because a width-capped div still matches `sm:`
 * on a desktop screen — it would show the desktop layout and call it mobile.
 */
export function CodePreview({
  slug,
  html,
  css,
  js,
}: {
  slug: string;
  html: string;
  css: string;
  js: string;
}) {
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<style>${css}</style></head>
<body><div data-cms-page="${slug}">${html}</div>
<script>${js}<\/script></body></html>`;

  return (
    <iframe
      title="Page preview"
      sandbox="allow-scripts"
      srcDoc={doc}
      className="h-[720px] w-full rounded-card border border-border bg-white"
    />
  );
}
```

- [ ] **Step 10: Run to verify it passes**

Run: `npx vitest run "src/app/cms/(authenticated)/CodePanes.test.tsx"`
Expected: PASS (7 tests)

- [ ] **Step 11: Mount the preview**

In `PageForm.tsx`, render `<CodePreview slug={slug} html={codeHtml} css={pageCss} js={pageJs} />` behind the existing Edit/Preview toggle when `codeMode` is true.

- [ ] **Step 12: Verify**

Run: `npx vitest run src/ && npx tsc --noEmit && npm run lint`
Expected: all pass, including the existing `PageForm.test.tsx` two-click status tests.

- [ ] **Step 13: Commit**

```bash
git add "src/app/cms/(authenticated)/CodePanes.tsx" "src/app/cms/(authenticated)/CodePanes.test.tsx" "src/app/cms/(authenticated)/PageForm.tsx" "src/app/cms/(authenticated)/actions.ts"
git commit -m "Code pages 5: HTML/CSS/JS/JSON-LD panes and the headline field"
```

---

## Task 6: The media panel

**Files:**
- Create: `src/app/cms/(authenticated)/MediaPanel.tsx`
- Create: `src/app/cms/(authenticated)/MediaPanel.test.tsx`
- Modify: `src/app/cms/(authenticated)/PageForm.tsx`

**Interfaces:**
- Consumes: `uploadCmsMedia`, `UPLOAD_FAILED` from `./upload`.
- Produces: `<MediaPanel />` — self-contained, no props.

- [ ] **Step 1: Write the failing test**

Create `src/app/cms/(authenticated)/MediaPanel.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const uploadCmsMedia = vi.fn();
vi.mock("./upload", () => ({
  uploadCmsMedia: (...a: unknown[]) => uploadCmsMedia(...a),
  UPLOAD_FAILED: "Upload failed — are you signed in as the operator?",
}));

import { MediaPanel } from "./MediaPanel";

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

describe("MediaPanel", () => {
  it("uploads a chosen file and lists its URL", async () => {
    uploadCmsMedia.mockResolvedValue("https://cdn.example.com/a.png");
    const user = userEvent.setup();
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    expect(await screen.findByText("https://cdn.example.com/a.png")).toBeTruthy();
  });

  // The whole point of the panel: getting the URL into hand-written HTML.
  it("copies a URL to the clipboard", async () => {
    uploadCmsMedia.mockResolvedValue("https://cdn.example.com/a.png");
    const user = userEvent.setup();
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    await user.click(await screen.findByRole("button", { name: /copy/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("https://cdn.example.com/a.png");
  });

  it("surfaces a failed upload instead of failing silently", async () => {
    uploadCmsMedia.mockRejectedValue(new Error("nope"));
    const user = userEvent.setup();
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run "src/app/cms/(authenticated)/MediaPanel.test.tsx"`
Expected: FAIL — cannot resolve `./MediaPanel`.

- [ ] **Step 3: Implement**

Create `src/app/cms/(authenticated)/MediaPanel.tsx`:

```tsx
"use client";

import { useState } from "react";
import { uploadCmsMedia, UPLOAD_FAILED } from "./upload";
import { Button } from "@/components/ui/Button";

/**
 * Upload an image and get its URL back to paste into hand-written HTML. The
 * block editor uploads inline; a code page has no field to drop an image into,
 * so the URL itself is the deliverable.
 *
 * Session-scoped: this lists what you uploaded here, not the whole bucket.
 * Listing the bucket needs its own operator-gated RPC — worth adding when the
 * library grows past what one sitting produces.
 */
export function MediaPanel() {
  const [urls, setUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setUrls((prev) => [await uploadCmsMedia(file), ...prev]);
    } catch {
      setError(UPLOAD_FAILED);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Images</h2>
      <label className="text-xs font-medium text-muted" htmlFor="media-upload">
        Upload an image
      </label>
      <input
        id="media-upload"
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={onPick}
        className="text-xs"
      />
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {urls.map((url) => (
          <li key={url} className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate text-xs text-muted">{url}</code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigator.clipboard.writeText(url)}
            >
              Copy
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run "src/app/cms/(authenticated)/MediaPanel.test.tsx"`
Expected: PASS (3 tests)

- [ ] **Step 5: Mount it in the editor**

In `PageForm.tsx`, render `<MediaPanel />` beside `CodePanes` when the page is in code mode.

- [ ] **Step 6: Verify the whole suite**

Run: `npx vitest run src/ && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add "src/app/cms/(authenticated)/MediaPanel.tsx" "src/app/cms/(authenticated)/MediaPanel.test.tsx" "src/app/cms/(authenticated)/PageForm.tsx"
git commit -m "Code pages 6: media panel with copy-URL"
```

---

## Task 7: Browser verification against kickr-test

**Files:** none — this task changes no code.

- [ ] **Step 1: Point dev at kickr-test**

Create `.env.development.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` copied from `.env.test`'s `SUPABASE_TEST_*` values, plus `CMS_GATE_PASSPHRASE` and `CMS_GATE_SECRET` set to any throwaway values.

**This file takes precedence over `.env.local`, which points at PRODUCTION. Delete it when this task ends.**

- [ ] **Step 2: Sign in**

Start the dev server. Sign in at `/cms/login` as `cms-operator@kickrtest.local` (seeded by `scripts/seed-cms-operator.mjs`; re-run it if the password is unknown).

- [ ] **Step 3: Author a code page**

Create a page. Set Title to something different from Headline. Put an `<h2>` and a paragraph in HTML, `h2 { color: rebeccapurple; }` in CSS, `document.title = "js ran"` in JavaScript, and `{"@type":"HowTo","name":"x"}` in JSON-LD. Upload an image and paste its URL into an `<img>`. Publish.

- [ ] **Step 4: Confirm on the public page**

Visit the published URL and confirm: the `<h1>` shows the Headline, not the Title; the browser tab shows the Title; the `<h2>` is purple; `document.title` changed; and the page has two `application/ld+json` scripts — the route's graph and yours.

- [ ] **Step 5: Confirm the CSS cannot escape**

On the same page, confirm the site header's own headings are unaffected by the `h2` rule.

- [ ] **Step 6: Confirm the SEO section still works**

Visit `/seo`. Confirm the page-meta, FAQ and resources editors still load and save. Confirm `/` and `/facilities` still render their operator-set titles.

- [ ] **Step 7: Tear down**

Delete the test page, delete `.env.development.local`, stop the dev server.

---

## Notes for the implementer

**Do not apply the migration to production.** Phase 1 is additive and safe to promote, but promotion is an owner-performed step in `docs/DEPLOY.md` §7, not part of this plan.

**The `customHtml` sanitiser is not to be relaxed.** If HTML you paste loses a tag, that is the allowlist in `src/lib/cms/customHtml.ts` working. Inline `<svg>` is not allowed — use `<img>`. `<h1>` and `<script>` are stripped because the page has fields for them.

**Checks see authored markup, the database only ever sees sanitised.** `parseBlocksAsAuthored` exists so the publish gate judges what the operator typed; do not "simplify" the save action to run checks on the sanitised blocks, which is the bug fixed on 2026-07-26.
