-- *** DO NOT PROMOTE TO PRODUCTION. ***
-- This is test-only tooling. tests/support/testEnv.ts refuses to run the DB
-- suite against production at all, so this function is never needed there.
-- It sits in supabase/pending/ only because that is where this repo keeps
-- SQL; skip it when working through the promotion runbook.
-- Test-support introspection, added alongside the code-pages deploy-window
-- fix. Supabase's PostgREST only exposes the `public` and `graphql_public`
-- schemas — pg_catalog is unreachable from supabase-js, and this project has
-- no direct Postgres connection wired into the test suite. Without this, the
-- DB-integration suite has no way to assert "no stale overload of
-- upsert_cms_page was left behind" (the exact bug 20260726140000 fixed:
-- CREATE OR REPLACE does not replace a function whose argument list differs,
-- it adds an overload, and an exact-arity match wins over one relying on
-- defaults — so a resurrected 13-arg overload would silently resolve ahead of
-- the current one with no RPC call ever failing).
--
-- Read-only, and answers only "how many functions share this name in
-- public" — no table data, no query text. Restricted to service_role: this is
-- test tooling, not an application feature, so it has no business being
-- reachable by anon or authenticated.
create or replace function public.count_functions_named(p_name text)
returns bigint
language sql
stable
security definer
set search_path to ''
as $function$
  select count(*)::bigint
  from pg_catalog.pg_proc
  where proname = p_name
    and pronamespace = 'public'::regnamespace;
$function$;

revoke execute on function public.count_functions_named(text) from public, anon, authenticated;
grant execute on function public.count_functions_named(text) to service_role;
