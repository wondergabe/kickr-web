-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).

-- supabase/pending/20260721120000_facilities_directory_columns.sql
-- Directory metadata for the facilities table (Slice 1).
-- Additive + nullable/defaulted -> safe for the iOS app's existing reads.

alter table public.facilities
  add column if not exists zip           text,
  add column if not exists facility_type text,     -- 'indoor_soccer' | 'futsal' | 'multi' | 'rec_center'
  add column if not exists tier          smallint, -- 1 dedicated | 2 rec center
  add column if not exists offerings     jsonb,    -- e.g. ["turf field","5v5 leagues"]
  add column if not exists source        text,     -- provenance, e.g. 'municipal-sweep-2026-07'
  add column if not exists verified      boolean not null default false;
