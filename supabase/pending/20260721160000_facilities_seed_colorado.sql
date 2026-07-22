-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Colorado sweep: seed 12 verified CO facilities (geocoded via US Census) as claimable drafts.
-- Idempotent: guarded by a lower(name)+lower(city) anti-join.

with co_rows (name, address, city, zip, latitude, longitude, facility_type, tier, offerings, verified) as (
  values
    ('Foothills Sports Arena','3608 S Kipling Pkwy','Denver','80235',39.639059659809,-105.109767972949,'indoor_soccer',1,'["100x60 turf field","leagues","rentals"]',true),
    ('N75 Futsal Arena','8340 Northfield Blvd','Denver','80238',39.78518536945,-104.891391524528,'futsal',1,'["futsal pitch","5v5 pickup"]',true),
    ('Rocky Mountain Sports Center','2180 E 112th St','Northglenn','80233',39.899424498624,-104.961838355961,'indoor_soccer',1,'["indoor soccer","leagues","rentals"]',true),
    ('Aurora Indoor Soccer','25400 E Alexander Dr','Aurora','80016',null,null,'indoor_soccer',1,'["indoor soccer","adult leagues"]',true),
    ('Arapahoe Indoor Soccer','7300 S Fraser St','Centennial','80112',39.584352093033,-104.812238392406,'indoor_soccer',1,'["indoor fields","leagues","classes","rentals"]',true),
    ('Apex Field House','5724 Oak St','Arvada','80002',39.799001023283,-105.118998326119,'rec_center',2,'["2 indoor turf fields","youth/adult sports","rentals"]',true),
    ('Garrison Street Sports Center','9101 Ralston Rd','Arvada','80002',39.802118253368,-105.097911738898,'rec_center',2,'["indoor + outdoor soccer","rec programs"]',true),
    ('Westminster Sports Center','6051 W 95th Ave','Westminster','80031',39.868836587753,-105.064098824376,'indoor_soccer',1,'["large + small turf fields","dasher boards","adult leagues"]',true),
    ('Colorado Springs Indoor Soccer','2450 Canada Dr','Colorado Springs','80915',38.866447439941,-104.699230342644,'indoor_soccer',1,'["indoor fields","leagues","classes","rentals"]',true),
    ('SoccerHaus','4845 List Dr','Colorado Springs','80919',38.90245567671,-104.852643313199,'multi',1,'["3 arena fields","adult + youth leagues","MASL host"]',true),
    ('Boulder Indoor Soccer','3203 Pearl St','Boulder','80301',40.024082081783,-105.250032124919,'indoor_soccer',1,'["indoor soccer","adult + youth leagues"]',true),
    ('Colorado Sports Center','16240 Old Denver Rd','Monument','80132',39.067801644227,-104.859909144355,'multi',1,'["indoor soccer","ice","box lacrosse"]',true)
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
