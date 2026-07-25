-- Dress-rehearsed on kickr-test 2026-07-20. Founder-approved for prod
-- 2026-07-25 and applied by hand via the Supabase SQL editor; copy this file
-- verbatim into the iOS repo's Game Finded/supabase/migrations/ (the single
-- migration home) as the dated record.
--
-- Prod compatibility was checked before promotion: purely additive (no ALTER or
-- DROP of anything existing), prod already has portal_operators, and both
-- projects share the same facility_status enum (draft/active/archived) that
-- list_claimable_facilities filters on. Rollback = drop the table + the six
-- functions created here.
--
-- Facility claims: the manager self-onboarding gate.
-- A fresh signup has no portal access; they claim an existing facility, the
-- operator reviews, and approval inserts the facility_managers row — that row IS
-- the grant. Modeled on the host_applications flow (pending/approved/rejected +
-- admin_review_host_application), with the queue scoped to portal operators
-- rather than is_portal_admin (managers must never see other people's claims).

-- ── Table ────────────────────────────────────────────────────────────────────

create table public.facility_claims (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  facility_id   uuid not null references public.facilities(id) on delete cascade,
  claimant_name text not null,
  claimant_role text not null,
  contact_email text,
  contact_phone text,
  message       text,
  status        text not null default 'pending'
                  check (status in ('pending','approved','rejected')),
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid references auth.users(id),
  review_note   text
);

-- One live claim per user (mirrors host_applications_one_pending).
create unique index facility_claims_one_pending
  on public.facility_claims (user_id) where status = 'pending';

alter table public.facility_claims enable row level security;

-- Table privileges: anon touches nothing. All status changes go through the
-- review RPC — there is deliberately no UPDATE/DELETE *policy*, which is what
-- actually blocks them: with RLS on and no such policy, an UPDATE or DELETE by
-- `authenticated` matches zero rows.
--
-- Verified on prod 2026-07-25: the `grant select, insert ... to authenticated`
-- below is a no-op in practice. Supabase's default privileges already grant ALL
-- on new public-schema tables to `authenticated`, and `revoke ... from public,
-- anon` does not touch that grant — so this table shows the same
-- SELECT/INSERT/UPDATE/DELETE/TRUNCATE set as every other table in the project
-- (facilities, host_applications, payments, portal_operators all match). RLS
-- covers everything except TRUNCATE, which PostgREST never issues and which no
-- client can reach without a direct Postgres connection as that role. To make
-- the grants match the intent, a follow-up would need
-- `revoke all on public.facility_claims from authenticated;` BEFORE the grant.
revoke all on public.facility_claims from public, anon;
grant select, insert on public.facility_claims to authenticated;
grant all on public.facility_claims to service_role;

-- ── is_portal_operator — the queue's role gate ──────────────────────────────
-- Distinct from is_portal_admin: managers ARE portal admins but must never see
-- or review the claims queue. Callable like the other policy-guard functions
-- (fails closed to false for anon — no auth.uid(), no row).

create or replace function public.is_portal_operator()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.portal_operators po
    where po.user_id = auth.uid()
  );
$function$;

revoke execute on function public.is_portal_operator() from public;
grant execute on function public.is_portal_operator() to anon, authenticated, service_role;

-- ── RLS (mirror host_applications; queue read is operator-only) ─────────────

create policy "Claimants create their own" on public.facility_claims
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

create policy "Claimants read their own" on public.facility_claims
  for select to authenticated
  using (user_id = auth.uid());

create policy "Operators read all claims" on public.facility_claims
  for select to authenticated
  using (public.is_portal_operator());

-- ── RPCs ─────────────────────────────────────────────────────────────────────

-- Submit a pending claim for the signed-in user. Clear, user-facing messages on
-- every violation — the UI surfaces them verbatim.
create or replace function public.submit_facility_claim(
  p_facility_id uuid,
  p_name text,
  p_role text,
  p_email text,
  p_phone text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid      uuid := auth.uid();
  v_name     text := btrim(coalesce(p_name, ''));
  v_role     text := btrim(coalesce(p_role, ''));
  v_claim_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated.';
  end if;
  if v_name = '' then
    raise exception 'Your name is required.';
  end if;
  if v_role = '' then
    raise exception 'Your role is required.';
  end if;
  if not exists (select 1 from public.facilities f where f.id = p_facility_id) then
    raise exception 'Facility not found.';
  end if;
  if exists (
    select 1 from public.facility_managers fm
    where fm.facility_id = p_facility_id
      and fm.user_id = v_uid
      and fm.role = 'manager'
  ) then
    raise exception 'You already manage this facility.';
  end if;
  if exists (
    select 1 from public.facility_claims fc
    where fc.user_id = v_uid and fc.status = 'pending'
  ) then
    raise exception 'You already have a pending claim. Wait for it to be reviewed before submitting another.';
  end if;

  begin
    insert into public.facility_claims
      (user_id, facility_id, claimant_name, claimant_role, contact_email, contact_phone, message)
    values
      (v_uid, p_facility_id, v_name, v_role, p_email, p_phone, p_message)
    returning id into v_claim_id;
  exception when unique_violation then
    -- Race backstop: facility_claims_one_pending fired between check and insert.
    raise exception 'You already have a pending claim. Wait for it to be reviewed before submitting another.';
  end;

  return v_claim_id;
end;
$function$;

-- The caller's most-recent claim (or no rows), joined with the facility for the
-- "pending review" / "rejected, try again" UI states.
create or replace function public.my_facility_claim()
returns table (
  id            uuid,
  facility_id   uuid,
  facility_name text,
  facility_city text,
  user_id       uuid,
  claimant_name text,
  claimant_role text,
  contact_email text,
  contact_phone text,
  message       text,
  status        text,
  created_at    timestamptz,
  reviewed_at   timestamptz,
  review_note   text
)
language sql
stable
security definer
set search_path to ''
as $function$
  select fc.id, fc.facility_id, f.name, f.city, fc.user_id,
         fc.claimant_name, fc.claimant_role, fc.contact_email, fc.contact_phone,
         fc.message, fc.status, fc.created_at, fc.reviewed_at, fc.review_note
  from public.facility_claims fc
  join public.facilities f on f.id = fc.facility_id
  where fc.user_id = auth.uid()
  order by fc.created_at desc, fc.id desc
  limit 1;
$function$;

-- Operator-only review queue: every pending claim, oldest first.
create or replace function public.list_facility_claims()
returns table (
  id            uuid,
  facility_id   uuid,
  facility_name text,
  facility_city text,
  user_id       uuid,
  claimant_name text,
  claimant_role text,
  contact_email text,
  contact_phone text,
  message       text,
  status        text,
  created_at    timestamptz,
  reviewed_at   timestamptz,
  review_note   text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can view the claims queue.';
  end if;

  return query
  select fc.id, fc.facility_id, f.name, f.city, fc.user_id,
         fc.claimant_name, fc.claimant_role, fc.contact_email, fc.contact_phone,
         fc.message, fc.status, fc.created_at, fc.reviewed_at, fc.review_note
  from public.facility_claims fc
  join public.facilities f on f.id = fc.facility_id
  where fc.status = 'pending'
  order by fc.created_at asc, fc.id asc;
end;
$function$;

-- Operator-only: approve (grants the manager link) or reject a claim.
-- On approve the facility_managers insert is idempotent (on conflict do nothing)
-- so a grant that already landed (e.g. via admin_add_manager) never errors.
create or replace function public.review_facility_claim(
  p_claim_id uuid,
  p_approve boolean,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid   uuid := auth.uid();
  v_claim public.facility_claims%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated.';
  end if;
  if not public.is_portal_operator() then
    raise exception 'Not authorized: only the operator can review claims.';
  end if;

  select * into v_claim
  from public.facility_claims fc
  where fc.id = p_claim_id
  for update;

  if not found then
    raise exception 'Claim not found.';
  end if;
  if v_claim.status <> 'pending' then
    raise exception 'This claim has already been reviewed.';
  end if;

  update public.facility_claims fc
     set status      = case when p_approve then 'approved' else 'rejected' end,
         reviewed_at = now(),
         reviewed_by = v_uid,
         review_note = p_note
   where fc.id = p_claim_id;

  if p_approve then
    insert into public.facility_managers (facility_id, user_id, role)
    values (v_claim.facility_id, v_claim.user_id, 'manager')
    on conflict (facility_id, user_id) do nothing;
  end if;
end;
$function$;

-- Facilities a signed-in user could claim, with already_claimed = they manage it
-- already OR have a live (pending/approved) claim on it. Rejected claims don't
-- count — the user may try again.
create or replace function public.list_claimable_facilities(p_query text default null)
returns table (
  id              uuid,
  name            text,
  city            text,
  address         text,
  already_claimed boolean
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_uid   uuid := auth.uid();
  v_query text := nullif(btrim(coalesce(p_query, '')), '');
begin
  if v_uid is null then
    raise exception 'Not authenticated.';
  end if;

  return query
  select f.id, f.name, f.city, f.address,
         (
           exists (
             select 1 from public.facility_managers fm
             where fm.facility_id = f.id and fm.user_id = v_uid
           )
           or exists (
             select 1 from public.facility_claims fc
             where fc.facility_id = f.id
               and fc.user_id = v_uid
               and fc.status in ('pending','approved')
           )
         ) as already_claimed
  from public.facilities f
  where f.status <> 'archived'
    and (
      v_query is null
      or f.name ilike '%' || v_query || '%'
      or f.city ilike '%' || v_query || '%'
    )
  order by f.name asc, f.id asc;
end;
$function$;

-- ── Function privileges (2026-07-20 hardening conventions) ──────────────────
-- Login-required RPCs: no PUBLIC, no anon; authenticated + service_role only.
-- (They also fail closed internally — the revoke is defense in depth.)

revoke execute on function public.submit_facility_claim(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.submit_facility_claim(uuid, text, text, text, text, text) to authenticated, service_role;

revoke execute on function public.my_facility_claim() from public, anon;
grant execute on function public.my_facility_claim() to authenticated, service_role;

revoke execute on function public.list_facility_claims() from public, anon;
grant execute on function public.list_facility_claims() to authenticated, service_role;

revoke execute on function public.review_facility_claim(uuid, boolean, text) from public, anon;
grant execute on function public.review_facility_claim(uuid, boolean, text) to authenticated, service_role;

revoke execute on function public.list_claimable_facilities(text) from public, anon;
grant execute on function public.list_claimable_facilities(text) to authenticated, service_role;
