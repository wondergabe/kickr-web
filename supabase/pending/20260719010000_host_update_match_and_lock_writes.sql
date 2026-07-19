-- PENDING PROD migration — applied to kickr-test only (dress rehearsal).
-- Reaches prod ONLY in the reviewed batch (PRD §12) — and this one has a hard
-- iOS coordination gate: it removes hosts' direct UPDATE on matches, which breaks
-- the iOS app's direct updateMatch PATCH until Swift swaps to host_update_match.
--
-- R4 (Step 4): harden the match write-path. Hosts edit only through
-- host_update_match (a guarded, column-allowlisted SECURITY DEFINER RPC); direct
-- PATCH of any match column by a host is revoked — closing the hole where a host
-- could set price_per_player, or bypass the cap/min guards, directly.

create or replace function public.host_update_match(
  p_match_id uuid,
  p_description text default null,
  p_skill_level text default null,
  p_gender_mix text default null,
  p_player_cap integer default null,
  p_min_players integer default null
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_host uuid; v_status text; v_cap integer; v_min integer;
  v_confirmed integer; v_new_cap integer; v_new_min integer;
begin
  select host_id, status, player_cap, min_players
    into v_host, v_status, v_cap, v_min
  from public.matches where id = p_match_id for update;

  if v_host is null then
    raise exception 'Match not found';
  end if;

  -- Ownership: only the host may edit their own match (D3).
  if v_host <> auth.uid() then
    raise exception 'Not authorized: you do not host this match';
  end if;

  -- Guard 3: edits only while the match is open or full.
  if v_status not in ('open', 'full') then
    raise exception 'Cannot edit a match once it is % (only open or full).', v_status;
  end if;

  v_new_cap := coalesce(p_player_cap, v_cap);
  v_new_min := coalesce(p_min_players, v_min);

  -- Guard 1: player_cap must not drop below the confirmed headcount.
  select count(*) into v_confirmed
  from public.reservations
  where match_id = p_match_id and status = 'confirmed';

  if v_new_cap < v_confirmed then
    raise exception 'player_cap (%) cannot be below the % confirmed players.', v_new_cap, v_confirmed;
  end if;

  -- Guard 2: min_players must not exceed player_cap.
  if v_new_min > v_new_cap then
    raise exception 'min_players (%) cannot exceed player_cap (%).', v_new_min, v_new_cap;
  end if;

  -- Update ONLY the allowlisted columns. price_per_player, status, host_id,
  -- slot_id, cancellation_reason, id, created_at are deliberately untouched.
  update public.matches
     set description = coalesce(p_description, description),
         skill_level = coalesce(p_skill_level, skill_level),
         gender_mix  = coalesce(p_gender_mix, gender_mix),
         player_cap  = v_new_cap,
         min_players = v_new_min
   where id = p_match_id;
end;
$function$;

revoke execute on function public.host_update_match(uuid, text, text, text, integer, integer) from public;
grant execute on function public.host_update_match(uuid, text, text, text, integer, integer) to authenticated, service_role;

-- Remove the blanket direct-update path for clients. All host edits now go
-- through the RPC (which runs as owner and bypasses this). The status-sync
-- triggers are SECURITY DEFINER and keep working untouched.
drop policy if exists "Hosts can update their own match" on public.matches;
revoke update on public.matches from anon, authenticated;
