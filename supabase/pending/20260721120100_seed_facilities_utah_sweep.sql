-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).

-- supabase/pending/20260721120100_seed_facilities_utah_sweep.sql
-- Seed the 2026-07 municipal indoor-soccer sweep (33 rows) into facilities.
-- Idempotent: guarded by a lower(name)+lower(city) anti-join, safe to re-run.
-- Rows land as status='draft' (claimable, not published — geocoding is Slice 3).

with seed_rows (name, address, city, zip, facility_type, tier, offerings, verified) as (
  values
    ('Just Futsal','212 W 1300 S','Salt Lake City','84115','futsal',1,'["futsal courts","open play","cafe/lounge"]',true),
    ('Futsal801','75 S 600 W','Salt Lake City','84101','futsal',1,'["2 futsal courts","academy","leagues"]',true),
    ('Salt Lake Indoor Soccer','4926 S Box Elder St','Murray','84107','indoor_soccer',1,'["2 full-size turf fields","5v5 leagues","open play","rentals"]',true),
    ('Let''s Play Soccer - West Jordan (Gardner Village)','1194 W 7800 S','West Jordan','84088','indoor_soccer',1,'["indoor turf","leagues","classes","rentals"]',true),
    ('Sport City Utah','757 W 11400 S','Draper','84020','multi',1,'["2 indoor soccer fields","4 futsal courts","adult/youth leagues","training"]',true),
    ('KidsUnited Orem','1355 W 800 N','Orem','84057','indoor_soccer',1,'["climate-controlled padded turf","youth classes"]',true),
    ('Lehi Legacy Center','123 N Center St','Lehi','84043','rec_center',2,'["youth/indoor soccer program"]',true),
    ('American Fork Fitness Center','454 N Center St','American Fork','84003','rec_center',2,'["gym indoor soccer"]',true),
    ('Pleasant Grove Recreation Center','547 S Locust Ave','Pleasant Grove','84062','rec_center',2,'["gym indoor soccer"]',true),
    ('Orem Family Fitness Center','575 W Center St','Orem','84057','rec_center',2,'["gym indoor soccer"]',true),
    ('Provo Indoor Soccer','1775 S East Bay Blvd','Provo','84606','indoor_soccer',1,'["indoor turf","leagues","open play","rentals","24hr"]',true),
    ('Peaks Arena (Peaks Ice Arena)','100 N Seven Peaks Blvd','Provo','84606','multi',1,'["indoor 6v6 turf","hosts Premier Club Soccer leagues"]',true),
    ('The Sports Hub','143 W 900 N','Springville','84663','indoor_soccer',1,'["indoor turf/futsal","adult+youth leagues","5v5 tournaments","rentals"]',true),
    ('Ogden Indoor Soccer','1036 Century Dr','Ogden',null,'indoor_soccer',1,'["turf fields (mini + big)","leagues","classes","rentals"]',true),
    ('Ultimate Indoor Soccer','2377 S 1900 W','Ogden',null,'indoor_soccer',1,'["indoor soccer","leagues"]',true),
    ('United Futsal Center','1966 N 400 E','North Ogden','84414','futsal',1,'["futsal turf","year-round play"]',true),
    ('Wasatch Indoor Facility','1188 Sportsplex Dr','Kaysville','84037','indoor_soccer',1,'["2 full-size indoor fields","adult/youth leagues","rentals"]',true),
    ('Hansen Family Sports Complex','220 E 2850 N','North Logan','84341','indoor_soccer',1,'["largest soccer-specific indoor field in Utah","youth/adult leagues","rentals"]',true),
    ('Basin Recreation Fieldhouse','1388 Center Dr','Park City','84098','rec_center',2,'["indoor turf field 30x75yd","open play","programs"]',true),
    ('Wasatch Recreation Center','345 W 600 S','Heber City','84032','rec_center',2,'["3 indoor turf fields","soccer/lacrosse/rugby"]',true),
    ('STG Soccer Skills','3087 S River Rd','St. George','84790','indoor_soccer',1,'["indoor turf field","youth/adult programs","pickup","private training"]',true),
    ('Reach Higher Athletics','1094 W 1600 S','St. George','84770','multi',1,'["futsal","indoor soccer","league host"]',true),
    ('Southern Utah Sports Academy','494 N 2150 W','Cedar City','84720','multi',1,'["sports gym","soccer","volleyball","basketball","leagues/events"]',true),
    ('Cedar Valley Fieldhouse','874 N Hwy 73 Bldg C-6','Fairfield','84013','indoor_soccer',1,'["full indoor turf field","rentals","youth/HS/adult/private training"]',true),
    ('Utah Indoor Soccer','1475 S 700 W','Salt Lake City','84104','indoor_soccer',1,'["turf field","leagues","rentals"]',false),
    ('Premier Indoor Soccer','292 S','Salt Lake City',null,'indoor_soccer',1,'["indoor soccer"]',false),
    ('Let''s Play Soccer - Murray',null,'Murray',null,'indoor_soccer',1,'["indoor turf","leagues"]',false),
    ('Dimple Dell Fitness & Recreation Center','10600 S 1000 E','Sandy','84094','rec_center',2,'["gym indoor soccer"]',false),
    ('J.L. Sorenson Recreation Center','5350 W Herriman Main St','Herriman','84096','rec_center',2,'["gym indoor soccer"]',false),
    ('La Roca FC - South Training Center',null,'Pleasant Grove',null,'indoor_soccer',1,'["turf training field","club indoor home"]',false),
    ('Soccer World Utah Futsal (@ Clearfield Aquatic Center)',null,'Clearfield',null,'futsal',2,'["futsal on the city rec courts"]',false),
    ('City of St. George Futsal (Little Valley)',null,'St. George',null,'futsal',2,'["adult futsal leagues"]',false),
    ('Cedar Valley SportsPlex',null,'Eagle Mountain',null,'indoor_soccer',1,'["indoor soccer field","multi-sport"]',false)
)
insert into public.facilities
  (name, address, city, zip, facility_type, tier, offerings, source, verified, status)
select
  r.name, r.address, r.city, r.zip, r.facility_type, r.tier,
  r.offerings::jsonb, 'municipal-sweep-2026-07', r.verified, 'draft'::public.facility_status
from seed_rows r
where not exists (
  select 1 from public.facilities f
  where lower(f.name) = lower(r.name)
    and lower(coalesce(f.city, '')) = lower(coalesce(r.city, ''))
);
