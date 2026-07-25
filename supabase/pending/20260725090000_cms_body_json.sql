-- PENDING PROD migration — applied to kickr-test first (dress rehearsal).
-- Reaches prod ONLY after founder approval, recorded as a dated migration in the
-- iOS repo's Game Finded/supabase/migrations/ (the single migration home).
--
-- CMS page builder: a page's body becomes an ordered array of typed blocks
-- (hero / featureGrid / imageText / richText / ctaBanner / faq) stored as JSONB,
-- so the public renderer composes design-system components instead of raw HTML.
-- `body_html` stays — pages authored before the builder keep rendering, and the
-- renderer falls back to it whenever `body_json` is empty.
--
-- Depends on 20260725070000_cms_pages.sql (table + RPCs + cms-media bucket).

-- ── Column ───────────────────────────────────────────────────────────────────

alter table public.cms_pages
  add column if not exists body_json jsonb not null default '[]'::jsonb;

-- ── get_cms_page — now also returns body_json ────────────────────────────────
-- Return type changes, so the old signature must go first (create or replace
-- cannot widen a returns-table).

drop function if exists public.get_cms_page(text);

create function public.get_cms_page(p_slug text)
returns table (
  slug text, title text, meta_description text, og_image_url text,
  body_html text, body_json jsonb, status text, published_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.meta_description, p.og_image_url,
         p.body_html, p.body_json, p.status, p.published_at, p.updated_at
  from public.cms_pages p
  where p.slug = p_slug
    and (p.status = 'published' or public.is_portal_operator());
$function$;

revoke execute on function public.get_cms_page(text) from public;
grant execute on function public.get_cms_page(text) to anon, authenticated, service_role;

-- ── upsert_cms_page — now takes p_body_json ─────────────────────────────────
-- The old 6-arg signature is dropped rather than left as an overload: two
-- functions differing only in arity is exactly how a caller silently writes a
-- page with no blocks.

drop function if exists public.upsert_cms_page(text, text, text, text, text, text);

create function public.upsert_cms_page(
  p_slug text,
  p_title text,
  p_meta_description text,
  p_og_image_url text,
  p_body_html text,
  p_body_json jsonb,
  p_status text
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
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

  insert into public.cms_pages
    (slug, title, meta_description, og_image_url, body_html, body_json, status,
     published_at, updated_at)
  values (
    p_slug, btrim(p_title), nullif(btrim(coalesce(p_meta_description, '')), ''),
    nullif(btrim(coalesce(p_og_image_url, '')), ''), coalesce(p_body_html, ''),
    coalesce(p_body_json, '[]'::jsonb), p_status,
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
    -- Stamp published_at the first time it goes live; keep the original after.
    published_at = case
      when excluded.status = 'published' and public.cms_pages.published_at is null then now()
      when excluded.status = 'published' then public.cms_pages.published_at
      else null
    end,
    updated_at = now();
end;
$function$;

revoke execute on function public.upsert_cms_page(text, text, text, text, text, jsonb, text) from public, anon;
grant execute on function public.upsert_cms_page(text, text, text, text, text, jsonb, text) to authenticated, service_role;
