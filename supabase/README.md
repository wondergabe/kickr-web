# supabase/ — kickr-test schema

This folder is **not** a linked Supabase project. Prod's canonical migrations live in
`Game Finded/supabase/migrations/`. This folder version-controls the schema of the
**kickr-test** project (ref `drcysaebqkelijbpxtln`), the free Supabase project the TDD
suite runs against (PRD decision D2 — no Docker on the dev machine).

## `baseline.sql`

A faithful, **verified** snapshot of prod's `public` schema (base tables + all 16
migrations combined). It exists because prod's ~11 core tables were created directly in
the dashboard *before* migration #1, so they were never captured in a migration file.

It was reconstructed from prod's catalog (`pg_get_functiondef`/`pg_get_triggerdef`/…) and
proven **byte-identical** to prod with a per-category md5 fingerprint diff (columns,
constraints, indexes, 31 functions, 5 triggers, the `ensure_rls` event trigger, 47 RLS
policies, RLS flags, enum, table + function grants). Both projects run PostgreSQL 17.6.

## Rebuilding kickr-test from scratch

If kickr-test is ever reset/recreated, apply `baseline.sql` to it (via the Supabase SQL
editor, or MCP `execute_sql`), then backfill the migration history so `list_migrations`
matches prod:

```sql
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text not null primary key, statements text[], name text
);
insert into supabase_migrations.schema_migrations (version, name) values
  ('20260713000000','payments'), ('20260714000000','detail_context'),
  ('20260715000000','facility_field_lifecycle'), ('20260715010000','slot_management_functions'),
  ('20260715020000','facility_provisioning'), ('20260715030000','facility_dashboard'),
  ('20260715040000','facility_manager_rls'), ('20260715050000','facility_photos_storage'),
  ('20260715060000','payment_refunds'), ('20260715070000','payment_cancellation'),
  ('20260715090000','app_settings'), ('20260715100000','host_reputation'),
  ('20260716000000','facility_utilization'), ('20260718120000','facility_manager_role'),
  ('20260718130000','price_per_player'), ('20260718140000','venue_leads')
on conflict (version) do nothing;
```

## New migrations (Steps 4+)

The three upcoming portal migrations (`portal_operators` + `is_portal_admin`,
`can_manage_facility` extension, `host_update_match` + policy tightening) are built and
dress-rehearsed against **kickr-test first** (applied via MCP `apply_migration`), then —
only after founder approval and the iOS RPC swap — applied to prod as new dated
migrations in `Game Finded/supabase/migrations/` (PRD §12 batch gate).
