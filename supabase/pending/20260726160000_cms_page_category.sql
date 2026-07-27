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
--
-- Wrapped in an explicit transaction: statements below drop all four RPCs
-- before recreating them, and a failure mid-window must not leave
-- get_cms_page or list_published_cms_pages absent — that takes down every
-- public CMS page and the sitemap. Same shape as
-- supabase/pending/20260726120000_seo_faqs_venue_guarantee.sql.
--
-- PREREQUISITE: 20260726140000_cms_code_pages.sql MUST be applied first. This
-- file's `drop function if exists public.upsert_cms_page(...)` below names the
-- 17-argument signature that phase 1 creates (13 original args + headline,
-- page_css, page_js, json_ld). Applied standalone, before phase 1, that DROP
-- matches nothing — no 17-argument overload exists yet — and is a silent
-- no-op: `if exists` swallows it without warning. The `create or replace`
-- immediately after then does NOT replace the still-live 13-argument
-- function; Postgres treats the differing argument list as a new function and
-- adds an 18-argument overload beside the surviving 13-argument one — exactly
-- the stale-overload trap called out above, self-inflicted. Every 13-argument
-- caller (the currently deployed app) keeps resolving to the untouched old
-- function, and every new-shaped call resolves to a body that inserts into
-- headline, page_css, page_js, json_ld and category — none of which exist on
-- production's cms_pages without phase 1 — so it fails at runtime on the
-- first save with an undefined-column error. plpgsql function bodies are not
-- name-resolved at CREATE time, so none of this is caught at apply time; it
-- only surfaces when the first save is attempted.

begin;

alter table public.cms_pages
  add column if not exists category text;

-- Idempotent re-run guard, matching 20260726000000_cms_seo_layer.sql's
-- cms_pages_page_type_check: drop before add so re-applying this file (or a
-- drifted apply) doesn't error on a duplicate constraint name.
alter table public.cms_pages
  drop constraint if exists cms_pages_category_format;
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

revoke execute on function public.list_all_cms_pages() from public, anon;
grant execute on function public.list_all_cms_pages() to authenticated, service_role;

commit;
