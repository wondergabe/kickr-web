-- kickr-test baseline schema
-- =================================================================================
-- This is a faithful, verified snapshot of the PROD `public` schema (project
-- xrduhifwueagtlwibhme) as of 2026-07-18. It exists because prod's core tables were
-- created directly in the dashboard BEFORE migration #1, so they live in no migration
-- file — this baseline is the only version-controlled record of that base schema.
--
-- It equals `base schema + all 16 migrations` combined, i.e. it reproduces the FULL
-- current prod public schema in one shot. It is used to (re)build the free `kickr-test`
-- Supabase project (ref drcysaebqkelijbpxtln) that the TDD suite runs against.
--
-- Provenance: reconstructed from prod's catalog via pg_get_functiondef/triggerdef/etc.,
-- then proven byte-identical to prod with a per-category md5 fingerprint diff (columns,
-- constraints, indexes, 31 functions, 5 triggers, event trigger, 47 policies, RLS flags,
-- enum, table+function grants). Both projects run PostgreSQL 17.6.
--
-- NOT a linked migration. Prod's canonical migrations stay in Game Finded/supabase/.
-- Apply order matters (types → tables → constraints → fns → triggers → rls → policies).
-- =================================================================================

SET search_path TO public, extensions;

-- ============ extensions ============
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- ============ types ============
CREATE TYPE public.facility_status AS ENUM ('draft', 'active', 'archived');

-- ============ tables ============
CREATE TABLE public.app_settings (
  key text NOT NULL,
  bool_value boolean,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.availability_rules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  field_id uuid NOT NULL,
  weekday integer NOT NULL,
  start_minute integer NOT NULL,
  end_minute integer NOT NULL,
  slot_minutes integer NOT NULL DEFAULT 90,
  price double precision,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.facilities (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  address text,
  city text,
  latitude double precision,
  longitude double precision,
  contact_phone text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  photo_url text,
  timezone text NOT NULL DEFAULT 'America/Denver'::text,
  status facility_status NOT NULL DEFAULT 'draft'::facility_status
);
CREATE TABLE public.facility_managers (
  facility_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  role text NOT NULL DEFAULT 'manager'::text
);
CREATE TABLE public.field_blackouts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  field_id uuid NOT NULL,
  starts_at timestamp with time zone NOT NULL,
  ends_at timestamp with time zone NOT NULL,
  reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.fields (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL,
  name text NOT NULL,
  size text NOT NULL,
  surface text,
  default_price double precision NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.game_stats (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL,
  player_id uuid NOT NULL,
  goals integer NOT NULL DEFAULT 0,
  assists integer NOT NULL DEFAULT 0,
  result text,
  self_rating integer,
  clean_sheet boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.host_applications (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'pending'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  reviewed_at timestamp with time zone,
  reviewed_by uuid
);
CREATE TABLE public.host_ratings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL,
  rater_id uuid NOT NULL,
  match_id uuid NOT NULL,
  stars integer NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.matches (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL,
  host_id uuid NOT NULL,
  skill_level text NOT NULL,
  gender_mix text NOT NULL,
  player_cap integer NOT NULL,
  status text NOT NULL DEFAULT 'open'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  min_players integer NOT NULL DEFAULT 0,
  description text,
  cancellation_reason text,
  price_per_player integer
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL,
  player_id uuid NOT NULL,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'usd'::text,
  status text NOT NULL DEFAULT 'pending'::text,
  stripe_payment_intent_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  refunded_cents integer NOT NULL DEFAULT 0,
  refunded_at timestamp with time zone,
  stripe_refund_id text,
  refund_status text,
  refund_error text,
  failed_at timestamp with time zone,
  disputed_at timestamp with time zone
);
CREATE TABLE public.profiles (
  id uuid NOT NULL,
  display_name text,
  skill_level text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_host boolean NOT NULL DEFAULT false,
  preferred_position text,
  avatar_url text,
  host_rating numeric,
  host_rating_count integer NOT NULL DEFAULT 0,
  is_admin boolean NOT NULL DEFAULT false,
  hosted_games_count integer NOT NULL DEFAULT 0
);
CREATE TABLE public.reservations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL,
  player_id uuid NOT NULL,
  payment_status text NOT NULL DEFAULT 'free'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'confirmed'::text,
  "position" text NOT NULL DEFAULT 'any'::text,
  note text
);
CREATE TABLE public.slots (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  facility_id uuid NOT NULL,
  start_time timestamp with time zone NOT NULL,
  end_time timestamp with time zone NOT NULL,
  field_size text NOT NULL,
  base_price double precision NOT NULL,
  status text NOT NULL DEFAULT 'open'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  field_id uuid
);
CREATE TABLE public.venue_leads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  facility_name text NOT NULL,
  contact_name text,
  email text NOT NULL,
  phone text,
  city text,
  message text,
  status text NOT NULL DEFAULT 'new'::text,
  source text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- ============ primary/unique/check constraints ============
ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_pkey PRIMARY KEY (key);
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_end_minute_check CHECK (((end_minute >= 1) AND (end_minute <= 1440)));
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_slot_minutes_check CHECK ((slot_minutes > 0));
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_start_minute_check CHECK (((start_minute >= 0) AND (start_minute <= 1439)));
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_weekday_check CHECK (((weekday >= 0) AND (weekday <= 6)));
ALTER TABLE public.facilities ADD CONSTRAINT facilities_pkey PRIMARY KEY (id);
ALTER TABLE public.facility_managers ADD CONSTRAINT facility_managers_pkey PRIMARY KEY (facility_id, user_id);
ALTER TABLE public.facility_managers ADD CONSTRAINT facility_managers_role_check CHECK ((role = ANY (ARRAY['manager'::text, 'host'::text])));
ALTER TABLE public.field_blackouts ADD CONSTRAINT field_blackouts_check CHECK ((ends_at > starts_at));
ALTER TABLE public.field_blackouts ADD CONSTRAINT field_blackouts_pkey PRIMARY KEY (id);
ALTER TABLE public.fields ADD CONSTRAINT fields_pkey PRIMARY KEY (id);
ALTER TABLE public.game_stats ADD CONSTRAINT game_stats_match_id_player_id_key UNIQUE (match_id, player_id);
ALTER TABLE public.game_stats ADD CONSTRAINT game_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.host_applications ADD CONSTRAINT host_applications_pkey PRIMARY KEY (id);
ALTER TABLE public.host_applications ADD CONSTRAINT host_applications_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_match_id_rater_id_key UNIQUE (match_id, rater_id);
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_pkey PRIMARY KEY (id);
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_stars_check CHECK (((stars >= 1) AND (stars <= 5)));
ALTER TABLE public.matches ADD CONSTRAINT matches_pkey PRIMARY KEY (id);
ALTER TABLE public.matches ADD CONSTRAINT matches_player_cap_check CHECK ((player_cap > 0));
ALTER TABLE public.matches ADD CONSTRAINT matches_price_per_player_check CHECK (((price_per_player IS NULL) OR (price_per_player >= 0)));
ALTER TABLE public.matches ADD CONSTRAINT matches_slot_id_key UNIQUE (slot_id);
ALTER TABLE public.payments ADD CONSTRAINT payments_amount_cents_check CHECK ((amount_cents >= 0));
ALTER TABLE public.payments ADD CONSTRAINT payments_pkey PRIMARY KEY (id);
ALTER TABLE public.payments ADD CONSTRAINT payments_refund_status_check CHECK ((refund_status = ANY (ARRAY['refunded'::text, 'failed'::text])));
ALTER TABLE public.payments ADD CONSTRAINT payments_refunded_cents_check CHECK ((refunded_cents >= 0));
ALTER TABLE public.payments ADD CONSTRAINT payments_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'succeeded'::text, 'failed'::text])));
ALTER TABLE public.payments ADD CONSTRAINT payments_stripe_payment_intent_id_key UNIQUE (stripe_payment_intent_id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.reservations ADD CONSTRAINT reservations_match_id_player_id_key UNIQUE (match_id, player_id);
ALTER TABLE public.reservations ADD CONSTRAINT reservations_pkey PRIMARY KEY (id);
ALTER TABLE public.slots ADD CONSTRAINT slots_pkey PRIMARY KEY (id);
ALTER TABLE public.venue_leads ADD CONSTRAINT venue_leads_pkey PRIMARY KEY (id);
ALTER TABLE public.venue_leads ADD CONSTRAINT venue_leads_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'converted'::text, 'declined'::text])));

-- ============ foreign keys ============
ALTER TABLE public.availability_rules ADD CONSTRAINT availability_rules_field_id_fkey FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE;
ALTER TABLE public.facility_managers ADD CONSTRAINT facility_managers_facility_id_fkey FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE public.facility_managers ADD CONSTRAINT facility_managers_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.field_blackouts ADD CONSTRAINT field_blackouts_field_id_fkey FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE;
ALTER TABLE public.fields ADD CONSTRAINT fields_facility_id_fkey FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE public.game_stats ADD CONSTRAINT game_stats_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE public.game_stats ADD CONSTRAINT game_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.host_applications ADD CONSTRAINT host_applications_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);
ALTER TABLE public.host_applications ADD CONSTRAINT host_applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE public.host_ratings ADD CONSTRAINT host_ratings_rater_id_fkey FOREIGN KEY (rater_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.matches ADD CONSTRAINT matches_host_id_fkey FOREIGN KEY (host_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.matches ADD CONSTRAINT matches_slot_id_fkey FOREIGN KEY (slot_id) REFERENCES slots(id) ON DELETE CASCADE;
ALTER TABLE public.payments ADD CONSTRAINT payments_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE public.payments ADD CONSTRAINT payments_player_id_fkey FOREIGN KEY (player_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE public.reservations ADD CONSTRAINT reservations_player_id_fkey FOREIGN KEY (player_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.slots ADD CONSTRAINT slots_facility_id_fkey FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE;
ALTER TABLE public.slots ADD CONSTRAINT slots_field_id_fkey FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE;

-- ============ indexes ============
CREATE INDEX payments_match_idx ON public.payments USING btree (match_id);
CREATE INDEX payments_match_status_idx ON public.payments USING btree (match_id, status);
CREATE INDEX payments_player_idx ON public.payments USING btree (player_id);
CREATE INDEX reservations_match_idx ON public.reservations USING btree (match_id);
CREATE INDEX slots_field_start_idx ON public.slots USING btree (field_id, start_time);
CREATE INDEX slots_open_start_idx ON public.slots USING btree (status, start_time);
CREATE INDEX venue_leads_created_idx ON public.venue_leads USING btree (created_at DESC);
CREATE UNIQUE INDEX host_applications_one_pending ON public.host_applications USING btree (user_id) WHERE (status = 'pending'::text);

-- ============ functions ============
CREATE OR REPLACE FUNCTION public.admin_add_manager(p_email text, p_facility_id uuid, p_role text DEFAULT 'manager'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    uid uuid;
begin
    if not public.is_admin() then
        raise exception 'Not authorized';
    end if;
    if p_role not in ('manager', 'host') then
        raise exception 'Invalid role: %', p_role;
    end if;
    select id into uid from auth.users where lower(email) = lower(p_email);
    if uid is null then
        raise exception 'No user with that email';
    end if;
    insert into public.facility_managers (facility_id, user_id, role)
    values (p_facility_id, uid, p_role)
    on conflict (facility_id, user_id) do update set role = excluded.role;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_create_facility(p_name text, p_city text, p_address text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare fid uuid;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  insert into public.facilities (name, city, address) values (p_name, p_city, p_address) returning id into fid;
  return fid;
end; $function$
;

CREATE OR REPLACE FUNCTION public.admin_review_host_application(p_application_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  select user_id into uid from public.host_applications where id = p_application_id;
  if uid is null then raise exception 'Application not found'; end if;
  update public.host_applications
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_at = now(), reviewed_by = auth.uid()
   where id = p_application_id;
  if p_approve then
    update public.profiles set is_host = true where id = uid;
  end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.admin_set_host(p_email text, p_value boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid;
begin
  if not public.is_admin() then raise exception 'Not authorized'; end if;
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then raise exception 'No user with that email'; end if;
  update public.profiles set is_host = p_value where id = uid;
end; $function$
;

CREATE OR REPLACE FUNCTION public.assert_can_manage_facility(p_facility_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then
        raise exception 'Not authenticated.';
    end if;

    if not exists (
        select 1 from public.facility_managers fm
        where fm.facility_id = p_facility_id
          and fm.user_id = v_uid
          and fm.role = 'manager'
    ) and not exists (
        select 1 from public.profiles pr
        where pr.id = v_uid and pr.is_admin is true
    ) then
        raise exception 'Not authorized: you must manage this facility (or be an admin).';
    end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.assign_reservation_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cap int; confirmed int;
begin
  select player_cap into cap from public.matches where id = new.match_id for update;
  if cap is null then raise exception 'Match not found'; end if;
  select count(*) into confirmed from public.reservations
    where match_id = new.match_id and status = 'confirmed';
  new.status := case when confirmed < cap then 'confirmed' else 'waitlist' end;
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.can_manage_facility(p_facility_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select exists (
        select 1 from public.facility_managers fm
        where fm.facility_id = p_facility_id
          and fm.user_id = auth.uid()
          and fm.role = 'manager'
    ) or exists (
        select 1 from public.profiles pr
        where pr.id = auth.uid() and pr.is_admin is true
    );
$function$
;

CREATE OR REPLACE FUNCTION public.can_manage_field(p_field_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select public.can_manage_facility(
        (select facility_id from public.fields where id = p_field_id)
    );
$function$
;

CREATE OR REPLACE FUNCTION public.cancel_match_cleanup(p_match_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_slot uuid;
begin
    select slot_id into v_slot from public.matches where id = p_match_id;

    update public.matches
       set status = 'cancelled',
           cancellation_reason = p_reason
     where id = p_match_id;

    if v_slot is not null then
        update public.slots set status = 'open' where id = v_slot;
    end if;

    delete from public.reservations where match_id = p_match_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.create_facility_full(payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_uid         uuid := auth.uid();
    v_name        text;
    v_address     text;
    v_city        text;
    v_phone       text;
    v_photo       text;
    v_lat         double precision;
    v_lng         double precision;
    v_facility_id uuid;
    v_field       jsonb;
    v_field_id    uuid;
    v_rule        jsonb;
    v_n           integer := 0;   -- field ordinal, for clear error messages
begin
    if v_uid is null then
        raise exception 'Not authenticated.';
    end if;

    -- Required scalars.
    v_name    := nullif(trim(payload->>'name'), '');
    v_address := nullif(trim(payload->>'address'), '');
    if v_name is null then
        raise exception 'Facility name is required.';
    end if;
    if v_address is null then
        raise exception 'Facility address is required.';
    end if;
    if payload->>'latitude' is null or payload->>'longitude' is null then
        raise exception 'Facility latitude and longitude are required.';
    end if;
    v_lat := (payload->>'latitude')::double precision;
    v_lng := (payload->>'longitude')::double precision;

    -- Optional scalars.
    v_city  := nullif(trim(payload->>'city'), '');
    v_phone := nullif(trim(payload->>'contact_phone'), '');
    v_photo := nullif(trim(payload->>'photo_url'), '');

    -- Need a non-empty fields array.
    if payload->'fields' is null
       or jsonb_typeof(payload->'fields') <> 'array'
       or jsonb_array_length(payload->'fields') < 1 then
        raise exception 'At least one field is required.';
    end if;

    -- Facility starts as a draft; it only reaches players via publish_facility.
    insert into public.facilities
        (name, address, city, latitude, longitude, contact_phone, photo_url, status)
    values
        (v_name, v_address, v_city, v_lat, v_lng, v_phone, v_photo, 'draft')
    returning id into v_facility_id;

    -- The creator becomes a manager of the facility.
    insert into public.facility_managers (user_id, facility_id)
    values (v_uid, v_facility_id);

    -- Fields, each with optional nested availability rules.
    for v_field in select * from jsonb_array_elements(payload->'fields')
    loop
        v_n := v_n + 1;

        if nullif(trim(v_field->>'size'), '') is null then
            raise exception 'Field %: size is required.', v_n;
        end if;
        if nullif(trim(v_field->>'surface'), '') is null then
            raise exception 'Field %: surface is required.', v_n;
        end if;
        if v_field->>'default_price' is null then
            raise exception 'Field %: default_price is required.', v_n;
        end if;

        insert into public.fields
            (facility_id, name, size, surface, default_price, is_active)
        values (
            v_facility_id,
            coalesce(nullif(trim(v_field->>'name'), ''), 'Field ' || v_n),
            v_field->>'size',
            v_field->>'surface',
            (v_field->>'default_price')::numeric,
            coalesce((v_field->>'is_active')::boolean, true)
        )
        returning id into v_field_id;

        if v_field->'rules' is not null and jsonb_typeof(v_field->'rules') = 'array' then
            for v_rule in select * from jsonb_array_elements(v_field->'rules')
            loop
                if v_rule->>'weekday'      is null
                   or v_rule->>'start_minute' is null
                   or v_rule->>'end_minute'   is null
                   or v_rule->>'slot_minutes' is null then
                    raise exception
                        'Field %: each availability rule needs weekday, start_minute, end_minute, slot_minutes.', v_n;
                end if;

                insert into public.availability_rules
                    (field_id, weekday, start_minute, end_minute, slot_minutes, price, active)
                values (
                    v_field_id,
                    (v_rule->>'weekday')::int,
                    (v_rule->>'start_minute')::int,
                    (v_rule->>'end_minute')::int,
                    (v_rule->>'slot_minutes')::int,
                    nullif(v_rule->>'price', '')::numeric,
                    coalesce((v_rule->>'active')::boolean, true)
                );
            end loop;
        end if;
    end loop;

    return v_facility_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.facility_dashboard(p_facility_id uuid)
 RETURNS TABLE(upcoming_open_slots integer, claimed_matches_upcoming integer, confirmed_players_7d integer, fill_rate_7d numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
    -- Manager-of-facility or admin. Reuses the shared guard.
    perform public.assert_can_manage_facility(p_facility_id);

    return query
    with recent_matches as (
        -- Non-cancelled matches at this facility that kicked off in the last 7 days.
        select m.id, m.player_cap
        from public.matches m
        join public.slots  s on s.id = m.slot_id
        where s.facility_id = p_facility_id
          and m.status <> 'cancelled'
          and s.start_time >= now() - interval '7 days'
          and s.start_time <  now()
    ),
    recent_confirmed as (
        select count(*)::int as cnt
        from public.reservations r
        join recent_matches rm on rm.id = r.match_id
        where r.status = 'confirmed'
    ),
    recent_capacity as (
        select coalesce(sum(rm.player_cap), 0)::numeric as cap
        from recent_matches rm
    )
    select
        (
            select count(*)::int
            from public.slots s
            where s.facility_id = p_facility_id
              and s.status = 'open'
              and s.start_time > now()
        ),
        (
            select count(*)::int
            from public.matches m
            join public.slots s on s.id = m.slot_id
            where s.facility_id = p_facility_id
              and m.status <> 'cancelled'
              and s.start_time > now()
        ),
        (select cnt from recent_confirmed),
        case
            when (select cap from recent_capacity) > 0
            then round((select cnt from recent_confirmed)::numeric
                       / (select cap from recent_capacity), 4)
            else 0
        end;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.facility_earnings_summary(p_facility_id uuid, p_period text)
 RETURNS TABLE(period_start timestamp with time zone, gross_cents bigint, refunded_cents bigint, games_run integer, players_served integer, recovered_offpeak_cents bigint, unsold_cents bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_tz    text;
    v_start timestamptz;
begin
    perform public.assert_can_manage_facility(p_facility_id);

    select f.timezone into v_tz
    from public.facilities f
    where f.id = p_facility_id;

    if v_tz is null then
        raise exception 'Facility % does not exist.', p_facility_id;
    end if;

    v_start := case p_period
        when 'week'    then now() - interval '1 week'
        when 'month'   then now() - interval '1 month'
        when 'quarter' then now() - interval '3 months'
        else null
    end;

    if v_start is null then
        raise exception 'Unknown period: % (expected week, month, or quarter).', p_period;
    end if;

    return query
    with win_slots as (
        select
            s.id                                                    as slot_id,
            s.base_price                                            as base_price,
            extract(dow  from (s.start_time at time zone v_tz))::int as dow,
            extract(hour from (s.start_time at time zone v_tz))::int as hour_start
        from public.slots s
        where s.facility_id = p_facility_id
          and s.start_time >= v_start
          and s.start_time <  now()
    ),
    live_match as (
        select ws.slot_id, m.id as match_id
        from win_slots ws
        join public.matches m on m.slot_id = ws.slot_id and m.status <> 'cancelled'
    ),
    slot_gross as (
        select
            ws.slot_id,
            coalesce(sum(p.amount_cents - p.refunded_cents), 0)::bigint as net_cents,
            coalesce(sum(p.refunded_cents), 0)::bigint                  as refunded_cents
        from win_slots ws
        join public.matches m  on m.slot_id = ws.slot_id
        join public.payments p on p.match_id = m.id and p.status = 'succeeded'
        group by ws.slot_id
    ),
    slot_facts as (
        select
            ws.slot_id,
            coalesce(sg.net_cents, 0)      as net_cents,
            coalesce(sg.refunded_cents, 0) as refunded_cents,
            case when lm.match_id is null
                 then round(coalesce(ws.base_price, 0) * 100)::bigint
                 else 0::bigint end        as unsold_cents,
            public.is_peak_hour(ws.dow, ws.hour_start) as peak
        from win_slots ws
        left join live_match lm on lm.slot_id = ws.slot_id
        left join slot_gross sg on sg.slot_id = ws.slot_id
    )
    select
        v_start,
        coalesce(sum(sf.net_cents), 0)::bigint,
        coalesce(sum(sf.refunded_cents), 0)::bigint,
        (select count(distinct lm.match_id)::int from live_match lm),
        (
            select count(distinct r.player_id)::int
            from live_match lm
            join public.reservations r on r.match_id = lm.match_id and r.status = 'confirmed'
        ),
        coalesce(sum(sf.net_cents) filter (where not sf.peak), 0)::bigint,
        coalesce(sum(sf.unsold_cents), 0)::bigint
    from slot_facts sf;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.facility_id_from_object(object_name text)
 RETURNS uuid
 LANGUAGE sql
 IMMUTABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select (regexp_match(
        object_name,
        '^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})'
    ))[1]::uuid;
$function$
;

CREATE OR REPLACE FUNCTION public.facility_utilization(p_facility_id uuid, p_weeks integer DEFAULT 4)
 RETURNS TABLE(field_id uuid, field_name text, dow integer, hour_start integer, slot_count integer, claimed_count integer, filled_count integer, sellout_count integer, gross_cents bigint, unsold_cents bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_tz text;
begin
    perform public.assert_can_manage_facility(p_facility_id);

    select f.timezone into v_tz
    from public.facilities f
    where f.id = p_facility_id;

    if v_tz is null then
        raise exception 'Facility % does not exist.', p_facility_id;
    end if;

    return query
    with win_slots as (
        select
            s.id                                                    as slot_id,
            s.field_id                                              as field_id,
            f.name                                                  as field_name,
            s.base_price                                            as base_price,
            extract(dow  from (s.start_time at time zone v_tz))::int as dow,
            extract(hour from (s.start_time at time zone v_tz))::int as hour_start
        from public.slots s
        join public.fields f on f.id = s.field_id
        where s.facility_id = p_facility_id
          and s.start_time >= now() - make_interval(weeks => p_weeks)
          and s.start_time <  now()
    ),
    live_match as (
        select
            ws.slot_id,
            m.id                                                     as match_id,
            m.player_cap                                             as player_cap,
            m.min_players                                            as min_players,
            count(*) filter (where r.status = 'confirmed')::int      as confirmed_count
        from win_slots ws
        join public.matches m       on m.slot_id = ws.slot_id and m.status <> 'cancelled'
        left join public.reservations r on r.match_id = m.id
        group by ws.slot_id, m.id, m.player_cap, m.min_players
    ),
    slot_gross as (
        select
            ws.slot_id,
            coalesce(sum(p.amount_cents - p.refunded_cents), 0)::bigint as gross_cents
        from win_slots ws
        join public.matches m  on m.slot_id = ws.slot_id
        join public.payments p on p.match_id = m.id and p.status = 'succeeded'
        group by ws.slot_id
    ),
    slot_facts as (
        select
            ws.field_id,
            ws.field_name,
            ws.dow,
            ws.hour_start,
            (lm.match_id is not null)                                            as is_claimed,
            (lm.match_id is not null and lm.confirmed_count >= lm.min_players)   as is_filled,
            (lm.match_id is not null and lm.player_cap > 0
                and lm.confirmed_count = lm.player_cap)                          as is_sellout,
            coalesce(sg.gross_cents, 0)                                          as gross_cents,
            case
                when lm.match_id is null
                    then round(coalesce(ws.base_price, 0) * 100)::bigint
                else 0::bigint
            end                                                                  as unsold_cents
        from win_slots ws
        left join live_match lm on lm.slot_id = ws.slot_id
        left join slot_gross sg on sg.slot_id = ws.slot_id
    )
    select
        sf.field_id,
        sf.field_name,
        sf.dow,
        sf.hour_start,
        count(*)::int                              as slot_count,
        count(*) filter (where sf.is_claimed)::int as claimed_count,
        count(*) filter (where sf.is_filled)::int  as filled_count,
        count(*) filter (where sf.is_sellout)::int as sellout_count,
        coalesce(sum(sf.gross_cents), 0)::bigint   as gross_cents,
        coalesce(sum(sf.unsold_cents), 0)::bigint  as unsold_cents
    from slot_facts sf
    group by sf.field_id, sf.field_name, sf.dow, sf.hour_start;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.generate_slots(days_ahead integer DEFAULT 14)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare created int := 0; r record; d date; tz text; s_start timestamptz; s_end timestamptz; cur int;
begin
  for r in
    select ar.*, f.facility_id, f.size, f.default_price, fac.timezone
    from public.availability_rules ar
    join public.fields f on f.id = ar.field_id
    join public.facilities fac on fac.id = f.facility_id
    where ar.active
  loop
    tz := coalesce(r.timezone, 'America/Denver');
    for i in 0..days_ahead loop
      d := (now() at time zone tz)::date + i;
      if extract(dow from d)::int = r.weekday then
        cur := r.start_minute;
        while cur + r.slot_minutes <= r.end_minute loop
          s_start := (d + (cur || ' minutes')::interval) at time zone tz;
          s_end   := (d + ((cur + r.slot_minutes) || ' minutes')::interval) at time zone tz;
          if s_start > now()
             and not exists (select 1 from public.slots s where s.field_id = r.field_id and s.start_time = s_start)
             and not exists (select 1 from public.field_blackouts b
                             where b.field_id = r.field_id and b.starts_at < s_end and b.ends_at > s_start)
          then
            insert into public.slots (facility_id, field_id, start_time, end_time, field_size, base_price, status)
            values (r.facility_id, r.field_id, s_start, s_end, r.size, coalesce(r.price, r.default_price), 'open');
            created := created + 1;
          end if;
          cur := cur + r.slot_minutes;
        end loop;
      end if;
    end loop;
  end loop;
  return created;
end; $function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.host_match(p_slot_id uuid, p_skill_level text, p_gender_mix text, p_player_cap integer, p_min_players integer, p_description text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare new_match_id uuid; slot_status text;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_host) then
    raise exception 'Only approved hosts can create games';
  end if;
  select status into slot_status from public.slots where id = p_slot_id for update;
  if slot_status is null then raise exception 'Slot not found'; end if;
  if slot_status <> 'open' then raise exception 'Slot is no longer available'; end if;

  insert into public.matches (slot_id, host_id, skill_level, gender_mix, player_cap, min_players, description)
  values (p_slot_id, auth.uid(), p_skill_level, p_gender_mix, p_player_cap, p_min_players, p_description)
  returning id into new_match_id;

  update public.slots set status = 'claimed' where id = p_slot_id;
  insert into public.reservations (match_id, player_id) values (new_match_id, auth.uid());
  return new_match_id;
end; $function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select exists (
        select 1 from public.profiles pr
        where pr.id = auth.uid() and pr.is_admin is true
    );
$function$
;

CREATE OR REPLACE FUNCTION public.is_facility_manager(f_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select exists (
        select 1 from public.facility_managers m
        where m.facility_id = f_id
          and m.user_id = auth.uid()
          and m.role = 'manager'
    );
$function$
;

CREATE OR REPLACE FUNCTION public.is_peak_hour(dow integer, hour integer)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
    select case
        when dow between 1 and 5 then hour >= 18 and hour < 22
        when dow in (0, 6)       then hour >= 9  and hour < 17
        else false
    end;
$function$
;

CREATE OR REPLACE FUNCTION public.match_is_free(p_match_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select coalesce(s.base_price, 0) = 0
    from public.matches m
    join public.slots   s on s.id = m.slot_id
    where m.id = p_match_id;
$function$
;

CREATE OR REPLACE FUNCTION public.matches_below_minimum()
 RETURNS TABLE(match_id uuid, min_players integer, confirmed integer)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    select m.id,
           m.min_players,
           (select count(*)::int from public.reservations r
             where r.match_id = m.id and r.status = 'confirmed') as confirmed
    from public.matches m
    join public.slots   s on s.id = m.slot_id
    where m.status <> 'cancelled'
      and m.min_players > 0
      and s.start_time >  now()
      and s.start_time <= now() + interval '2 hours'
      and (select count(*) from public.reservations r
            where r.match_id = m.id and r.status = 'confirmed') < m.min_players;
$function$
;

CREATE OR REPLACE FUNCTION public.promote_from_waitlist()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cap int; confirmed int; next_id uuid;
begin
  if old.status <> 'confirmed' then return null; end if;
  select player_cap into cap from public.matches where id = old.match_id for update;
  select count(*) into confirmed from public.reservations
    where match_id = old.match_id and status = 'confirmed';
  if confirmed < cap then
    select id into next_id from public.reservations
      where match_id = old.match_id and status = 'waitlist'
      order by created_at asc limit 1;
    if next_id is not null then
      update public.reservations set status = 'confirmed' where id = next_id;
    end if;
  end if;
  return null;
end; $function$
;

CREATE OR REPLACE FUNCTION public.publish_facility(p_facility_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_address      text;
    v_lat          double precision;
    v_lng          double precision;
    v_active_fields integer;
    v_rule_count    integer;
begin
    -- Manager-of-facility or admin. Reuses the shared guard from the prior migration.
    perform public.assert_can_manage_facility(p_facility_id);

    select address, latitude, longitude
    into v_address, v_lat, v_lng
    from public.facilities
    where id = p_facility_id;

    if not found then
        raise exception 'Facility % does not exist.', p_facility_id;
    end if;

    if nullif(trim(coalesce(v_address, '')), '') is null or v_lat is null or v_lng is null then
        raise exception 'Cannot publish: facility must have an address and coordinates.';
    end if;

    select count(*) into v_active_fields
    from public.fields
    where facility_id = p_facility_id and is_active;

    if v_active_fields < 1 then
        raise exception 'Cannot publish: facility needs at least one active field.';
    end if;

    select count(*) into v_rule_count
    from public.availability_rules r
    join public.fields f on f.id = r.field_id
    where f.facility_id = p_facility_id;

    if v_rule_count < 1 then
        raise exception 'Cannot publish: facility needs at least one availability rule.';
    end if;

    update public.facilities set status = 'active' where id = p_facility_id;

    -- Reuse the canonical generator (same 14-day lookahead the app uses). It is
    -- driven by active rules across the caller's managed fields, not a single
    -- facility id, so it is intentionally NOT re-implemented here.
    perform public.generate_slots(14);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.recompute_hosted_games()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
    update public.profiles p
    set hosted_games_count = coalesce(c.cnt, 0)
    from (
        select m.host_id, count(*) as cnt
        from public.matches m
        join public.slots   s on s.id = m.slot_id
        where m.status <> 'cancelled'
          and s.end_time < now()
        group by m.host_id
    ) c
    where c.host_id = p.id;
$function$
;

CREATE OR REPLACE FUNCTION public.regenerate_slots(p_field_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_facility_id  uuid;
    v_size         text;
    v_default      numeric;
    v_created      integer := 0;
    v_day          timestamptz;
    v_start        timestamptz;
    v_end          timestamptz;
    v_cursor       integer;
    d              integer;
    r              record;
begin
    select facility_id, size, default_price
    into v_facility_id, v_size, v_default
    from public.fields
    where id = p_field_id;

    if not found then
        raise exception 'Field % does not exist.', p_field_id;
    end if;

    -- Caller must manage this field's facility (or be an admin).
    perform public.assert_can_manage_facility(v_facility_id);

    -- Purge only future, open, unbooked slots. Claimed/reserved and past slots stay.
    delete from public.slots s
    where s.field_id = p_field_id
      and s.start_time > now()
      and s.status = 'open'
      and not exists (
          select 1 from public.matches m
          where m.slot_id = s.id and m.status <> 'cancelled'
      )
      and not exists (
          select 1
          from public.reservations rr
          join public.matches mm on mm.id = rr.match_id
          where mm.slot_id = s.id
      );

    -- Rebuild from active rules over the next 14 days (day 0 = today).
    for r in
        select * from public.availability_rules
        where field_id = p_field_id and active
    loop
        for d in 0..13 loop
            v_day := date_trunc('day', now()) + make_interval(days => d);

            -- extract(dow) is 0=Sunday..6=Saturday, matching AvailabilityRule.weekday.
            if extract(dow from v_day)::int = r.weekday then
                v_cursor := r.start_minute;
                while v_cursor + r.slot_minutes <= r.end_minute loop
                    v_start := v_day + make_interval(mins => v_cursor);
                    v_end   := v_day + make_interval(mins => v_cursor + r.slot_minutes);
                    v_cursor := v_cursor + r.slot_minutes;

                    -- Future only.
                    if v_start <= now() then
                        continue;
                    end if;

                    -- Skip windows overlapping a blackout.
                    if exists (
                        select 1 from public.field_blackouts b
                        where b.field_id = p_field_id
                          and b.starts_at < v_end
                          and b.ends_at   > v_start
                    ) then
                        continue;
                    end if;

                    -- Don't duplicate a slot we intentionally kept (e.g. claimed).
                    if exists (
                        select 1 from public.slots s
                        where s.field_id = p_field_id and s.start_time = v_start
                    ) then
                        continue;
                    end if;

                    insert into public.slots
                        (facility_id, field_id, start_time, end_time, field_size, base_price, status)
                    values
                        (v_facility_id, p_field_id, v_start, v_end, v_size,
                         coalesce(r.price, v_default), 'open');

                    v_created := v_created + 1;
                end loop;
            end if;
        end loop;
    end loop;

    return v_created;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.submit_venue_lead(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_facility text := nullif(btrim(p->>'facility_name'), '');
    v_email    text := lower(nullif(btrim(p->>'email'), ''));
    v_id       uuid;
begin
    if v_facility is null then
        raise exception 'facility_name is required';
    end if;
    if v_email is null or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
        raise exception 'A valid email is required';
    end if;

    insert into public.venue_leads
        (facility_name, contact_name, email, phone, city, message, source)
    values (
        v_facility,
        nullif(btrim(p->>'contact_name'), ''),
        v_email,
        nullif(btrim(p->>'phone'), ''),
        nullif(btrim(p->>'city'), ''),
        nullif(btrim(p->>'message'), ''),
        nullif(btrim(p->>'source'), '')
    )
    returning id into v_id;

    return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_host_rating()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare hid uuid := coalesce(new.host_id, old.host_id); avg_stars numeric; cnt int;
begin
  select avg(stars), count(*) into avg_stars, cnt from public.host_ratings where host_id = hid;
  update public.profiles set host_rating = avg_stars, host_rating_count = coalesce(cnt, 0) where id = hid;
  return null;
end; $function$
;

CREATE OR REPLACE FUNCTION public.sync_match_fullness()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare mid uuid := coalesce(new.match_id, old.match_id); cap int; confirmed int;
begin
  select player_cap into cap from public.matches where id = mid;
  select count(*) into confirmed from public.reservations
    where match_id = mid and status = 'confirmed';
  update public.matches set status = case
    when status = 'cancelled' then 'cancelled'
    when confirmed >= cap then 'full' else 'open' end
  where id = mid;
  return null;
end; $function$
;

CREATE OR REPLACE FUNCTION public.update_slot_price(p_slot_id uuid, p_new_price numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
    v_facility_id uuid;
    v_status      text;
begin
    if p_new_price is null or p_new_price < 0 then
        raise exception 'Price must be zero or greater.';
    end if;

    select facility_id, status into v_facility_id, v_status
    from public.slots
    where id = p_slot_id;

    if not found then
        raise exception 'Slot % does not exist.', p_slot_id;
    end if;

    -- Caller must manage this slot's facility (or be an admin).
    perform public.assert_can_manage_facility(v_facility_id);

    if v_status <> 'open' then
        raise exception 'Cannot reprice a slot that is not open (status is %).', v_status;
    end if;

    if exists (
        select 1
        from public.reservations r
        join public.matches m on m.id = r.match_id
        where m.slot_id = p_slot_id
    ) then
        raise exception 'Cannot reprice a slot that already has reservations.';
    end if;

    if exists (
        select 1 from public.matches m
        where m.slot_id = p_slot_id and m.status <> 'cancelled'
    ) then
        raise exception 'Cannot reprice a slot with a claimed game.';
    end if;

    update public.slots set base_price = p_new_price where id = p_slot_id;
end;
$function$
;

-- ============ row triggers ============
CREATE TRIGGER host_ratings_sync AFTER INSERT OR DELETE OR UPDATE ON public.host_ratings FOR EACH ROW EXECUTE FUNCTION sync_host_rating();
CREATE TRIGGER reservations_assign_status BEFORE INSERT ON public.reservations FOR EACH ROW EXECUTE FUNCTION assign_reservation_status();
CREATE TRIGGER reservations_promote AFTER DELETE ON public.reservations FOR EACH ROW EXECUTE FUNCTION promote_from_waitlist();
CREATE TRIGGER reservations_sync_fullness AFTER INSERT OR DELETE ON public.reservations FOR EACH ROW EXECUTE FUNCTION sync_match_fullness();

-- ============ auth trigger (auto-create profile on signup) ============
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============ event trigger (auto-enable RLS on new public tables) ============
-- The other 6 event triggers on prod (pgrst_*, issue_pg_*) are Supabase platform
-- objects that already exist on every project — only this custom one is replicated.
CREATE EVENT TRIGGER ensure_rls ON ddl_command_end WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO') EXECUTE FUNCTION public.rls_auto_enable();

-- ============ enable RLS ============
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facility_managers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_blackouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.host_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.host_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_leads ENABLE ROW LEVEL SECURITY;

-- ============ policies ============
CREATE POLICY "admins write app settings" ON public.app_settings AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "app settings readable" ON public.app_settings AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Managers manage rules" ON public.availability_rules AS PERMISSIVE FOR ALL TO authenticated USING (is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = availability_rules.field_id)))) WITH CHECK (is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = availability_rules.field_id))));
CREATE POLICY "Rules readable by authenticated" ON public.availability_rules AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins manage rules" ON public.availability_rules AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "managers delete own rules" ON public.availability_rules AS PERMISSIVE FOR DELETE TO authenticated USING (can_manage_field(field_id));
CREATE POLICY "managers insert own rules" ON public.availability_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (can_manage_field(field_id));
CREATE POLICY "managers update own rules" ON public.availability_rules AS PERMISSIVE FOR UPDATE TO authenticated USING (can_manage_field(field_id)) WITH CHECK (can_manage_field(field_id));
CREATE POLICY "Facilities are viewable by authenticated users" ON public.facilities AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins manage facilities" ON public.facilities AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "managers update own facilities" ON public.facilities AS PERMISSIVE FOR UPDATE TO authenticated USING (can_manage_facility(id)) WITH CHECK (can_manage_facility(id));
CREATE POLICY "Managers read own membership" ON public.facility_managers AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = auth.uid()));
CREATE POLICY "Blackouts readable by authenticated" ON public.field_blackouts AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers manage blackouts" ON public.field_blackouts AS PERMISSIVE FOR ALL TO authenticated USING (is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = field_blackouts.field_id)))) WITH CHECK (is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = field_blackouts.field_id))));
CREATE POLICY "admins manage blackouts" ON public.field_blackouts AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "managers delete own blackouts" ON public.field_blackouts AS PERMISSIVE FOR DELETE TO authenticated USING (can_manage_field(field_id));
CREATE POLICY "managers insert own blackouts" ON public.field_blackouts AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (can_manage_field(field_id));
CREATE POLICY "managers update own blackouts" ON public.field_blackouts AS PERMISSIVE FOR UPDATE TO authenticated USING (can_manage_field(field_id)) WITH CHECK (can_manage_field(field_id));
CREATE POLICY "Fields readable by authenticated" ON public.fields AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers manage fields" ON public.fields AS PERMISSIVE FOR ALL TO authenticated USING (is_facility_manager(facility_id)) WITH CHECK (is_facility_manager(facility_id));
CREATE POLICY "admins manage fields" ON public.fields AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "managers update own fields" ON public.fields AS PERMISSIVE FOR UPDATE TO authenticated USING (can_manage_facility(facility_id)) WITH CHECK (can_manage_facility(facility_id));
CREATE POLICY "Players delete their own stats" ON public.game_stats AS PERMISSIVE FOR DELETE TO authenticated USING ((player_id = auth.uid()));
CREATE POLICY "Players insert their own stats" ON public.game_stats AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((player_id = auth.uid()));
CREATE POLICY "Players read their own stats" ON public.game_stats AS PERMISSIVE FOR SELECT TO authenticated USING ((player_id = auth.uid()));
CREATE POLICY "Players update their own stats" ON public.game_stats AS PERMISSIVE FOR UPDATE TO authenticated USING ((player_id = auth.uid()));
CREATE POLICY "Admins read all applications" ON public.host_applications AS PERMISSIVE FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "Applicants create their own" ON public.host_applications AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) AND (status = 'pending'::text)));
CREATE POLICY "Applicants read their own" ON public.host_applications AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = auth.uid()));
CREATE POLICY "Raters insert their own" ON public.host_ratings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((rater_id = auth.uid()));
CREATE POLICY "Raters update their own" ON public.host_ratings AS PERMISSIVE FOR UPDATE TO authenticated USING ((rater_id = auth.uid()));
CREATE POLICY "Ratings readable by authenticated" ON public.host_ratings AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Hosts can update their own match" ON public.matches AS PERMISSIVE FOR UPDATE TO authenticated USING ((host_id = auth.uid()));
CREATE POLICY "Matches are viewable by authenticated users" ON public.matches AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "players read own payments" ON public.payments AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = player_id));
CREATE POLICY "Profiles are viewable by authenticated users" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = id));
CREATE POLICY "Users can update their own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = id));
CREATE POLICY "Players can cancel their own RSVP" ON public.reservations AS PERMISSIVE FOR DELETE TO authenticated USING ((player_id = auth.uid()));
CREATE POLICY "Reservations are viewable by authenticated users" ON public.reservations AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "players insert own reservation (free games only)" ON public.reservations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((auth.uid() = player_id) AND match_is_free(match_id)));
CREATE POLICY "Managers manage slots" ON public.slots AS PERMISSIVE FOR ALL TO authenticated USING (((field_id IS NOT NULL) AND is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = slots.field_id))))) WITH CHECK (((field_id IS NOT NULL) AND is_facility_manager((SELECT fields.facility_id FROM fields WHERE (fields.id = slots.field_id)))));
CREATE POLICY "Slots are viewable by authenticated users" ON public.slots AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "admins manage slots" ON public.slots AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "managers update open unreserved slots" ON public.slots AS PERMISSIVE FOR UPDATE TO authenticated USING ((can_manage_facility(facility_id) AND (status = 'open'::text) AND (NOT (EXISTS (SELECT 1 FROM (reservations r JOIN matches m ON ((m.id = r.match_id))) WHERE (m.slot_id = slots.id)))))) WITH CHECK (can_manage_facility(facility_id));
CREATE POLICY "admins read venue leads" ON public.venue_leads AS PERMISSIVE FOR SELECT TO public USING (is_admin());
CREATE POLICY "admins update venue leads" ON public.venue_leads AS PERMISSIVE FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());

-- ============ grants ============
-- Blanket privileges to the Supabase roles (equivalent to prod's per-privilege grants;
-- RLS is the real gate). service_role also bypasses RLS.
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- Restrictive function exceptions (match prod exactly): these stay service_role-only /
-- exclude PUBLIC so a host/manager JWT cannot invoke them.
REVOKE EXECUTE ON FUNCTION public.cancel_match_cleanup(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.matches_below_minimum() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.submit_venue_lead(jsonb) FROM PUBLIC;
