-- PENDING PROD migration — applied to kickr-test only (dress rehearsal).
-- Reaches prod ONLY after founder approval, alongside 20260724080000_seo_content.sql.
--
-- Seeds the new seo_* tables with the content that is already live (copied
-- verbatim from src/content/faqs.ts and src/content/resources.ts as of
-- 2026-07-24), so the admin editor opens on parity with the current site
-- instead of a blank slate. Written directly to the tables (service-role
-- migration, not the operator-gated RPCs).

insert into public.seo_faqs (page_group, question, answer, sort_order) values
  ('home', $$How much does it cost to play?$$,
   $$You pay a flat price when you claim a spot — shown up front, no surprises. Cancel in time and the refund is automatic.$$, 0),
  ('home', $$What if a game doesn’t fill?$$,
   $$Every game has a minimum to run. If it doesn’t hit that minimum, it auto-cancels and everyone is refunded — you’ll never drive out to an empty pitch.$$, 1),
  ('home', $$Do I need to be any good?$$,
   $$No. kickr matches on reliability and logistics, never skill level. All levels are welcome and every game is open.$$, 2),
  ('home', $$How do I pay?$$,
   $$In a tap with Apple Pay when you reserve your spot. Refunds go back the same way, automatically.$$, 3),
  ('home', $$Where is kickr available?$$,
   $$We’re launching city by city. Get the app to see games near you as we roll out to your area.$$, 4),
  ('facilities', $$How much does it cost to partner with kickr?$$,
   $$Nothing upfront. You open the field hours you’d like to fill, and you’re paid for that time on a regular schedule — whether or not a game fills.$$, 0),
  ('facilities', $$How do payouts work?$$,
   $$You’re paid for the field time you give us on a regular schedule, whether or not a game fills. No cash at the door, no chasing anyone down.$$, 1),
  ('facilities', $$Do I keep control of my schedule?$$,
   $$Completely. You open only the slots you want to fill, at the times that work for you. Nothing goes live without you.$$, 2),
  ('facilities', $$What happens with no-shows and refunds?$$,
   $$kickr handles it — waitlists auto-promote, games that miss their minimum auto-cancel, and refunds go out automatically. Either way, you’re paid for the time you opened up.$$, 3),
  ('facilities', $$How do we get started?$$,
   $$Request an invite below. We’ll set up your venue — fields, hours, and formats — and bring your first games.$$, 4);

insert into public.seo_resource_pillars
  (slug, title, meta_description, quick_answer, anchor, intro, sections, sort_order, updated_at)
values (
  'pickup-soccer',
  $$Pickup soccer, explained$$,
  $$What pickup soccer is, how games work, and how kickr makes them reliable — rosters, minimums, flat prices, and automatic refunds.$$,
  $$Pickup soccer is casual, open-invite soccer: you join a game, pay your share, and play. kickr makes it reliable — every game shows a live roster and a minimum to run, and if it doesn’t fill, it’s cancelled and refunded automatically.$$,
  $$the full guide to pickup soccer$$,
  ARRAY[
    $$Pickup soccer is the game most of us started with: no league, no season, no commitment — just a field, a ball, and whoever shows up. The hard part has never been the soccer. It’s the showing up.$$,
    $$This guide covers how pickup works, what usually breaks it, and how kickr fixes the showing-up problem so the game you booked is the game that runs.$$
  ]::text[],
  jsonb_build_array(
    jsonb_build_object(
      'heading', $$What counts as pickup soccer$$,
      'paragraphs', jsonb_build_array(
        $$Pickup is any open, casual game where the roster forms per game instead of per season. Formats vary — 5v5 on small turf, 7v7 on a half field, the occasional full-sided game — but the deal is the same: claim a spot, split the cost, play.$$,
        $$There are no tryouts and no standings. A good pickup game mixes strangers and regulars, first-timers and ex-club players, and still works, because the point is the run, not the result.$$
      )
    ),
    jsonb_build_object(
      'heading', $$Why pickup games fall apart$$,
      'paragraphs', jsonb_build_array(
        $$Most pickup dies in the group chat. Fifteen people say “in”, eight show up, the field costs the same either way, and the organizer eats the difference — or starts chasing people for cash at the sideline.$$,
        $$The failure isn’t skill or interest. It’s that nobody can see, before leaving the house, whether tonight’s game actually has enough players. One flaky evening is enough to kill a weekly run.$$
      )
    ),
    jsonb_build_object(
      'heading', $$How kickr games work$$,
      'paragraphs', jsonb_build_array(
        $$Every kickr game is posted with a real field, a start time, a flat price, and a minimum number of players for it to run. You claim a spot and pay in a tap with Apple Pay — no cash, no IOUs.$$,
        $$The roster is live. You watch the game fill, and once it hits its minimum, it’s locked in. If it doesn’t get there in time, it auto-cancels and every player is refunded automatically. You never drive out to an empty pitch, and no organizer is left holding the bill.$$
      )
    ),
    jsonb_build_object(
      'heading', $$Skill levels and who can play$$,
      'paragraphs', jsonb_build_array(
        $$kickr doesn’t gatekeep on skill. Games are matched on reliability and logistics — who actually shows up — never on how good you are. All levels are welcome, and every game is open.$$,
        $$That’s a deliberate choice: pickup stays fun when the bar for entry is “wants to play”, not “played in college”.$$
      )
    )
  ),
  0,
  '2026-07-19T00:00:00Z'::timestamptz
);

insert into public.seo_resource_spokes
  (pillar_slug, slug, title, meta_description, quick_answer, anchor, date_published, sections, sort_order, updated_at)
values (
  'pickup-soccer',
  'what-to-bring',
  $$What to bring to a pickup soccer game$$,
  $$The short kit list for pickup soccer: right shoes for the surface, water, shin guards, and both a light and dark shirt. Arrive ten minutes early.$$,
  $$Bring shoes that match the surface, water, shin guards if you want them, and both a light and a dark shirt for splitting teams. On kickr the field is booked and paid in the app, so there’s nothing else to sort out.$$,
  $$what to bring to a pickup game$$,
  '2026-07-19'::date,
  jsonb_build_array(
    jsonb_build_object(
      'heading', $$Shoes: match the surface$$,
      'paragraphs', jsonb_build_array(
        $$Check the surface before you pick footwear. Artificial turf wants turf shoes or firm-ground cleats with short studs; indoor courts want flat-soled indoor shoes; grass takes standard firm-ground cleats. Long metal studs on turf are a rolled ankle waiting to happen — and many facilities ban them.$$,
        $$If you only own running shoes, you can still play on turf or indoors. You’ll lose a little grip in the cuts, not your place in the game.$$
      )
    ),
    jsonb_build_object(
      'heading', $$The rest of the kit$$,
      'paragraphs', jsonb_build_array(
        $$Water — more than you think, especially on summer turf, which plays hotter than the air around it. Shin guards are smart even in casual games; ankles and shins take the most accidental contact in crowded small-sided play.$$,
        $$Bring two shirts, one light and one dark, so teams can split evenly when there are no bibs. It’s the oldest pickup convention there is, and it still saves ten minutes of arguing.$$
      )
    ),
    jsonb_build_object(
      'heading', $$What you don't need to bring$$,
      'paragraphs', jsonb_build_array(
        $$Cash. A kickr game is paid when you claim your spot — flat price, Apple Pay, refund back the same way if the game doesn’t run. Nobody passes a hat at the sideline.$$,
        $$A ball helps warmups but the game will have one. What actually matters is arriving about ten minutes early: the roster is set, the minimum is met, and the game kicks off on time when people are there for it.$$
      )
    )
  ),
  0,
  '2026-07-19T00:00:00Z'::timestamptz
);

insert into public.seo_resource_spokes
  (pillar_slug, slug, title, meta_description, quick_answer, anchor, date_published, sections, sort_order, updated_at)
values (
  'pickup-soccer',
  'how-many-players',
  $$How many players do you need for pickup soccer?$$,
  $$Pickup soccer works from 8 players (4v4) up to 22 (11v11). Small-sided 5v5 and 7v7 are the sweet spots — and why kickr games set a minimum to run.$$,
  $$You can run real pickup soccer with as few as 8 players (4v4). Most games are small-sided — 10 for 5v5, 14 for 7v7 — and every kickr game states its own minimum, so it only runs when enough players have actually committed.$$,
  $$how many players pickup soccer needs$$,
  '2026-07-19'::date,
  jsonb_build_array(
    jsonb_build_object(
      'heading', $$The common formats$$,
      'paragraphs', jsonb_build_array(
        $$5v5 needs 10 players and runs on small turf or futsal courts — tight, fast, everyone touches the ball constantly. 7v7 needs 14 and fits a half field, adding real positions without the cardio tax of a full pitch. 11v11 needs 22 and is rare in pickup because gathering that many reliable people is exactly the problem pickup has.$$,
        $$Below those numbers the game changes but doesn’t die: 4v4 with small goals and no keepers is a legitimate, exhausting game at 8 players.$$
      )
    ),
    jsonb_build_object(
      'heading', $$Why a minimum matters more than a maximum$$,
      'paragraphs', jsonb_build_array(
        $$A 5v5 booked for 10 that gets 6 isn’t a smaller version of the same game — it’s a different, worse one, on a field priced for 10. The minimum is the number where the game is worth everyone’s drive.$$,
        $$That’s why every kickr game states its minimum up front and shows a live roster against it. Hit the bar and the game locks in. Miss it and the game auto-cancels with automatic refunds — nobody plays 3v3 on a field meant for ten, and nobody pays for a game that didn’t happen.$$
      )
    ),
    jsonb_build_object(
      'heading', $$Subs and the ideal headcount$$,
      'paragraphs', jsonb_build_array(
        $$If the format allows it, one or two players over the minimum is the sweet spot: rolling subs keep the pace honest for a full hour. Twenty over is a mess; that’s two games’ worth of players and one field.$$,
        $$Game sizes on kickr are capped by the host for exactly that reason — when a game is full, it’s full, and the waitlist promotes automatically if someone drops.$$
      )
    )
  ),
  1,
  '2026-07-19T00:00:00Z'::timestamptz
);
