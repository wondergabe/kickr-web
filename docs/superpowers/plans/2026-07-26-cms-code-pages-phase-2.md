# CMS category URLs (code pages, phase 2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an operator file a CMS page under a category so it publishes at `/{category}/{slug}` (e.g. `/blog/how-to-run-pickup`) instead of only at the top level, without moving any page that is already published.

**Architecture:** A nullable `category` column on `cms_pages`; the public route becomes a root catch-all `src/app/[...slug]/page.tsx` that accepts one or two segments; and a single pure helper module (`src/lib/cms/path.ts`) owns both directions of the mapping — segments → `{category, slug}` and `{category, slug}` → path — so the route, sitemap, editor, and revalidation cannot disagree about where a page lives.

`slug` remains the primary key and stays globally unique. The category is a *prefix*, not part of the identity: `get_cms_page(p_slug)` is unchanged, and the route resolves by slug then verifies the URL's category matches the stored one. That keeps every read path intact and guarantees one page has exactly one URL.

**Tech Stack:** Next.js 16.2.11 App Router, React 19 server components, Supabase Postgres (SECURITY DEFINER RPCs), Vitest (`unit` = jsdom, `server` = node), Tailwind v4.

## Global Constraints

These bind every task. Copied from `docs/superpowers/specs/2026-07-26-cms-code-pages-design.md` §6 and §7.

- **Nothing already published may move.** A page with `category = null` keeps its current top-level URL, byte for byte. This is the single most important property in the plan — every task that touches a URL must preserve it.
- **The `/seo` section must keep working untouched.** `seo_page_meta`, `seo_faqs`, `seo_resource_pillars`, `seo_resource_spokes` and the `/resources/[pillar]/[spoke]` tree are a separate system. Do not merge them, do not read from them, do not change their schema.
- **`resources` must never be usable as a category.** A CMS page at `/resources/anything` would shadow a real resource spoke — the one collision that silently breaks a live SEO surface instead of producing an obvious 404. `cms` and `seo` are reserved for the same reason.
- **A CMS page's metadata comes from its own columns, full stop.** CMS pages never call `fetchPageMetaOverride`. Two editable sources for one page's title is a bug waiting to happen.
- **Slug pattern is `^[a-z0-9]+(-[a-z0-9]+)*$`** — the same pattern validates `category` and `slug` *separately*. The stored `slug` never contains a slash.
- **Migrations are applied by the controller, never by a subagent.** Write the `.sql` file and the test; report DONE; the controller applies it to kickr-test. Applying a migration yourself is a process violation regardless of how safe the SQL is.
- **Test commands:** `npx vitest run --project unit` and `npx vitest run --project server`. Typecheck with `npx tsc --noEmit`. Lint with `npm run lint`.

## Deviations from the spec, and why

All three were found by reading the code the spec describes. They are recorded here so a reviewer does not read them as drift.

**§7.1's CMS-collision guard is replaced by a whitelist guard.** The spec says the `/seo` page-meta form "must refuse a path owned by the CMS", imagining a free-text path field. There is no such field: `src/app/seo/page.tsx` renders `EDITABLE_PAGES`, a hardcoded list of eight coded routes, into a hidden input. The literal guard — query every CMS page and compare composite paths — would be dead code behind a fixed list, and it would add a DB round trip to every meta save. Task 7 instead makes `savePageMetaAction` reject any `path` not in `EDITABLE_PAGES`. That is strictly stronger: a CMS composite path is never one of the eight, so the CMS collision is covered *a fortiori*, and so is every other forged path.

**The route gains cheap pre-DB guards.** The spec does not mention it, but converting `/[slug]` to a root catch-all changes the cost of a 404. Today an unmatched path like `/wp-admin/setup-config.php` is rejected by the Next router at zero cost. After the change it reaches our route handler, and a naive implementation would issue a Supabase RPC for every one — turning routine bot scanning into database load. `parsePagePath` therefore rejects on segment count, pattern, and reserved names *before* any client is touched. Almost all junk traffic fails the kebab pattern (a dot, an uppercase letter, or a `%` is enough).

**§6.5's BreadcrumbList "gains the matching middle entry" — it doesn't.** The spec pictures the category crumb getting a JSON-LD `ListItem` alongside its on-page one. It doesn't get one: a category has no index route, so that crumb has no `href`, and Google requires `item` on every `ListItem` except the last — a hrefless middle entry can invalidate the whole `BreadcrumbList`. `src/app/[...slug]/page.tsx` builds a separate `jsonLdCrumbs` array that drops the hrefless category crumb and gives the trailing entry its own URL, so every remaining entry stays `item`-complete. The visible three-crumb `<Breadcrumbs>` trail is untouched — this only affects the structured-data graph.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/lib/cms/path.ts` *(create)* | Both directions of the path mapping, pure and client-safe. |
| `src/lib/cms/path.test.ts` *(create)* | Unit tests for the above. |
| `src/lib/cms/slug.ts` *(modify)* | `RESERVED_SLUGS` gains `cms` and `seo`; new `categoryProblem`. |
| `supabase/pending/20260726160000_cms_page_category.sql` *(create)* | `category` column + four widened RPCs. |
| `tests/db/cmsCategory.integration.test.ts` *(create)* | Proves the migration end to end against kickr-test. |
| `src/lib/db/cms.ts` *(modify)* | `category` on the three types and the upsert. |
| `src/app/[slug]/page.tsx` → `src/app/[...slug]/page.tsx` *(move + modify)* | One or two segments; 404 on anything else. |
| `src/app/sitemap.ts` *(modify)* | Emit the composite path. |
| `src/app/cms/(authenticated)/actions.ts` *(modify)* | Accept + validate `category`; revalidate the composite path. |
| `src/app/cms/(authenticated)/PageForm.tsx` *(modify)* | Category field and live URL preview. |
| `src/app/seo/editablePages.ts` *(create)* | `EDITABLE_PAGES`, moved out of `page.tsx` so the action can import it. |
| `src/app/seo/actions.ts` *(modify)* | Reject any path outside the whitelist. |

---

### Task 1: The path helper and reserved category names

**Files:**
- Create: `src/lib/cms/path.ts`
- Create: `src/lib/cms/path.test.ts`
- Modify: `src/lib/cms/slug.ts`

**Interfaces:**
- Consumes: `isValidSlug`, `isReservedSlug` from `@/lib/cms/slug`.
- Produces:
  - `type PagePath = { category: string | null; slug: string }`
  - `parsePagePath(segments: string[]): PagePath | null`
  - `cmsPagePath(category: string | null, slug: string): string`
  - `categoryLabel(category: string): string`
  - `categoryProblem(category: string): string | null` (from `@/lib/cms/slug`)

Every later task imports from these. Do not duplicate the logic anywhere.

- [ ] **Step 1: Write the failing tests**

Create `src/lib/cms/path.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parsePagePath, cmsPagePath, categoryLabel } from "./path";
import { categoryProblem } from "./slug";

describe("parsePagePath", () => {
  it("reads a single segment as an uncategorised page", () => {
    expect(parsePagePath(["how-it-works"])).toEqual({
      category: null,
      slug: "how-it-works",
    });
  });

  it("reads two segments as category + slug", () => {
    expect(parsePagePath(["blog", "how-to-run-pickup"])).toEqual({
      category: "blog",
      slug: "how-to-run-pickup",
    });
  });

  it("rejects three or more segments", () => {
    expect(parsePagePath(["blog", "2026", "how-to"])).toBeNull();
  });

  it("rejects an empty path", () => {
    expect(parsePagePath([])).toBeNull();
  });

  // The whole point of the pre-DB guard: junk never reaches Supabase.
  it.each([
    ["wp-admin", "setup-config.php"],
    ["Blog", "how-to"],
    ["blog", "How-To"],
    ["blog", "a_b"],
    ["blog", ""],
    ["", "how-to"],
  ])("rejects a segment that isn't kebab-case: /%s/%s", (a, b) => {
    expect(parsePagePath([a, b])).toBeNull();
  });

  it("rejects a reserved top-level slug", () => {
    expect(parsePagePath(["facilities"])).toBeNull();
  });

  // The collision that silently breaks a live SEO surface.
  it("rejects `resources` as a category", () => {
    expect(parsePagePath(["resources", "anything"])).toBeNull();
  });

  it.each(["cms", "seo", "admin", "api"])(
    "rejects `%s` as a category",
    (category) => {
      expect(parsePagePath([category, "anything"])).toBeNull();
    },
  );

  // A reserved name is only dangerous in the FIRST segment — /blog/games
  // shadows nothing, because /games is matched by its own route first.
  it("allows a reserved name as the slug under a category", () => {
    expect(parsePagePath(["blog", "games"])).toEqual({
      category: "blog",
      slug: "games",
    });
  });
});

describe("cmsPagePath", () => {
  it("keeps an uncategorised page at the top level", () => {
    expect(cmsPagePath(null, "how-it-works")).toBe("/how-it-works");
  });

  it("prefixes a categorised page", () => {
    expect(cmsPagePath("blog", "how-to")).toBe("/blog/how-to");
  });

  // Empty string is what an untouched form field sends; it must mean "none",
  // not a leading double slash.
  it("treats an empty category as no category", () => {
    expect(cmsPagePath("", "how-to")).toBe("/how-to");
  });
});

describe("categoryLabel", () => {
  it("title-cases a single word", () => {
    expect(categoryLabel("blog")).toBe("Blog");
  });

  it("title-cases each word of a kebab name", () => {
    expect(categoryLabel("how-to")).toBe("How To");
  });
});

describe("categoryProblem", () => {
  it("accepts an empty category — a page need not have one", () => {
    expect(categoryProblem("")).toBeNull();
  });

  it("accepts a plain kebab category", () => {
    expect(categoryProblem("blog")).toBeNull();
  });

  it("rejects a bad pattern", () => {
    expect(categoryProblem("Blog Posts")).toMatch(/lowercase/i);
  });

  it("rejects a reserved category by name", () => {
    expect(categoryProblem("resources")).toMatch(/reserved/i);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run --project unit src/lib/cms/path.test.ts`
Expected: FAIL — `Failed to resolve import "./path"`.

- [ ] **Step 3: Add `cms` and `seo` to `RESERVED_SLUGS`, and add `categoryProblem`**

In `src/lib/cms/slug.ts`, add two entries to the route-folder block of `RESERVED_SLUGS`, keeping it alphabetical:

```ts
  "auth",
  "cms",
  "facilities",
```

and, after `"resources",`:

```ts
  "resources",
  "seo",
  "signup",
```

> These are real route folders (`src/app/cms`, `src/app/seo`) that were missing from the set. They 404 on the apex host today, so this closes a pre-existing gap as well as protecting categories.

Then append to the same file:

```ts
/**
 * Human-readable reason a category is unusable, or null if it's fine.
 *
 * An empty category is valid — it means the page stays at the top level. A
 * category is validated by the same rules as a slug, and against the same
 * reserved set, because it occupies the same first path segment: a category
 * named `resources` would put CMS pages on top of the `/resources/[pillar]/[spoke]`
 * tree, which is the one collision that breaks a live surface silently.
 */
export function categoryProblem(category: string): string | null {
  if (!category) return null;
  if (!isValidSlug(category)) {
    return "Use lowercase letters, numbers, and hyphens only (e.g. blog).";
  }
  if (isReservedSlug(category)) {
    return `"/${category}" is a reserved path on the site — pick a different category.`;
  }
  return null;
}
```

- [ ] **Step 4: Write `src/lib/cms/path.ts`**

```ts
/**
 * Where a CMS page lives — the one place that maps between a URL's segments and
 * a page's `{category, slug}`. Pure and client-safe: the editor imports it for
 * the live URL preview, the public route imports it to resolve a request, and
 * the sitemap imports it to advertise the same path both of them use.
 *
 * `slug` is globally unique (it is the table's primary key). The category is a
 * prefix, not part of the identity, so a page has exactly one URL and the
 * lookup RPC still takes a bare slug.
 */

import { isValidSlug, isReservedSlug } from "./slug";

export type PagePath = { category: string | null; slug: string };

/**
 * Resolve a catch-all route's segments, or null if no CMS page could ever live
 * there.
 *
 * This runs BEFORE any database call, and that is the point. The route is a
 * root catch-all, so every unmatched URL on the site now arrives here — bot
 * scans for `/wp-admin/setup-config.php` included. Rejecting on segment count,
 * pattern and reserved names costs nothing and keeps that traffic off Supabase.
 */
export function parsePagePath(segments: string[]): PagePath | null {
  if (segments.length === 1) {
    const [slug] = segments;
    // A single segment sits beside the site's real top-level routes, so a
    // reserved name here would be permanently shadowed by them.
    if (!isValidSlug(slug) || isReservedSlug(slug)) return null;
    return { category: null, slug };
  }

  if (segments.length === 2) {
    const [category, slug] = segments;
    if (!isValidSlug(category) || isReservedSlug(category)) return null;
    // The slug is NOT checked against the reserved set here: `/blog/games`
    // shadows nothing, because `/games` has its own route and wins on its own.
    if (!isValidSlug(slug)) return null;
    return { category, slug };
  }

  return null;
}

/** The public path for a page. The inverse of `parsePagePath`. */
export function cmsPagePath(category: string | null, slug: string): string {
  return category ? `/${category}/${slug}` : `/${slug}`;
}

/** `how-to` → `How To`, for the breadcrumb trail. */
export function categoryLabel(category: string): string {
  return category
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run --project unit src/lib/cms/path.test.ts`
Expected: PASS, all cases.

- [ ] **Step 6: Run the existing slug tests — `RESERVED_SLUGS` changed**

Run: `npx vitest run --project unit src/lib/cms`
Expected: PASS. If a test asserted the exact contents or size of `RESERVED_SLUGS`, update it to include `cms` and `seo`.

- [ ] **Step 7: Commit**

```bash
git add src/lib/cms/path.ts src/lib/cms/path.test.ts src/lib/cms/slug.ts
git commit -m "Category URLs 1: path helper, reserved categories, categoryProblem"
```

---

### Task 2: The `category` column and the four widened RPCs

**Files:**
- Create: `supabase/pending/20260726160000_cms_page_category.sql`
- Create: `tests/db/cmsCategory.integration.test.ts`

**Interfaces:**
- Consumes: `public.is_cms_operator()`, and the 17-argument `upsert_cms_page` shipped by `20260726140000_cms_code_pages.sql`.
- Produces: an 18-argument `upsert_cms_page` whose last parameter is `p_category text default null`; `get_cms_page`, `list_published_cms_pages` and `list_all_cms_pages` each returning one extra `category text` column.

> **DO NOT APPLY THIS MIGRATION.** Write the file and the test, then report DONE. The controller applies it to kickr-test and runs your test. This is not a formality — the previous phase had a subagent apply a migration despite this instruction, and the audit that followed cost more than the migration saved.

**Four traps this migration has to avoid.** All four were paid for in phase 1; read them before writing SQL.

1. `CREATE OR REPLACE` does **not** replace a function whose argument list differs — Postgres adds an overload instead. A 17-argument call then still resolves to the *old* function (an exact-arity match beats one relying on defaults) and silently writes no category. Drop the old signature explicitly, first.
2. `DROP` resets a function's ACL, and `CREATE` grants `EXECUTE` to `PUBLIC`. Every drop-and-recreate below must restate its revoke/grant pair or the schema silently widens.
3. The new parameter carries a SQL `DEFAULT`, so the currently deployed 17-argument caller keeps working during the deploy window.
4. These functions were re-pointed at `public.is_cms_operator()` by `20260726100100`. Recreating them from the older file's text would revert them to `is_portal_operator()` and undo the operator isolation work. Use `is_cms_operator()`.

- [ ] **Step 1: Write the migration file**

Create `supabase/pending/20260726160000_cms_page_category.sql`:

```sql
-- PENDING PROD migration — applied to kickr-test first (dress rehearsal).
-- Reaches prod ONLY after founder approval, recorded as a dated migration in the
-- iOS repo's Game Finded/supabase/migrations/ (the single migration home).
--
-- Category URLs: a CMS page may be filed under a category and publish at
-- /{category}/{slug}. See docs/superpowers/specs/2026-07-26-cms-code-pages-design.md
-- §6 (phase 2).
--
-- `category` is NULLABLE and defaults to null, so every page already published
-- keeps its top-level URL untouched. `slug` remains the primary key: the
-- category is a prefix, not part of the identity, so get_cms_page(p_slug) is
-- unchanged and a page has exactly one URL.
--
-- `resources`, `cms` and `seo` are rejected as categories in the APPLICATION
-- (src/lib/cms/slug.ts), not here — the reserved set tracks the Next route tree,
-- which the database has no knowledge of. This check enforces only the shape.

alter table public.cms_pages
  add column if not exists category text;

alter table public.cms_pages
  add constraint cms_pages_category_format
  check (category is null or category ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- ── upsert_cms_page — gains p_category ──────────────────────────────────────
-- CREATE OR REPLACE would ADD an 18-argument overload beside the 17-argument
-- one rather than replacing it, and a 17-argument call would keep resolving to
-- the old function and silently write no category. Drop first.

drop function if exists public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean,
  text, text, text, text, jsonb);

create or replace function public.upsert_cms_page(
  p_slug text, p_title text, p_meta_description text, p_og_image_url text,
  p_body_html text, p_body_json jsonb, p_status text,
  p_page_type text default 'page', p_author_name text default null,
  p_canonical_url text default null, p_noindex boolean default false,
  p_is_template boolean default false, p_template_label text default null,
  p_headline text default null, p_page_css text default null,
  p_page_js text default null, p_json_ld jsonb default null,
  p_category text default null)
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
  -- Same rule as the slug, checked separately. The stored slug never contains
  -- a slash; the composite path is assembled at render.
  if p_category is not null and btrim(p_category) <> ''
     and p_category !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Category must be lowercase-kebab-case, e.g. "blog".';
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
     headline, page_css, page_js, json_ld, category, published_at, updated_at)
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
    -- An empty string from an untouched form field means "no category", not a
    -- page at "//slug".
    nullif(btrim(coalesce(p_category, '')), ''),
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
    category = excluded.category,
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

-- DROP reset this function's ACL and CREATE grants EXECUTE to PUBLIC. The
-- pre-existing grant on this WRITE RPC was authenticated + service_role only.
-- The body self-gates on is_cms_operator(), so a wider grant is not
-- exploitable, but "no anon on a write RPC" is a property this schema has been
-- audited against and must not erode as a side effect of widening a signature.
revoke execute on function public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean,
  text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean,
  text, text, text, text, jsonb, text) to authenticated, service_role;

-- ── get_cms_page — returns category ─────────────────────────────────────────
-- Still keyed on the bare slug: the category is a prefix, not part of the
-- identity. The route reads the category back and checks the URL matches.

drop function if exists public.get_cms_page(text);

create or replace function public.get_cms_page(p_slug text)
returns table(slug text, title text, meta_description text, og_image_url text,
  body_html text, body_json jsonb, status text, page_type text, author_name text,
  canonical_url text, noindex boolean, is_template boolean, template_label text,
  headline text, page_css text, page_js text, json_ld jsonb, category text,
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
         p.category, p.published_at, p.updated_at
  from public.cms_pages p
  where p.slug = p_slug
    and (p.status = 'published' or public.is_cms_operator());
$function$
;

revoke execute on function public.get_cms_page(text) from public;
grant execute on function public.get_cms_page(text) to anon, authenticated, service_role;

-- ── list_published_cms_pages — returns category ─────────────────────────────
-- The sitemap and generateStaticParams both need it to build composite paths.

drop function if exists public.list_published_cms_pages();

create or replace function public.list_published_cms_pages()
returns table (
  slug text, title text, noindex boolean, category text,
  published_at timestamptz, updated_at timestamptz
)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.noindex, p.category, p.published_at, p.updated_at
  from public.cms_pages p
  where p.status = 'published'
  order by p.published_at desc nulls last, p.slug asc;
$function$
;

revoke execute on function public.list_published_cms_pages() from public;
grant execute on function public.list_published_cms_pages() to anon, authenticated, service_role;

-- ── list_all_cms_pages — returns category ───────────────────────────────────
-- The admin list shows each page's real path. Operator-gated on
-- is_cms_operator() — 20260726100100 re-pointed it off is_portal_operator(),
-- and recreating it from the older definition would undo that.

drop function if exists public.list_all_cms_pages();

create or replace function public.list_all_cms_pages()
returns table (
  slug text, title text, status text, page_type text, noindex boolean,
  is_template boolean, template_label text, category text,
  published_at timestamptz, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not public.is_cms_operator() then
    raise exception 'Not authorized: only the operator can manage pages.';
  end if;
  return query
  select p.slug, p.title, p.status, p.page_type, p.noindex,
         p.is_template, p.template_label, p.category,
         p.published_at, p.updated_at
  from public.cms_pages p
  order by p.updated_at desc;
end;
$function$
;

revoke execute on function public.list_all_cms_pages() from public;
grant execute on function public.list_all_cms_pages() to authenticated, service_role;
```

- [ ] **Step 2: Write the integration test**

Read `tests/db/cmsRole.integration.test.ts` first and copy its setup exactly — the operator sign-in helper, the prod-id refusal guard, and the auth rate-limit handling. Do not invent a new harness.

Create `tests/db/cmsCategory.integration.test.ts`:

```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
// Mirror the imports and sign-in helper of tests/db/cmsRole.integration.test.ts.

const SLUG = "zz-category-test-page";

describe("cms_pages category", () => {
  // ... sign in as the kickr-test CMS operator, as cmsRole does ...

  afterAll(async () => {
    await operator.rpc("delete_cms_page", { p_slug: SLUG });
  });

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
  it("leaves exactly one upsert_cms_page — no stale overload", async () => {
    const { data, error } = await operator.rpc("count_functions_named", {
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
```

> `count_functions_named` already exists on kickr-test (`20260726150000_test_count_functions_named.sql`, marked DO-NOT-PROMOTE). Reuse it; do not create anything new.

- [ ] **Step 3: Report DONE — do not apply, do not run the DB suite**

Your report states which file to apply and which command the controller should run:

```
npx vitest run --project server tests/db/cmsCategory.integration.test.ts
```

- [ ] **Step 4: Commit**

```bash
git add supabase/pending/20260726160000_cms_page_category.sql tests/db/cmsCategory.integration.test.ts
git commit -m "Category URLs 2: category column and the four widened RPCs"
```

---

### Task 3: Carry `category` through the data layer

**Files:**
- Modify: `src/lib/db/cms.ts`
- Modify: `src/lib/supabase/database.types.ts` (regenerate or hand-edit the four RPC signatures)

**Interfaces:**
- Consumes: the 18-argument `upsert_cms_page` and the widened return types from Task 2.
- Produces: `category: string | null` on `CmsPage` and `CmsPageListItem`; `category: string` on `UpsertPageInput` (empty string means none, matching how every other optional text field on this type already behaves).

- [ ] **Step 1: Update the generated Supabase types**

The four RPC signatures changed. Regenerate against kickr-test if the CLI is wired up; otherwise hand-edit `src/lib/supabase/database.types.ts` to add `category: string | null` to the `Returns` row of `get_cms_page`, `list_published_cms_pages` and `list_all_cms_pages`, and `p_category?: string` to the `Args` of `upsert_cms_page`.

Run: `npx tsc --noEmit`
Expected: errors in `src/lib/db/cms.ts` where the new column is unmapped — that is the failing state Step 2 fixes.

- [ ] **Step 2: Add `category` to the three types and all four mappings**

In `src/lib/db/cms.ts`:

On `CmsPage`, after `templateLabel`:

```ts
  /** URL prefix; null means the page stays at the top level. */
  category: string | null;
```

On `CmsPageListItem`, after `status`:

```ts
  /** URL prefix; null means the page stays at the top level. */
  category: string | null;
```

On `UpsertPageInput`, after `templateLabel`:

```ts
  /** Empty string is stored as null by the RPC. */
  category: string;
```

Add `category: r.category,` to the object literals in `getPage`, `listPublishedPages` and `listAllPages`, and `p_category: input.category,` to the `upsert_cms_page` call in `upsertPage`.

- [ ] **Step 3: Verify the types compile**

Run: `npx tsc --noEmit`
Expected: errors now only in `src/app/cms/(authenticated)/actions.ts` (`category` missing from the `upsertPage` call). Task 6 fixes that. To keep the tree compiling in the meantime, add `category: "",` to the `upsertPage` call in `actions.ts` now, with a comment: `// Wired to a real form field in Task 6.`

Run: `npx tsc --noEmit`
Expected: clean.

- [ ] **Step 4: Run the unit suite**

Run: `npx vitest run --project unit`
Expected: PASS. Any test that builds a `CmsPage` or `UpsertPageInput` fixture needs `category` added.

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/cms.ts src/lib/supabase/database.types.ts "src/app/cms/(authenticated)/actions.ts"
git commit -m "Category URLs 3: carry category through the data layer"
```

---

### Task 4: Convert the public route to a catch-all

**Files:**
- Move: `src/app/[slug]/page.tsx` → `src/app/[...slug]/page.tsx` (use `git mv` so the history follows)
- Modify: the moved file

**Interfaces:**
- Consumes: `parsePagePath`, `cmsPagePath`, `categoryLabel` from `@/lib/cms/path`; `category` on `CmsPage` and `CmsPageListItem`.
- Produces: nothing other tasks import.

**The property that must not break:** a page with `category = null` renders at exactly the URL it renders at today, with exactly the same metadata, JSON-LD and breadcrumbs. Everything else in this task is additive.

- [ ] **Step 1: Move the file**

```bash
git mv "src/app/[slug]/page.tsx" "src/app/[...slug]/page.tsx"
rmdir "src/app/[slug]"
```

- [ ] **Step 2: Rewrite the params handling**

In `src/app/[...slug]/page.tsx`, replace the imports of `isReservedSlug` with the path helpers:

```ts
import { parsePagePath, cmsPagePath, categoryLabel } from "@/lib/cms/path";
```

Replace `generateStaticParams` and `loadPage`:

```ts
export async function generateStaticParams() {
  const pages = await listPublishedPagesSafe(publicClient);
  return pages.map((p) => ({
    slug: p.category ? [p.category, p.slug] : [p.slug],
  }));
}

/**
 * Resolve a request's segments to a published page, or null.
 *
 * `parsePagePath` runs first and is deliberately cheap: this is now a ROOT
 * catch-all, so every unmatched URL on the site lands here, and without a
 * pre-filter every bot scan would cost a Supabase round trip.
 *
 * The stored category is then compared to the URL's. A page has exactly one
 * canonical URL — serving `/blog/x` and `/x` for the same row would put the
 * same content on two paths and split its ranking.
 */
async function loadPage(segments: string[]) {
  const parsed = parsePagePath(segments);
  if (!parsed) return null;

  const page = await getPageSafe(publicClient, parsed.slug);
  // Anon client only ever returns published pages; this is explicit anyway.
  if (!page || page.status !== "published") return null;
  if ((page.category ?? null) !== parsed.category) return null;

  return page;
}
```

Update the doc comment above `dynamicParams` to describe the new shape:

```ts
/**
 * Operator-authored standalone pages at /{slug} and /{category}/{slug}. This
 * root catch-all matches one or two segments; three or more 404, as do reserved
 * first segments. Existing routes (/facilities, /games, …) and file conventions
 * are more specific and always win. Public render is published-only via the anon
 * client, so the route stays static/ISR; drafts are previewed in the admin
 * editor, not at the live URL.
 */
```

- [ ] **Step 3: Thread the composite path through metadata, JSON-LD and breadcrumbs**

Change both `params` types from `Promise<{ slug: string }>` to `Promise<{ slug: string[] }>`, and in each function destructure and pass through:

```ts
  const { slug } = await params;
  const page = await loadPage(slug);
```

In `generateMetadata`, replace the `path` line:

```ts
  const path = cmsPagePath(page.category, page.slug);
```

In the default export, replace the `path` and `crumbs` lines:

```ts
  const path = cmsPagePath(page.category, page.slug);

  // The middle crumb carries no href on purpose: a category has no index page,
  // and linking the trail to a URL that 404s is worse than a plain label.
  const crumbs: Crumb[] = page.category
    ? [
        { label: "Home", href: "/" },
        { label: categoryLabel(page.category) },
        { label: page.title },
      ]
    : [{ label: "Home", href: "/" }, { label: page.title }];
```

Nothing else in the file changes. `absoluteUrl(path)`, `breadcrumbListNode(path, crumbs)`, the `PAGE_SCOPE_ATTR` wrapper and `PageScript`'s position are all already correct.

- [ ] **Step 4: Write the route tests**

Create `src/app/[...slug]/page.test.tsx`. Mock `@/lib/db/cms` and assert resolution, not rendering:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";

const getPageSafe = vi.fn();
vi.mock("@/lib/db/cms", () => ({
  getPageSafe: (...args: unknown[]) => getPageSafe(...args),
  listPublishedPagesSafe: vi.fn(async () => [
    { slug: "top-level", category: null, noindex: false, title: "T", status: "published", publishedAt: null, updatedAt: "2026-01-01" },
    { slug: "filed", category: "blog", noindex: false, title: "F", status: "published", publishedAt: null, updatedAt: "2026-01-01" },
  ]),
}));
vi.mock("@/lib/supabase/public", () => ({ publicClient: {} }));

import { generateStaticParams, generateMetadata } from "./page";

const page = (over: Record<string, unknown> = {}) => ({
  slug: "filed", title: "Filed", metaDescription: null, ogImageUrl: null,
  bodyHtml: "", bodyJson: [], status: "published", pageType: "page",
  authorName: null, canonicalUrl: null, noindex: false, isTemplate: false,
  templateLabel: null, headline: null, pageCss: null, pageJs: null,
  jsonLd: null, category: "blog", publishedAt: null, updatedAt: "2026-01-01",
  ...over,
});

beforeEach(() => getPageSafe.mockReset());

describe("generateStaticParams", () => {
  it("emits one segment for an uncategorised page and two for a filed one", async () => {
    expect(await generateStaticParams()).toEqual([
      { slug: ["top-level"] },
      { slug: ["blog", "filed"] },
    ]);
  });
});

describe("route resolution", () => {
  it("serves a filed page at its category path", async () => {
    getPageSafe.mockResolvedValue(page());
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["blog", "filed"] }) });
    expect(meta.alternates?.canonical).toBe("/blog/filed");
  });

  // The duplicate-content guard.
  it("does not serve a filed page at the top level", async () => {
    getPageSafe.mockResolvedValue(page());
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["filed"] }) });
    expect(meta).toEqual({});
  });

  // The property the whole plan protects.
  it("still serves an uncategorised page at its top-level URL", async () => {
    getPageSafe.mockResolvedValue(page({ slug: "how-it-works", category: null }));
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["how-it-works"] }) });
    expect(meta.alternates?.canonical).toBe("/how-it-works");
  });

  it("does not serve an uncategorised page under a category", async () => {
    getPageSafe.mockResolvedValue(page({ slug: "how-it-works", category: null }));
    const meta = await generateMetadata({ params: Promise.resolve({ slug: ["blog", "how-it-works"] }) });
    expect(meta).toEqual({});
  });

  // The pre-DB guard: no Supabase round trip for junk traffic.
  it.each([
    [["blog", "2026", "post"]],
    [["wp-admin", "setup-config.php"]],
    [["resources", "anything"]],
    [["facilities"]],
  ])("rejects %j without touching the database", async (segments) => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: segments }) });
    expect(meta).toEqual({});
    expect(getPageSafe).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run --project unit "src/app/[...slug]"`
Expected: PASS.

- [ ] **Step 6: Typecheck and build**

Run: `npx tsc --noEmit`
Expected: clean.

Run: `npm run build`
Expected: succeeds, and the route list shows `/[...slug]` where `/[slug]` used to be. A build failure here usually means another route folder collides with the catch-all — read the error rather than guessing.

- [ ] **Step 7: Commit**

```bash
git add -A "src/app/[...slug]"
git commit -m "Category URLs 4: catch-all route serving /{category}/{slug}"
```

---

### Task 5: Sitemap and revalidation emit the composite path

**Files:**
- Modify: `src/app/sitemap.ts`
- Modify: `src/app/cms/(authenticated)/actions.ts`
- Create: `src/app/sitemap.test.ts`

**Interfaces:**
- Consumes: `cmsPagePath` from `@/lib/cms/path`; `category` on `CmsPageListItem`.
- Produces: `revalidateForPage(category: string | null, slug: string)` replacing `revalidateForSlug(slug)` inside `actions.ts` (not exported).

- [ ] **Step 1: Write the failing sitemap test**

Create `src/app/sitemap.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase/public", () => ({ publicClient: {} }));
vi.mock("@/lib/db/cms", () => ({
  listPublishedPagesSafe: vi.fn(async () => [
    { slug: "top-level", category: null, noindex: false, title: "T", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
    { slug: "filed", category: "blog", noindex: false, title: "F", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
    { slug: "hidden", category: "blog", noindex: true, title: "H", status: "published", publishedAt: null, updatedAt: "2026-01-01T00:00:00Z" },
  ]),
}));

import sitemap from "./sitemap";

describe("sitemap", () => {
  it("advertises a filed page at its composite path", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain("https://getkickr.com/blog/filed");
  });

  it("still advertises an uncategorised page at the top level", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain("https://getkickr.com/top-level");
  });

  it("drops a noindex page — advertising it is a mixed signal", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).not.toContain("https://getkickr.com/blog/hidden");
  });
});
```

- [ ] **Step 2: Run it to verify the composite-path case fails**

Run: `npx vitest run --project unit src/app/sitemap.test.ts`
Expected: FAIL on the first case — the sitemap emits `/filed`, not `/blog/filed`.

- [ ] **Step 3: Fix the sitemap**

In `src/app/sitemap.ts`, add the import:

```ts
import { cmsPagePath } from "@/lib/cms/path";
```

and change the mapped url:

```ts
        url: absoluteUrl(cmsPagePath(page.category, page.slug)),
```

- [ ] **Step 4: Run the test again**

Run: `npx vitest run --project unit src/app/sitemap.test.ts`
Expected: PASS.

- [ ] **Step 5: Fix revalidation**

In `src/app/cms/(authenticated)/actions.ts`, replace `revalidateForSlug` with:

```ts
/** Revalidate everywhere a page's content or listing can appear. */
function revalidateForPage(category: string | null, slug: string) {
  revalidatePath(cmsPagePath(category, slug));
  revalidatePath("/sitemap.xml");
  revalidatePath("/cms");
}
```

Add `import { cmsPagePath } from "@/lib/cms/path";`.

Update all three call sites. `savePageAction` passes the submitted category. `setStatusAction` and `deletePageAction` only have a slug, so they must read the page first:

```ts
  // The page's path depends on its category, and status/delete forms only carry
  // a slug — read it back so the right URL is revalidated, not just "/{slug}".
  const existing = await getPageSafe(supabase, slug);
  await setPageStatus(supabase, slug, status);
  revalidateForPage(existing?.category ?? null, slug);
```

In `deletePageAction`, read the page *before* deleting it, for the same reason. Add `getPageSafe` to the `@/lib/db/cms` import.

- [ ] **Step 6: Verify**

Run: `npx vitest run --project unit && npx tsc --noEmit`
Expected: PASS, clean.

- [ ] **Step 7: Commit**

```bash
git add src/app/sitemap.ts src/app/sitemap.test.ts "src/app/cms/(authenticated)/actions.ts"
git commit -m "Category URLs 5: composite paths in the sitemap and revalidation"
```

---

### Task 6: The category field in the editor

**Files:**
- Modify: `src/app/cms/(authenticated)/PageForm.tsx`
- Modify: `src/app/cms/(authenticated)/actions.ts`
- Modify: `src/app/cms/(authenticated)/PageForm.test.tsx`
- Modify: `src/app/cms/(authenticated)/page.tsx` (the admin list — show the real path)

**Interfaces:**
- Consumes: `categoryProblem` from `@/lib/cms/slug`, `cmsPagePath` from `@/lib/cms/path`.
- Produces: a `category` form field; `UpsertPageInput.category` now carries a real value.

- [ ] **Step 1: Write the failing tests**

Append to `src/app/cms/(authenticated)/PageForm.test.tsx`:

```tsx
describe("PageForm category", () => {
  it("shows the composite URL as the category is typed", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    const field = (name: string) =>
      document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

    await user.type(field("slug"), "how-to");
    await user.type(field("category"), "blog");

    expect(screen.getByText("/blog/how-to")).toBeInTheDocument();
  });

  it("shows the top-level URL when no category is set", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="slug"]')!,
      "how-to",
    );

    expect(screen.getByText("/how-to")).toBeInTheDocument();
  });

  it("warns on a reserved category before submit", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="category"]')!,
      "resources",
    );

    expect(screen.getByText(/reserved path/i)).toBeInTheDocument();
  });

  it("submits the category", async () => {
    const user = userEvent.setup();
    render(<PageForm />);
    const field = (name: string) =>
      document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

    await user.type(field("title"), "A page title long enough");
    await user.type(field("slug"), "a-page-title-long-enough");
    await user.type(field("category"), "blog");
    await user.click(screen.getByRole("button", { name: /^Publish$/i }));

    expect(captured[0].get("category")).toBe("blog");
  });
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run --project unit "src/app/cms/(authenticated)/PageForm.test.tsx"`
Expected: FAIL — no `category` field exists.

- [ ] **Step 3: Add the field to `PageForm.tsx`**

Add state beside the existing slug state (line ~26):

```tsx
  const [category, setCategory] = useState(page?.category ?? "");
```

Replace the `publicHref` derivation (line ~124) and add the category problem:

```tsx
  const problem = slug ? slugProblem(slug) : null;
  const catProblem = categoryProblem(category);
  const publicHref = cmsPagePath(category || null, slug);
```

Add the imports:

```tsx
import { slugProblem, slugify, categoryProblem } from "@/lib/cms/slug";
import { cmsPagePath } from "@/lib/cms/path";
```

Add the field immediately **above** the existing slug field, so the URL reads left to right in the order the operator builds it:

```tsx
          <label className="block text-sm">
            Category — optional; groups the page under a URL prefix
            <input
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="blog"
              className={`${inputCls} mt-1`}
            />
            {catProblem && (
              <span role="alert" className="mt-1 block text-sm text-red-700">
                {catProblem}
              </span>
            )}
          </label>
```

> Match `inputCls` and the surrounding label markup to the slug field directly below it — read it and copy the classes rather than inventing new ones.

The existing slug label already renders `<code>{publicHref}</code>`, so the live URL preview updates itself once `publicHref` is composite.

Disable both submit buttons while `catProblem` is non-null, exactly as they already are for `problem`.

- [ ] **Step 4: Wire the action**

In `savePageAction` in `actions.ts`, read the field and validate it beside the slug check:

```ts
  const category = String(formData.get("category") ?? "").trim();
```

```ts
  const problem = slugProblem(slug);
  if (problem) return { error: problem };
  const catProblem = categoryProblem(category);
  if (catProblem) return { error: catProblem };
```

Replace the placeholder `category: ""` from Task 3 with `category,` in the `upsertPage` call, and pass the real category to `revalidateForPage(category || null, slug)`.

Add `categoryProblem` to the `@/lib/cms/slug` import.

- [ ] **Step 5: Show the real path in the admin list**

In `src/app/cms/(authenticated)/page.tsx`, wherever the list renders `/{slug}`, use `cmsPagePath(page.category, page.slug)` instead. Read the file and match its existing markup.

- [ ] **Step 6: Run the tests**

Run: `npx vitest run --project unit && npx tsc --noEmit && npm run lint`
Expected: PASS, clean, clean.

- [ ] **Step 7: Commit**

```bash
git add "src/app/cms/(authenticated)"
git commit -m "Category URLs 6: the category field and live URL preview"
```

---

### Task 7: The `/seo` page-meta whitelist guard

**Files:**
- Create: `src/app/seo/editablePages.ts`
- Modify: `src/app/seo/page.tsx`
- Modify: `src/app/seo/actions.ts`
- Create: `src/app/seo/actions.test.ts`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `EDITABLE_PAGES` and `isEditablePath(path: string): boolean` from `@/app/seo/editablePages`.

**Why this shape:** see "Deviations from the spec" at the top. The `/seo` form offers a fixed list of eight coded routes via a hidden input; the server action currently accepts whatever `path` arrives. Rejecting anything outside the list covers the CMS-collision case the spec asks for and every other forged path besides.

**This task must not change what the `/seo` page renders.** Moving the constant is a move, not an edit: the eight entries keep their exact paths, labels and descriptions.

- [ ] **Step 1: Write the failing test**

Create `src/app/seo/actions.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const upsertPageMeta = vi.fn();
const deletePageMeta = vi.fn();
vi.mock("@/lib/db/seo", () => ({
  upsertPageMeta: (...a: unknown[]) => upsertPageMeta(...a),
  deletePageMeta: (...a: unknown[]) => deletePageMeta(...a),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { savePageMetaAction } from "./actions";

function form(path: string) {
  const fd = new FormData();
  fd.set("path", path);
  fd.set("title", "A title");
  fd.set("description", "");
  return fd;
}

beforeEach(() => {
  upsertPageMeta.mockReset();
  deletePageMeta.mockReset();
});

describe("savePageMetaAction path guard", () => {
  it("saves a whitelisted path", async () => {
    const result = await savePageMetaAction({}, form("/facilities"));
    expect(result.ok).toBe(true);
    expect(upsertPageMeta).toHaveBeenCalled();
  });

  /*
   * seo_page_meta covers CODED routes only. A row for a CMS path would save
   * successfully and then be ignored forever, because a CMS page's title and
   * description come from its own columns — the operator would change one
   * setting and see no effect, with nothing to explain why.
   */
  it.each(["/blog/how-to", "/how-it-works", "/anything-else"])(
    "refuses %s — not a coded route",
    async (path) => {
      const result = await savePageMetaAction({}, form(path));
      expect(result.error).toMatch(/not editable here/i);
      expect(upsertPageMeta).not.toHaveBeenCalled();
      expect(deletePageMeta).not.toHaveBeenCalled();
    },
  );
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run --project unit src/app/seo/actions.test.ts`
Expected: FAIL — every path currently saves.

- [ ] **Step 3: Move `EDITABLE_PAGES` into its own module**

Create `src/app/seo/editablePages.ts`. Move the `EditablePage` type from `PageMetaForm.tsx` and the `EDITABLE_PAGES` constant from `page.tsx` verbatim — all eight entries, unchanged:

```ts
/**
 * The coded routes whose title and description the operator may override.
 *
 * This list is the whitelist, not just the UI. `seo_page_meta` covers pages
 * whose metadata is otherwise hard-coded; a CMS page carries its own `title`
 * and `meta_description` columns and never reads an override. A row saved for
 * any other path would therefore be silently ignored forever, so the action
 * refuses to write one.
 */
export type EditablePage = { path: string; label: string; defaultDescription: string };

export const EDITABLE_PAGES: EditablePage[] = [
  // ... the eight existing entries, moved verbatim ...
];

export function isEditablePath(path: string): boolean {
  return EDITABLE_PAGES.some((page) => page.path === path);
}
```

Update `page.tsx` to `import { EDITABLE_PAGES } from "./editablePages";` and drop its local copy. Update `PageMetaForm.tsx` to re-export or import `EditablePage` from the new module, whichever keeps its existing import sites compiling.

- [ ] **Step 4: Guard the action**

In `savePageMetaAction`, immediately after reading `path`:

```ts
  // seo_page_meta covers coded routes only — see editablePages.ts. Writing a
  // row for anything else produces a setting that saves and then does nothing.
  if (!isEditablePath(path)) {
    return { error: "That page is not editable here." };
  }
```

Add `import { isEditablePath } from "./editablePages";`.

- [ ] **Step 5: Run the tests**

Run: `npx vitest run --project unit src/app/seo`
Expected: PASS.

- [ ] **Step 6: Confirm `/seo` still renders unchanged**

Run: `npx vitest run --project unit && npx tsc --noEmit && npm run lint`
Expected: PASS, clean, clean.

Then start the dev server and load `/seo` as the operator: the eight page-meta rows, the two FAQ editors, and the resources editor must all render exactly as before, and saving a title on `/facilities` must still work.

- [ ] **Step 7: Commit**

```bash
git add src/app/seo
git commit -m "Category URLs 7: /seo page-meta accepts coded routes only"
```

---

## Done criteria

- `npx vitest run` — every project green.
- `npx tsc --noEmit` and `npm run lint` — clean.
- `npm run build` — succeeds, route list shows `/[...slug]`.
- A page with no category renders at its existing top-level URL, with unchanged metadata, breadcrumbs and JSON-LD.
- A page filed under `blog` renders at `/blog/{slug}`, 404s at `/{slug}`, appears in the sitemap at the composite path, and shows a Home / Blog / Title trail.
- `/resources/anything`, `/cms/anything` and `/seo/anything` 404 without a database call.
- `/seo` renders and saves exactly as before, and refuses a forged path.
