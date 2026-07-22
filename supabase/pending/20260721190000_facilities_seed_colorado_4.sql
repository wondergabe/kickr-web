-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Colorado sweep (deepen pass 4, final): Westridge Rec Center (Highlands Ranch) — indoor soccer/lacrosse turf.
-- Same source tag; idempotent name+city anti-join.

with co_rows (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, verified) as (
  values
    ('Westridge Recreation Center','9650 Foothills Canyon Blvd','Highlands Ranch','80129',39.539470689717,-105.014124419891,'rec_center',2,'["indoor soccer/lacrosse turf","dasher boards","adult + youth programs"]',true)
)
insert into public.facilities
  (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, source, verified, status)
select
  r.name, r.address, r.city, r.zip, r.latitude, r.longitude, r.facility_type, r.tier,
  r.offerings::jsonb, 'municipal-sweep-co-2026-07', r.verified, 'draft'::public.facility_status
from co_rows r
where not exists (
  select 1 from public.facilities f
  where lower(f.name) = lower(r.name) and lower(coalesce(f.city, '')) = lower(coalesce(r.city, ''))
);
