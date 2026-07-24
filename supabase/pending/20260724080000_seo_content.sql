-- PENDING PROD migration — applied to kickr-test only (dress rehearsal).
-- Reaches prod ONLY after founder approval, recorded as a dated migration in the
-- iOS repo's Game Finded/supabase/migrations/ (the single migration home).
--
-- SEO content editing: lets the operator edit page-meta overrides, the home/
-- facilities FAQ accordions, and /resources pillar+spoke guides without a code
-- deploy. Public content (SELECT) is open to everyone; every write goes through
-- an operator-gated RPC, mirroring facility_claims' is_portal_operator() model —
-- managers must never touch site-wide SEO content, only the operator.

-- ── Tables ───────────────────────────────────────────────────────────────────

create table public.seo_page_meta (
  path        text primary key,
  title       text,
  description text check (description is null or char_length(description) <= 160),
  updated_at  timestamptz not null default now()
);

create table public.seo_faqs (
  id          uuid primary key default gen_random_uuid(),
  page_group  text not null check (page_group in ('home', 'facilities')),
  question    text not null check (btrim(question) <> ''),
  answer      text not null check (btrim(answer) <> ''),
  sort_order  integer not null default 0,
  updated_at  timestamptz not null default now()
);
create index seo_faqs_group_order on public.seo_faqs (page_group, sort_order, id);

create table public.seo_resource_pillars (
  slug             text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null check (btrim(title) <> ''),
  meta_description text not null check (char_length(meta_description) <= 160),
  quick_answer     text not null check (btrim(quick_answer) <> ''),
  anchor           text not null check (btrim(anchor) <> ''),
  intro            text[] not null default '{}',
  -- sections: [{ "heading": text, "paragraphs": text[] }, ...]
  sections         jsonb not null default '[]',
  sort_order       integer not null default 0,
  updated_at       timestamptz not null default now()
);

create table public.seo_resource_spokes (
  pillar_slug      text not null references public.seo_resource_pillars(slug) on delete cascade,
  slug             text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null check (btrim(title) <> ''),
  meta_description text not null check (char_length(meta_description) <= 160),
  quick_answer     text not null check (btrim(quick_answer) <> ''),
  anchor           text not null check (btrim(anchor) <> ''),
  date_published   date not null default current_date,
  sections         jsonb not null default '[]',
  sort_order       integer not null default 0,
  updated_at       timestamptz not null default now(),
  primary key (pillar_slug, slug)
);

alter table public.seo_page_meta enable row level security;
alter table public.seo_faqs enable row level security;
alter table public.seo_resource_pillars enable row level security;
alter table public.seo_resource_spokes enable row level security;

-- All access goes through RPCs (reads included, matching the claims/facilities
-- convention) — no direct table grants to anon/authenticated, no RLS policies.
revoke all on public.seo_page_meta from public, anon, authenticated;
revoke all on public.seo_faqs from public, anon, authenticated;
revoke all on public.seo_resource_pillars from public, anon, authenticated;
revoke all on public.seo_resource_spokes from public, anon, authenticated;
grant all on public.seo_page_meta to service_role;
grant all on public.seo_faqs to service_role;
grant all on public.seo_resource_pillars to service_role;
grant all on public.seo_resource_spokes to service_role;

-- ── Read RPCs — public, no auth required ────────────────────────────────────

create or replace function public.get_seo_page_meta(p_path text)
returns table (title text, description text)
language sql
stable
security definer
set search_path to ''
as $function$
  select m.title, m.description
  from public.seo_page_meta m
  where m.path = p_path;
$function$;

create or replace function public.list_seo_faqs(p_group text)
returns table (id uuid, question text, answer text, sort_order integer)
language sql
stable
security definer
set search_path to ''
as $function$
  select f.id, f.question, f.answer, f.sort_order
  from public.seo_faqs f
  where f.page_group = p_group
  order by f.sort_order asc, f.id asc;
$function$;

create or replace function public.list_seo_pillars()
returns table (
  slug text, title text, meta_description text, quick_answer text,
  anchor text, intro text[], sections jsonb, sort_order integer, updated_at timestamptz
)
language sql
stable
security definer
set search_path to ''
as $function$
  select p.slug, p.title, p.meta_description, p.quick_answer,
         p.anchor, p.intro, p.sections, p.sort_order, p.updated_at
  from public.seo_resource_pillars p
  order by p.sort_order asc, p.slug asc;
$function$;

-- p_pillar_slug = null returns every spoke across every pillar (build-time
-- generateStaticParams + the /resources/sitemap.xml enumeration).
create or replace function public.list_seo_spokes(p_pillar_slug text default null)
returns table (
  pillar_slug text, slug text, title text, meta_description text, quick_answer text,
  anchor text, date_published date, sections jsonb, sort_order integer, updated_at timestamptz
)
language sql
stable
security definer
set search_path to ''
as $function$
  select s.pillar_slug, s.slug, s.title, s.meta_description, s.quick_answer,
         s.anchor, s.date_published, s.sections, s.sort_order, s.updated_at
  from public.seo_resource_spokes s
  where p_pillar_slug is null or s.pillar_slug = p_pillar_slug
  order by s.pillar_slug asc, s.sort_order asc, s.slug asc;
$function$;

revoke execute on function public.get_seo_page_meta(text) from public;
revoke execute on function public.list_seo_faqs(text) from public;
revoke execute on function public.list_seo_pillars() from public;
revoke execute on function public.list_seo_spokes(text) from public;
grant execute on function public.get_seo_page_meta(text) to anon, authenticated, service_role;
grant execute on function public.list_seo_faqs(text) to anon, authenticated, service_role;
grant execute on function public.list_seo_pillars() to anon, authenticated, service_role;
grant execute on function public.list_seo_spokes(text) to anon, authenticated, service_role;

-- ── Write RPCs — operator-only ──────────────────────────────────────────────

create or replace function public.upsert_seo_page_meta(
  p_path text,
  p_title text,
  p_description text
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  if p_path is null or btrim(p_path) = '' or left(btrim(p_path), 1) <> '/' then
    raise exception 'Path must be a leading-slash path, e.g. "/facilities".';
  end if;

  insert into public.seo_page_meta (path, title, description, updated_at)
  values (
    btrim(p_path),
    nullif(btrim(coalesce(p_title, '')), ''),
    nullif(btrim(coalesce(p_description, '')), ''),
    now()
  )
  on conflict (path) do update
    set title = excluded.title,
        description = excluded.description,
        updated_at = now();
end;
$function$;

create or replace function public.delete_seo_page_meta(p_path text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  delete from public.seo_page_meta where path = p_path;
end;
$function$;

-- p_id null inserts a new FAQ; a real id updates it in place. Returns the id.
create or replace function public.upsert_seo_faq(
  p_group text,
  p_question text,
  p_answer text,
  p_sort_order integer default 0,
  p_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_id uuid;
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  if p_group not in ('home', 'facilities') then
    raise exception 'Unknown FAQ group "%".', p_group;
  end if;
  if btrim(coalesce(p_question, '')) = '' then
    raise exception 'Question is required.';
  end if;
  if btrim(coalesce(p_answer, '')) = '' then
    raise exception 'Answer is required.';
  end if;

  if p_id is not null and exists (select 1 from public.seo_faqs where id = p_id) then
    update public.seo_faqs
       set page_group = p_group,
           question = btrim(p_question),
           answer = btrim(p_answer),
           sort_order = p_sort_order,
           updated_at = now()
     where id = p_id;
    v_id := p_id;
  else
    insert into public.seo_faqs (page_group, question, answer, sort_order, updated_at)
    values (p_group, btrim(p_question), btrim(p_answer), p_sort_order, now())
    returning id into v_id;
  end if;

  return v_id;
end;
$function$;

create or replace function public.delete_seo_faq(p_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  delete from public.seo_faqs where id = p_id;
end;
$function$;

create or replace function public.upsert_seo_pillar(
  p_slug text,
  p_title text,
  p_meta_description text,
  p_quick_answer text,
  p_anchor text,
  p_intro text[],
  p_sections jsonb,
  p_sort_order integer default 0
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Slug must be lowercase-kebab-case, e.g. "pickup-soccer".';
  end if;
  if btrim(coalesce(p_title, '')) = '' then
    raise exception 'Title is required.';
  end if;
  if char_length(coalesce(p_meta_description, '')) = 0
     or char_length(p_meta_description) > 160 then
    raise exception 'Meta description must be 1–160 characters.';
  end if;
  if btrim(coalesce(p_quick_answer, '')) = '' then
    raise exception 'Quick answer is required.';
  end if;

  insert into public.seo_resource_pillars
    (slug, title, meta_description, quick_answer, anchor, intro, sections, sort_order, updated_at)
  values
    (p_slug, btrim(p_title), p_meta_description, btrim(p_quick_answer),
     coalesce(nullif(btrim(p_anchor), ''), btrim(p_title)),
     coalesce(p_intro, '{}'), coalesce(p_sections, '[]'), p_sort_order, now())
  on conflict (slug) do update
    set title = excluded.title,
        meta_description = excluded.meta_description,
        quick_answer = excluded.quick_answer,
        anchor = excluded.anchor,
        intro = excluded.intro,
        sections = excluded.sections,
        sort_order = excluded.sort_order,
        updated_at = now();
end;
$function$;

create or replace function public.delete_seo_pillar(p_slug text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  -- Spokes cascade with the pillar (on delete cascade).
  delete from public.seo_resource_pillars where slug = p_slug;
end;
$function$;

create or replace function public.upsert_seo_spoke(
  p_pillar_slug text,
  p_slug text,
  p_title text,
  p_meta_description text,
  p_quick_answer text,
  p_anchor text,
  p_sections jsonb,
  p_date_published date default current_date,
  p_sort_order integer default 0
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  if not exists (select 1 from public.seo_resource_pillars where slug = p_pillar_slug) then
    raise exception 'Pillar "%" does not exist — create it first.', p_pillar_slug;
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Slug must be lowercase-kebab-case, e.g. "what-to-bring".';
  end if;
  if btrim(coalesce(p_title, '')) = '' then
    raise exception 'Title is required.';
  end if;
  if char_length(coalesce(p_meta_description, '')) = 0
     or char_length(p_meta_description) > 160 then
    raise exception 'Meta description must be 1–160 characters.';
  end if;
  if btrim(coalesce(p_quick_answer, '')) = '' then
    raise exception 'Quick answer is required.';
  end if;

  insert into public.seo_resource_spokes
    (pillar_slug, slug, title, meta_description, quick_answer, anchor,
     date_published, sections, sort_order, updated_at)
  values
    (p_pillar_slug, p_slug, btrim(p_title), p_meta_description, btrim(p_quick_answer),
     coalesce(nullif(btrim(p_anchor), ''), btrim(p_title)),
     coalesce(p_date_published, current_date), coalesce(p_sections, '[]'), p_sort_order, now())
  on conflict (pillar_slug, slug) do update
    set title = excluded.title,
        meta_description = excluded.meta_description,
        quick_answer = excluded.quick_answer,
        anchor = excluded.anchor,
        sections = excluded.sections,
        sort_order = excluded.sort_order,
        updated_at = now();
end;
$function$;

create or replace function public.delete_seo_spoke(p_pillar_slug text, p_slug text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can edit SEO content.';
  end if;
  delete from public.seo_resource_spokes
   where pillar_slug = p_pillar_slug and slug = p_slug;
end;
$function$;

revoke execute on function public.upsert_seo_page_meta(text, text, text) from public, anon;
revoke execute on function public.delete_seo_page_meta(text) from public, anon;
revoke execute on function public.upsert_seo_faq(text, text, text, integer, uuid) from public, anon;
revoke execute on function public.delete_seo_faq(uuid) from public, anon;
revoke execute on function public.upsert_seo_pillar(text, text, text, text, text, text[], jsonb, integer) from public, anon;
revoke execute on function public.delete_seo_pillar(text) from public, anon;
revoke execute on function public.upsert_seo_spoke(text, text, text, text, text, text, jsonb, date, integer) from public, anon;
revoke execute on function public.delete_seo_spoke(text, text) from public, anon;

grant execute on function public.upsert_seo_page_meta(text, text, text) to authenticated, service_role;
grant execute on function public.delete_seo_page_meta(text) to authenticated, service_role;
grant execute on function public.upsert_seo_faq(text, text, text, integer, uuid) to authenticated, service_role;
grant execute on function public.delete_seo_faq(uuid) to authenticated, service_role;
grant execute on function public.upsert_seo_pillar(text, text, text, text, text, text[], jsonb, integer) to authenticated, service_role;
grant execute on function public.delete_seo_pillar(text) to authenticated, service_role;
grant execute on function public.upsert_seo_spoke(text, text, text, text, text, text, jsonb, date, integer) to authenticated, service_role;
grant execute on function public.delete_seo_spoke(text, text) to authenticated, service_role;
