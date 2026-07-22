-- PENDING PROD migration — applied to kickr-test only (dress rehearsal).
-- Reaches prod ONLY after founder approval, recorded as a dated migration in the
-- iOS repo's Game Finded/supabase/migrations/ (the single migration home).
--
-- facility_seed_leads: the outbound prospecting list produced by the Colorado
-- indoor-soccer facility crawl (supabase/seed/kickr_co_facilities.json — 77 rows).
-- Deliberately its own table, distinct from:
--   • public.facilities   — live/draft venues the app books slots against.
--   • public.venue_leads  — INBOUND, self-submitted contact-form leads (email
--                           required, narrow contact shape).
-- These are researched OUTBOUND prospects (many tier-2 / probable / unverified)
-- to be vetted and, once confirmed, promoted into public.facilities (see
-- promoted_facility_id). Internal/admin data — never exposed to anon or ordinary
-- authenticated users. Read/update gated to is_admin(), mirroring venue_leads.

-- ── Table ────────────────────────────────────────────────────────────────────

create table public.facility_seed_leads (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique,          -- kebab name-city; the crawl's natural key
  name                 text not null,
  aka                  text[] not null default '{}',
  tier                 smallint not null check (tier in (1, 2)),
  facility_type        text not null,
  address              text,
  city                 text not null,
  county               text,
  state                text not null default 'CO' check (state = 'CO'),
  postal_code          text,
  latitude             double precision,
  longitude            double precision,
  phone                text,
  email                text,
  website              text,
  booking_url          text,
  social               jsonb,
  sports_offered       text[] not null default '{}',
  has_indoor_soccer    boolean not null,
  has_futsal           boolean,
  indoor_field_count   integer,
  surface_types        text[] not null default '{}',
  programs             text[] not null default '{}',
  hours_notes          text,
  pricing_notes        text,
  amenities            text[] not null default '{}',
  source_urls          text[] not null check (cardinality(source_urls) > 0),
  confidence           double precision check (confidence >= 0 and confidence <= 1),
  verification_status  text check (
                         verification_status in ('verified', 'probable', 'unverified', 'possibly_closed')
                       ),
  last_checked         date,
  notes                text,
  promoted_facility_id uuid references public.facilities(id) on delete set null,
  created_at           timestamptz not null default now()
);

create index facility_seed_leads_tier_idx    on public.facility_seed_leads (tier);
create index facility_seed_leads_city_idx    on public.facility_seed_leads (city);
create index facility_seed_leads_status_idx  on public.facility_seed_leads (verification_status);

-- ── RLS (mirror venue_leads: admin-only read/update; nobody else sees leads) ──

alter table public.facility_seed_leads enable row level security;

-- Internal admin data. anon touches nothing; authenticated may only SELECT and
-- only through the is_admin() policy below. The seed load runs as service_role
-- (SQL editor / execute_sql), which bypasses RLS — no insert grant is needed.
revoke all on public.facility_seed_leads from public, anon;
grant select on public.facility_seed_leads to authenticated;
grant all on public.facility_seed_leads to service_role;

create policy "admins read facility seed leads" on public.facility_seed_leads
  for select to authenticated
  using (public.is_admin());

create policy "admins update facility seed leads" on public.facility_seed_leads
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
