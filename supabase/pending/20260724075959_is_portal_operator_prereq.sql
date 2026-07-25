-- PENDING PROD migration — SEO promotion prerequisite.
--
-- The SEO-content write RPCs (20260724080000_seo_content.sql) gate on
-- public.is_portal_operator(). That function is defined by the facility_claims
-- migration (20260720154500), which is NOT yet on prod. This promotes just the
-- function early — it is a self-contained role primitive that only reads
-- public.portal_operators (already present on prod), and it is create-or-replace,
-- so a later full claims promotion re-defines it identically with no conflict.
--
-- Run this FIRST, before 20260724080000_seo_content.sql.

create or replace function public.is_portal_operator()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.portal_operators po
    where po.user_id = auth.uid()
  );
$function$;

revoke execute on function public.is_portal_operator() from public;
grant execute on function public.is_portal_operator() to anon, authenticated, service_role;
