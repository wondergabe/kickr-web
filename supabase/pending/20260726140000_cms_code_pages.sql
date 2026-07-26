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

-- CREATE OR REPLACE does NOT replace a function whose argument LIST differs —
-- Postgres treats a different signature as a different function and simply adds
-- an overload. The 13-arg version must therefore be dropped explicitly, or a
-- 13-argument call keeps resolving to it (an exact match beats a match that
-- relies on defaults) and silently writes none of the four new columns. That is
-- data loss with no error, and it is the same stale-overload trap the SEO layer
-- hit in 20260726000000. Drop first, then create the widened one.
drop function if exists public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean, text);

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

-- Dropping and recreating reset this function's ACL, and a freshly created
-- function gets EXECUTE for PUBLIC by default — plus anon and authenticated
-- from Supabase's defaults. The pre-existing grant on this WRITE RPC was
-- authenticated + service_role only. The body self-gates on is_cms_operator()
-- so a wider grant is not exploitable, but "no anon on a write RPC" is a
-- property this schema has been audited against, and it should not erode
-- silently as a side effect of widening a signature.
revoke execute on function public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean,
  text, text, text, text, jsonb) from public, anon;
grant execute on function public.upsert_cms_page(
  text, text, text, text, text, jsonb, text, text, text, text, boolean, boolean,
  text, text, text, text, jsonb) to authenticated, service_role;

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

-- DROP reset this function's ACL, and CREATE hands EXECUTE to PUBLIC by default.
-- The pre-existing grant was anon/authenticated/service_role with PUBLIC revoked,
-- so the revoke has to be restated or the drop-and-recreate silently widens it.
-- Not a leak either way — the function returns a draft only to a CMS operator —
-- but a SECURITY DEFINER function should never quietly gain callers.
revoke execute on function public.get_cms_page(text) from public;
grant execute on function public.get_cms_page(text) to anon, authenticated, service_role;
