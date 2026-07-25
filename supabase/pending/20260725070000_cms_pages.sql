-- PENDING PROD migration — applied to kickr-test first (dress rehearsal).
-- Reaches prod ONLY after founder approval, recorded as a dated migration in the
-- iOS repo's Game Finded/supabase/migrations/ (the single migration home).
--
-- CMS: operator-authored standalone pages at /{slug}, edited in a WYSIWYG editor
-- and published to the public site. Body is sanitized HTML (sanitized in the app
-- server action before it ever reaches here). Public reads see published pages
-- only; the operator sees drafts too. Mirrors the seo_* + is_portal_operator()
-- convention: RLS on, zero direct table grants, all access via SECURITY DEFINER
-- RPCs. Depends on public.is_portal_operator() (already on prod as of 2026-07-25).

-- ── Table ────────────────────────────────────────────────────────────────────

create table public.cms_pages (
  slug             text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null check (btrim(title) <> ''),
  meta_description text check (meta_description is null or char_length(meta_description) <= 160),
  og_image_url     text,
  body_html        text not null default '',
  status           text not null default 'draft' check (status in ('draft', 'published')),
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index cms_pages_status_published on public.cms_pages (status, published_at desc);

alter table public.cms_pages enable row level security;

revoke all on public.cms_pages from public, anon, authenticated;
grant all on public.cms_pages to service_role;

-- ── Read RPCs ────────────────────────────────────────────────────────────────

-- Public: published pages only, minimal fields for generateStaticParams + sitemap.
create or replace function public.list_published_cms_pages()
returns table (slug text, title text, published_at timestamptz, updated_at timestamptz)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.published_at, p.updated_at
  from public.cms_pages p
  where p.status = 'published'
  order by p.published_at desc nulls last, p.slug asc;
$function$;

-- Public page fetch: returns the full row only when published, OR when the caller
-- is the operator (so drafts are previewable at their real URL while signed in).
create or replace function public.get_cms_page(p_slug text)
returns table (
  slug text, title text, meta_description text, og_image_url text,
  body_html text, status text, published_at timestamptz, updated_at timestamptz
)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.meta_description, p.og_image_url,
         p.body_html, p.status, p.published_at, p.updated_at
  from public.cms_pages p
  where p.slug = p_slug
    and (p.status = 'published' or public.is_portal_operator());
$function$;

-- Operator-only: every page (all statuses) for the admin list.
create or replace function public.list_all_cms_pages()
returns table (
  slug text, title text, status text, published_at timestamptz, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can manage pages.';
  end if;
  return query
  select p.slug, p.title, p.status, p.published_at, p.updated_at
  from public.cms_pages p
  order by p.updated_at desc;
end;
$function$;

revoke execute on function public.list_published_cms_pages() from public;
revoke execute on function public.get_cms_page(text) from public;
revoke execute on function public.list_all_cms_pages() from public, anon;
grant execute on function public.list_published_cms_pages() to anon, authenticated, service_role;
grant execute on function public.get_cms_page(text) to anon, authenticated, service_role;
grant execute on function public.list_all_cms_pages() to authenticated, service_role;

-- ── Write RPCs — operator-only ──────────────────────────────────────────────

create or replace function public.upsert_cms_page(
  p_slug text,
  p_title text,
  p_meta_description text,
  p_og_image_url text,
  p_body_html text,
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

  insert into public.cms_pages
    (slug, title, meta_description, og_image_url, body_html, status,
     published_at, updated_at)
  values (
    p_slug, btrim(p_title), nullif(btrim(coalesce(p_meta_description, '')), ''),
    nullif(btrim(coalesce(p_og_image_url, '')), ''), coalesce(p_body_html, ''), p_status,
    case when p_status = 'published' then now() else null end,
    now()
  )
  on conflict (slug) do update set
    title = excluded.title,
    meta_description = excluded.meta_description,
    og_image_url = excluded.og_image_url,
    body_html = excluded.body_html,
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

create or replace function public.set_cms_page_status(p_slug text, p_status text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can manage pages.';
  end if;
  if p_status not in ('draft', 'published') then
    raise exception 'Status must be draft or published.';
  end if;
  update public.cms_pages set
    status = p_status,
    published_at = case
      when p_status = 'published' and published_at is null then now()
      when p_status = 'published' then published_at
      else null
    end,
    updated_at = now()
  where slug = p_slug;
end;
$function$;

create or replace function public.delete_cms_page(p_slug text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can manage pages.';
  end if;
  delete from public.cms_pages where slug = p_slug;
end;
$function$;

revoke execute on function public.upsert_cms_page(text, text, text, text, text, text) from public, anon;
revoke execute on function public.set_cms_page_status(text, text) from public, anon;
revoke execute on function public.delete_cms_page(text) from public, anon;
grant execute on function public.upsert_cms_page(text, text, text, text, text, text) to authenticated, service_role;
grant execute on function public.set_cms_page_status(text, text) to authenticated, service_role;
grant execute on function public.delete_cms_page(text) to authenticated, service_role;

-- ── Storage bucket for uploaded images ──────────────────────────────────────
-- Public-read bucket; only the operator may upload/replace/remove. The editor
-- uploads with the operator's authenticated session, so these policies gate it.

insert into storage.buckets (id, name, public)
values ('cms-media', 'cms-media', true)
on conflict (id) do nothing;

create policy "cms-media operator insert"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'cms-media' and public.is_portal_operator());

create policy "cms-media operator update"
  on storage.objects for update to authenticated
  using (bucket_id = 'cms-media' and public.is_portal_operator())
  with check (bucket_id = 'cms-media' and public.is_portal_operator());

create policy "cms-media operator delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'cms-media' and public.is_portal_operator());

create policy "cms-media public read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'cms-media');
