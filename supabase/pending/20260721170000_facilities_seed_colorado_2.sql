-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Colorado sweep (deepen pass 2): seed 5 more verified CO facilities (geocoded, US Census).
-- Same source tag as pass 1; idempotent name+city anti-join skips already-seeded rows.

with co_rows (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, verified) as (
  values
    ('TOCA Soccer and Sports Center Denver','2400 Central Park Blvd','Denver','80238',39.750923525588,-104.888302961495,'multi',1,'["indoor soccer + fitness","pickup soccer","leagues","training"]',true),
    ('Golden Goal Sports Complex','2650 Alkire St','Golden','80401',39.755031012306,-105.147068326343,'indoor_soccer',1,'["indoor turf","youth + adult soccer","camps"]',true),
    ('Skyline Indoor Soccer','2518 S Delaware St','Denver','80223',39.670917383123,-104.992196462163,'indoor_soccer',1,'["23,000 sqft indoor","adult + youth leagues","camps"]',true),
    ('Arena Sports','7850 S County Rd 5','Windsor','80528',null,null,'multi',1,'["indoor soccer","volleyball","leagues","training"]',true),
    ('Peak Performance Colorado','8000 S Lincoln St','Littleton','80122',39.572097272569,-104.987316856525,'indoor_soccer',2,'["enclosed 20x13yd turf rental"]',true)
)
insert into public.facilities
  (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, source, verified, status)
select
  r.name, r.address, r.city, r.zip, r.latitude, r.longitude, r.facility_type, r.tier,
  r.offerings::jsonb, 'municipal-sweep-co-2026-07', r.verified, 'draft'::public.facility_status
from co_rows r
where not exists (
  select 1 from public.facilities f
  where lower(f.name) = lower(r.name)
    and lower(coalesce(f.city, '')) = lower(coalesce(r.city, ''))
);
