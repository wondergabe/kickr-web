# Prod promotion — Facilities directory (run from the Mac)

**Prod project:** `xrduhifwueagtlwibhme` ("Pickup App" — the live iOS app DB).
**Canonical migration home:** `Game Finded/supabase/migrations/` (the iOS repo, linked to prod).
**Source of the files:** `kickr-web/supabase/pending/` (this repo).

> Run these from the **iOS repo on the Mac** (which is linked to prod + has the CLI),
> not from kickr-web. This repo is not linked to any Supabase project.

## What prod already has (re-verified 2026-07-25, read-only)

- ✅ `portal_operators_and_role_gate` — prod version `20260719090024`. **Correction to the
  2026-07-21 note:** that migration shipped the `portal_operators` table and
  `is_portal_admin()`, *not* `is_portal_operator()`. The operator gate did not exist on prod
  until Bundle B landed, which is why `/admin`'s Claims, Verify and SEO links were all
  invisible to the operator (`isOperator()` fails closed).
- ✅ `list_managed_facilities` — prod `20260719090102`
- ✅ `restrict_profiles_privilege_columns`, `restrict_execute_on_privileged_functions`,
  `harden_storage_and_function_search_path` — all on prod
- ✅ **Bundle B (`facility_claims` + `is_portal_operator()`) — on prod as of 2026-07-25.**
- 🟡 Bundle A backend minimum is on prod as of 2026-07-30: the directory
  columns plus the three verification RPCs were promoted in the canonical
  iOS-repo migration
  `20260730020000_facility_verification_backend.sql`. The seed/geocode files
  remain unpromoted.
- ❌ Bundle C (SEO) — **NOT on prod**.

Prod's recorded migration head is `20260723085511` (`terms_acceptances_revoke_anon`); note that
prod also carries app-side work that never existed in kickr-test (`favorite_facilities`,
`terms_acceptances`, `avatars_bucket_public`).

## Bundle A — Facilities directory + verification queue (partially promoted)

**Promoted 2026-07-30:** the schema from files 1 and 3 was combined into the
forward-only canonical production migration
`Game Finded/supabase/migrations/20260730020000_facility_verification_backend.sql`.
This makes `/admin/facilities/verify` operational for existing facilities
without adding seed rows.

**Still pending:** files 2 and 4–8 below (seed data and geocoding).

8 migrations. All dependencies are satisfied by prod's current state. Timestamps are all
**after** prod's current head (`20260721084733`), so they slot in without renumbering.
Apply in this order (= filename/timestamp order):

| # | file (in `kickr-web/supabase/pending/`) | effect |
|---|---|---|
| 1 | `20260721120000_facilities_directory_columns.sql` | ✅ promoted via `20260730020000_facility_verification_backend.sql`; additive cols: `zip, facility_type, tier, offerings, source, verified` |
| 2 | `20260721120100_seed_facilities_utah_sweep.sql` | 33 UT facilities, `draft`, idempotent name+city anti-join |
| 3 | `20260721140000_facility_verification.sql` | ✅ promoted via `20260730020000_facility_verification_backend.sql`; `verified_at/by` cols + 3 operator-gated RPCs |
| 4 | `20260721150000_facilities_geocode.sql` | lat/lng for the 22 geocoded UT rows |
| 5 | `20260721160000_facilities_seed_colorado.sql` | 12 CO facilities |
| 6 | `20260721170000_facilities_seed_colorado_2.sql` | 5 CO |
| 7 | `20260721180000_facilities_seed_colorado_3.sql` | 5 CO |
| 8 | `20260721190000_facilities_seed_colorado_4.sql` | 1 CO (Westridge) |

Result on prod: 56 facilities (33 UT + 23 CO) as **`draft`** (→ *not* shown to players; the app
renders only `active` facilities), plus the operator verification queue backend. Every seed is
idempotent, so re-running is safe.

## Bundle B — Claimability ✅ DONE (prod, 2026-07-25)

- `20260720154500_facility_claims.sql` — applied to prod by hand through the Supabase SQL
  editor. Post-apply verification (read-only): table + `facility_claims_one_pending` partial
  unique index + RLS on + 3 policies + 6 functions, all `security definer` with `search_path`
  pinned empty, EXECUTE granted to `authenticated`/`service_role` only (`is_portal_operator`
  also to `anon`, by design — it's a policy guard that returns false when signed out).

**Two loose ends this created — both belong to the iOS repo:**

1. The file must land in `Game Finded/supabase/migrations/` under a timestamp **after** prod's
   head `20260723085511` — use `20260725000000_facility_claims.sql`. (The original
   `20260720154500` name would be treated as out-of-order, the same way `portal_operators`
   was renumbered.)
2. A SQL-editor apply does **not** write a `supabase_migrations.schema_migrations` row, so the
   CLI still thinks the migration is unapplied and `supabase db push` would try to re-run it
   and fail on `relation "facility_claims" already exists`. Mark it applied once:

   ```bash
   supabase migration repair --status applied 20260725000000
   ```

   (Equivalent by hand: `insert into supabase_migrations.schema_migrations (version, name)
   values ('20260725000000','facility_claims') on conflict do nothing;`)

## Bundle C — SEO content editing (operator-editable page meta / FAQs / guides)

Powers the **/seo** editor and the DB-backed public FAQ + /resources
content. Two migrations, both timestamped after prod's head, so they slot in
without renumbering. Apply in filename order:

| # | file (in `kickr-web/supabase/pending/`) | effect |
|---|---|---|
| 1 | `20260724080000_seo_content.sql` | tables `seo_page_meta`, `seo_faqs`, `seo_resource_pillars`, `seo_resource_spokes` (RLS on, no direct grants) + public read RPCs + `is_portal_operator()`-gated write RPCs |
| 2 | `20260724080100_seo_content_seed.sql` | seeds the tables with the FAQ/resources content already live (so the editor opens on parity, not blank) |

Depends only on `is_portal_operator()` (already on prod). **Until this bundle is
on prod, the web app degrades gracefully** — `listPillarsSafe`/`listSpokesSafe`
swallow the "function not found" error and public pages fall back to their empty
state / the `src/content/faqs.ts` snapshot, so shipping the web app before this
promotion is safe. After applying, /resources reads from the DB and /seo
becomes usable by any `portal_operator`.

Verify on prod after applying:

```sql
-- tables present (expect 4 rows)
select tablename from pg_tables where schemaname='public' and tablename like 'seo_%';
-- seed landed (expect 10 faqs, 1 pillar, 2 spokes)
select (select count(*) from seo_faqs) faqs,
       (select count(*) from seo_resource_pillars) pillars,
       (select count(*) from seo_resource_spokes) spokes;
```

## Steps (Mac, in the iOS repo)

```bash
# 0. from the iOS repo (Game Finded), confirm it's linked to prod
supabase projects list          # confirm the linked ref is xrduhifwueagtlwibhme
#   if not linked: supabase link --project-ref xrduhifwueagtlwibhme

# 1. copy Bundle A files from kickr-web into the iOS repo's migrations dir (keep names)
cp /path/to/kickr-web/supabase/pending/2026072112000*_*.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/20260721140000_facility_verification.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/2026072115000*_*.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/2026072116000*_*.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/2026072117000*_*.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/2026072118000*_*.sql supabase/migrations/
cp /path/to/kickr-web/supabase/pending/2026072119000*_*.sql supabase/migrations/

# 2. DRY RUN — see exactly what will apply, apply nothing
supabase db push --dry-run

# 3. apply to prod (records migration history)
supabase db push

# 4. commit the new migration files in the iOS repo so prod history stays canonical
git add supabase/migrations && git commit -m "Facilities directory + verification queue (prod)"
```

(If you prefer the dashboard SQL editor over the CLI, paste each file's contents in order into
the prod SQL editor — but then also insert the version rows into
`supabase_migrations.schema_migrations` so history matches. The CLI path is preferred.)

## Verify (run on prod after applying)

```sql
-- seeds present (expect 33 UT + 23 CO, most geocoded)
select source, count(*) n, count(*) filter (where latitude is not null) geocoded
from public.facilities
where source in ('municipal-sweep-2026-07','municipal-sweep-co-2026-07')
group by source;

-- verification RPCs exist (expect 3 rows)
select proname from pg_proc
where proname in ('list_unverified_facilities','verify_facility','update_facility_metadata');

-- nothing went 'active' by accident (expect 0)
select count(*) from public.facilities
where source like 'municipal-sweep%' and status <> 'draft';
```

## Rollback (if needed)

Low blast radius — the seeds have no dependent rows (no fields/slots/managers/matches):

```sql
-- remove all seeded facilities cleanly
delete from public.facilities
where source in ('municipal-sweep-2026-07','municipal-sweep-co-2026-07');

-- (optional) drop the verification RPCs
drop function if exists public.list_unverified_facilities();
drop function if exists public.verify_facility(uuid, boolean);
drop function if exists public.update_facility_metadata(uuid, text, text, text, text, text, smallint, jsonb);
```

The additive columns (`zip`/`facility_type`/…/`verified_at`/`verified_by`) are harmless to leave —
they're nullable/defaulted and the app ignores them.

## Notes

- The web verification queue UI (`/admin/facilities/verify`) is deployed with the web app,
  not the DB — it will work against prod once these RPCs are live and you're a `portal_operator`.
- These same files stay in `kickr-web/supabase/pending/` as the working source; the iOS repo
  copy is the canonical prod record.
