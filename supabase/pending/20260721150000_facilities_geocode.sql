-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Slice 3: geocode the 22 verified Utah facilities (US Census geocoder). Idempotent (name-keyed UPDATE).

update public.facilities set latitude = 40.741665261132, longitude = -111.897360275958
  where source = 'municipal-sweep-2026-07' and name = 'Just Futsal';

update public.facilities set latitude = 40.767479318347, longitude = -111.908176108592
  where source = 'municipal-sweep-2026-07' and name = 'Futsal801';

update public.facilities set latitude = 40.6651859005, longitude = -111.892311812277
  where source = 'municipal-sweep-2026-07' and name = 'Salt Lake Indoor Soccer';

update public.facilities set latitude = 40.609097474985, longitude = -111.927881736513
  where source = 'municipal-sweep-2026-07' and name = 'Let''s Play Soccer - West Jordan (Gardner Village)';

update public.facilities set latitude = 40.544212663526, longitude = -111.912828333711
  where source = 'municipal-sweep-2026-07' and name = 'Sport City Utah';

update public.facilities set latitude = 40.311773705152, longitude = -111.728852608024
  where source = 'municipal-sweep-2026-07' and name = 'KidsUnited Orem';

update public.facilities set latitude = 40.389744650655, longitude = -111.849289018483
  where source = 'municipal-sweep-2026-07' and name = 'Lehi Legacy Center';

update public.facilities set latitude = 40.386080346815, longitude = -111.798369217436
  where source = 'municipal-sweep-2026-07' and name = 'American Fork Fitness Center';

update public.facilities set latitude = 40.357400091092, longitude = -111.728252210921
  where source = 'municipal-sweep-2026-07' and name = 'Pleasant Grove Recreation Center';

update public.facilities set latitude = 40.297112431852, longitude = -111.710257110817
  where source = 'municipal-sweep-2026-07' and name = 'Orem Family Fitness Center';

update public.facilities set latitude = 40.210283310621, longitude = -111.651904284958
  where source = 'municipal-sweep-2026-07' and name = 'Provo Indoor Soccer';

update public.facilities set latitude = 40.234596316856, longitude = -111.640265074561
  where source = 'municipal-sweep-2026-07' and name = 'Peaks Arena (Peaks Ice Arena)';

update public.facilities set latitude = 40.179372808792, longitude = -111.61340529148
  where source = 'municipal-sweep-2026-07' and name = 'The Sports Hub';

update public.facilities set latitude = 41.246609543447, longitude = -111.988393732475
  where source = 'municipal-sweep-2026-07' and name = 'Ogden Indoor Soccer';

update public.facilities set latitude = 41.223689466689, longitude = -112.025700010513
  where source = 'municipal-sweep-2026-07' and name = 'Ultimate Indoor Soccer';

update public.facilities set latitude = 41.293935994874, longitude = -111.968864209478
  where source = 'municipal-sweep-2026-07' and name = 'United Futsal Center';

update public.facilities set latitude = 41.041757773058, longitude = -111.961383707946
  where source = 'municipal-sweep-2026-07' and name = 'Wasatch Indoor Facility';

update public.facilities set latitude = 41.783378101225, longitude = -111.840370187458
  where source = 'municipal-sweep-2026-07' and name = 'Hansen Family Sports Complex';

update public.facilities set latitude = 40.722786887363, longitude = -111.537822951814
  where source = 'municipal-sweep-2026-07' and name = 'Basin Recreation Fieldhouse';

update public.facilities set latitude = 40.500047599164, longitude = -111.41939102814
  where source = 'municipal-sweep-2026-07' and name = 'Wasatch Recreation Center';

update public.facilities set latitude = 37.055117633453, longitude = -113.552393716504
  where source = 'municipal-sweep-2026-07' and name = 'STG Soccer Skills';

update public.facilities set latitude = 37.685789410397, longitude = -113.090263750453
  where source = 'municipal-sweep-2026-07' and name = 'Southern Utah Sports Academy';
