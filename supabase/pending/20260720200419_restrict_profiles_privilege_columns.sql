-- SECURITY FIX — applied to PROD on 2026-07-20 (version 20260720200419), out of
-- band from the usual kickr-test-first batch gate because it closes a
-- launch-blocking privilege escalation. STILL TO APPLY to kickr-test to keep the
-- TDD schema faithful.
--
-- Bug: `public.profiles` has privilege columns is_admin / is_host. The UPDATE RLS
-- policy checks only the row (auth.uid() = id), not which columns change, and
-- column-level INSERT/UPDATE was granted to anon+authenticated on ALL columns, so
-- any signed-in user could `PATCH /rest/v1/profiles?id=eq.<own-uid>` with
-- {"is_admin": true} and become a global admin (is_admin() is the trust root for
-- the whole admin surface).
--
-- Fix: restrict client-writable columns to the player-editable set. Privilege /
-- system columns (is_admin, is_host, host_rating, host_rating_count,
-- hosted_games_count, id, created_at) now change only via SECURITY DEFINER admin
-- RPCs and DB triggers. is_admin/is_host are NOT NULL DEFAULT false, so client
-- inserts that omit them fall back to the safe default.

revoke insert, update on public.profiles from anon, authenticated;

grant update (display_name, skill_level, preferred_position, avatar_url)
  on public.profiles to authenticated;

grant insert (id, display_name, skill_level, preferred_position, avatar_url)
  on public.profiles to authenticated;
