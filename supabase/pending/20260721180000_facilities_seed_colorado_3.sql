-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Colorado sweep (deepen pass 3): 5 more verified CO facilities (geocoded, US Census).
-- Same source tag; idempotent name+city anti-join.

with co_rows (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, verified) as (
  values
    ('Future Legends Complex','801 Diamond Valley Dr','Windsor','80550',40.472369367415,-104.880482762734,'multi',1,'["167,000 sqft dome","full-size indoor turf","soccer/lacrosse/flag football"]',true),
    ('Colorado Ice Soccer Club','12250 W Kentucky Dr','Lakewood','80228',39.699124651145,-105.132697646384,'indoor_soccer',1,'["indoor turf","youth + adult leagues","rentals"]',true),
    ('Parker Fieldhouse','18700 E Plaza Dr','Parker','80134',39.52636627151,-104.772902030408,'rec_center',2,'["170x85 climate-controlled turf","adult leagues","youth programs"]',true),
    ('The Eddy','111 N Havana St','Aurora','80010',39.718340015514,-104.866011715698,'indoor_soccer',1,'["4 futsal-size turf fields","41,000 sqft","youth training","pickup"]',true),
    ('Aurora Family YMCA at Wheatlands','6100 S Kewaunee Way','Aurora','80016',39.60630002887,-104.692704706889,'rec_center',2,'["90x130 5v5 turf field"]',true)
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
