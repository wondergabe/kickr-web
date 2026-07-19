-- PENDING PROD migration — applied to kickr-test only (dress rehearsal).
-- Reaches prod ONLY in the reviewed batch (PRD §12). Read-only and additive
-- (no iOS impact): a SECURITY DEFINER helper that lists the facilities the caller
-- may manage, scoped through can_manage_facility(). Manager -> their own facility;
-- operator -> all; anyone else -> none. Backs the /admin facility list.

create or replace function public.list_managed_facilities()
returns setof public.facilities
language sql
stable
security definer
set search_path to 'public'
as $function$
  select f.*
  from public.facilities f
  where public.can_manage_facility(f.id)
  order by f.name;
$function$;

revoke execute on function public.list_managed_facilities() from public;
grant execute on function public.list_managed_facilities() to authenticated, service_role;
