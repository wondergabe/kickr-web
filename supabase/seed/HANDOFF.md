# HANDOFF — apply the CO facility seed (PC / Windows env)

Cross-machine handoff. The **Mac** (iOS dev box) authored and pushed this branch but has
**no Node and no Supabase DB access**, so it could not regenerate, apply, or verify anything
against a database. The **PC** (kickr-web dev env) finishes the job below.

Branch: `add-co-facility-seed` · PR: wondergabe/kickr-web#2
Target for the dress rehearsal: **kickr-test** (project ref `drcysaebqkelijbpxtln`) — NOT prod.

## Preconditions
- Node available (`node -v`), repo checked out on `add-co-facility-seed`.
- Supabase access to **kickr-test** (MCP `apply_migration` / `execute_sql`, or the SQL editor).

## Steps (in order)

1. **Confirm the seed SQL matches the JSON** (the Mac generated it with a Python port of the
   `.mjs`; prove they agree on the real tool):
   ```sh
   node scripts/gen-facility-seed-sql.mjs
   git diff --exit-code supabase/seed/kickr_co_facilities.sql
   ```
   Expect **no diff**. If it differs, commit the regenerated file (the `.mjs` is canonical).

2. **Apply the schema migration to kickr-test** — run the full contents of
   `supabase/pending/20260721090000_facility_seed_leads.sql`
   (MCP `apply_migration` with name `facility_seed_leads`, or paste into the SQL editor).

3. **Load the data** — run the full contents of `supabase/seed/kickr_co_facilities.sql`
   (idempotent; safe to re-run).

4. **Verify** (expected numbers — these are the crawl's tallies):
   ```sql
   select count(*) from public.facility_seed_leads;                       -- 77
   select tier, count(*) from public.facility_seed_leads group by tier;   -- 1→29, 2→48
   select verification_status, count(*) from public.facility_seed_leads
     group by verification_status;   -- verified 28, probable 44, possibly_closed 2, unverified 3
   select count(*) from public.facility_seed_leads where has_indoor_soccer;  -- 34
   ```

5. **Repo hygiene** (only if step 1 produced a diff or you add code): `npm run verify`
   (lint + typecheck + test). No app/TS code changed in this branch, so this is a no-op check.

6. **Merge PR #2** once verification passes.

## Do NOT
- **Do not touch prod.** Per `supabase/README.md`, prod migrations live in the iOS repo at
  `Game Finded/supabase/migrations/` and reach prod only as a dated migration **after founder
  approval**. This branch is the kickr-test dress rehearsal only.
- Do not load these into `public.facilities` or `public.venue_leads` — the dedicated
  `facility_seed_leads` table is intentional (see this folder's README.md).

## Optional follow-up (not built yet)
- `promote_facility_seed_lead(slug)` RPC — copy a vetted lead into `public.facilities` and set
  `promoted_facility_id`. Ask the Mac session to add it, or build it on the PC.

## Known data gaps to backfill later (not blockers)
- `null` addresses: Edwards Field House, Aurora Southeast Fieldhouse, Broomfield Community
  Center, Castle Rock Rec Center; several rec-center phones.
- Under-covered: Colorado Springs YMCA branches + Westside Community Center + Pride Soccer futsal.
- Pending real-world changes: MRD Field House (Montrose) relocates ~Sept 2027; new Castle Rock
  sports facility ~2027.
