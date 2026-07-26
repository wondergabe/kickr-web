-- APPLIED 2026-07-26 to BOTH prod (xrduhifwueagtlwibhme) and kickr-test
-- (drcysaebqkelijbpxtln). Prod went first — the kickr-test dress rehearsal was
-- skipped and backfilled afterwards, so treat the usual test-then-promote order
-- as unverified for this one. Both groups reconciled and verified identical:
-- home = 9 rows, facilities = 5 untouched, question+answer+sort_order
-- fingerprint 8fa82990963570a671314d8aa7e79dd0 on both.
--
-- Applied by SQL execution, not the CLI, so migration history on both projects
-- needs `supabase migration repair --status applied 20260726120000`.
--
-- Brings the home FAQ group to parity with src/content/faqs.ts after the
-- venue-guarantee copy pass. The static array in the repo is only the fallback
-- listFaqs() degrades to; once seo_faqs has rows for a group, the DB wins. So
-- new site copy has to land here too or it never renders.
--
-- Four additions cover the reliability questions the guarantee makes explicit
-- (booking confirmation, cash refunds, no roster padding, equipment provided),
-- and the skill question is reworded: the old answer said kickr never considers
-- skill level, which contradicts the app — hosts set a level when they publish.
-- The product shows the level without gating on it, and the copy now says that.
--
-- Idempotent: safe to re-run, and safe on a database where the earlier seed
-- never landed.

begin;

-- Replaced by "What skill level are kickr games?" below.
delete from public.seo_faqs
 where page_group = 'home'
   and question = $$Do I need to be any good?$$;

-- Re-seed the whole home group so sort_order matches the code array exactly
-- rather than leaving new rows appended after the old ones.
delete from public.seo_faqs
 where page_group = 'home'
   and question in (
     $$How much does it cost to play?$$,
     $$How do I know the field is actually booked?$$,
     $$What happens if a kickr game gets cancelled?$$,
     $$Does kickr use fake players to make games look full?$$,
     $$What if a game doesn’t fill?$$,
     $$Is a ball provided, or do I bring my own?$$,
     $$What skill level are kickr games?$$,
     $$How do I pay?$$,
     $$Where is kickr available?$$
   );

insert into public.seo_faqs (page_group, question, answer, sort_order) values
  ('home', $$How much does it cost to play?$$,
   $$You pay a flat price when you claim a spot — shown up front, no surprises. Cancel in time and the refund is automatic.$$, 0),
  ('home', $$How do I know the field is actually booked?$$,
   $$Every kickr game is confirmed with the venue before it appears in the app, including the specific time slot and a named contact at the facility. We don’t list games on a we’ll-sort-it-out-later basis, so you never turn up to a field that isn’t expecting you.$$, 1),
  ('home', $$What happens if a kickr game gets cancelled?$$,
   $$You get a full refund to the card you paid with, not store credit. If a game falls through after you’ve already travelled to the venue, your next game is on us.$$, 2),
  ('home', $$Does kickr use fake players to make games look full?$$,
   $$No. Every player on a kickr roster is a verified account with a play history, and you can see who has confirmed before you join. We never add placeholder accounts to make a game look closer to filling than it is.$$, 3),
  ('home', $$What if a game doesn’t fill?$$,
   $$Every game has a minimum to run. If it doesn’t hit that minimum, it auto-cancels and everyone is refunded — you’ll never drive out to an empty pitch.$$, 4),
  ('home', $$Is a ball provided, or do I bring my own?$$,
   $$A match ball and bibs are provided at every kickr venue. It’s part of what we check before a facility is listed, so all you need to bring is boots.$$, 5),
  ('home', $$What skill level are kickr games?$$,
   $$Each game shows the level it’s actually being played at, and you can filter by level before you book. All levels play on kickr — we just don’t make you guess what you’re walking into.$$, 6),
  ('home', $$How do I pay?$$,
   $$In a tap with Apple Pay when you reserve your spot. Refunds go back the same way, automatically.$$, 7),
  ('home', $$Where is kickr available?$$,
   $$We’re launching city by city. Get the app to see games near you as we roll out to your area.$$, 8);

commit;
