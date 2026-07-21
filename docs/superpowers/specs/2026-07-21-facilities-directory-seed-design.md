# Facilities Directory Columns + Utah Sweep Seed — Design

**Slice 1 of 3** · Date: 2026-07-21 · Scope: **kickr-test only (dress rehearsal)**

## Context

A municipal research sweep produced ~35 real Utah indoor-soccer facilities (name, street
address, city, zip, facility type, tier, offerings, and a per-row confidence flag). We want
this to feed **the portal**.

An architecture map surfaced the key constraint: there are **two disconnected facility
systems**.

- **(A) Operational DB** — `public.facilities` (`supabase/baseline.sql:47-59`) powers the iOS
  app, the `/admin` portal, and the claims flow. Minimal columns: `name`, one free-text
  `address`, `city`, `latitude`, `longitude`, `contact_phone`, `photo_url`, `timezone`,
  `status` (`draft|active|archived`). **No zip / type / tier / offerings / verification / slug.**
- **(B) Public SEO layer** — `/venues/[slug]` renders from a static module
  `src/content/venues.ts` (currently an empty array), gated by a publishability check. Not
  wired to the DB.

**Chosen path: A now, evolving toward a DB-backed bridge later.** Loading the sweep into the
operational DB makes each facility immediately **claimable** (the claims flow already returns
any non-archived row via `list_claimable_facilities`), turning the sweep into a B2B
acquisition funnel and giving the confidence flags a home.

## Goal

Get the swept facilities into the `facilities` table on **kickr-test**, with the extra
directory fields preserved and the confidence flag captured, so that:

1. Rows exist as `draft` and are returned by `list_claimable_facilities` on kickr-test.
2. The `needs_verification` tail is queryable (`verified = false`) as a worklist for Slice 2.
3. The change is additive and safe for the iOS app's existing reads.

## Non-goals (explicitly deferred)

- **Geocoding** (`latitude`/`longitude`) and `publish_facility()` → **Slice 3**. Draft rows are
  claimable without geo; geo is only required to go `active`/publish.
- **Verification UI** (operator queue to flip `verified`, edit metadata) → **Slice 2**.
- **Prod promotion** and recording in the iOS repo (canonical migration home) → later pass,
  gated on the pending `facility_claims` prod approval.
- **Public `/venues` pages** (Path B / bridge / Path C) → separate future spec.

## Decision summary

| Decision | Choice | Why |
|---|---|---|
| Target system | Operational DB (Path A) | Immediate claimability; source of truth a bridge later reads from |
| Environment | kickr-test only | Repo change-control: dress-rehearse → integration suite → (later) prod |
| Migration shape | Two files (DDL split from DML) | Schema can promote independently of seed; readable diff |
| `verified` shape | plain `boolean` | YAGNI; `verified_at`/`verified_by` audit columns added in Slice 2 when the queue needs them |
| Seed method | guarded SQL inserts in a migration | Grain-of-codebase (versioned, reproducible, promotes with schema); no seed-script infra exists |

## Schema change

New migration `supabase/pending/20260721120000_facilities_directory_columns.sql`. All columns
nullable or defaulted → **the iOS app's existing column reads are untouched**.

```sql
ALTER TABLE public.facilities
  ADD COLUMN IF NOT EXISTS zip           text,
  ADD COLUMN IF NOT EXISTS facility_type text,     -- 'indoor_soccer' | 'futsal' | 'multi' | 'rec_center'
  ADD COLUMN IF NOT EXISTS tier          smallint, -- 1 dedicated · 2 rec center · (3 institutional, none seeded)
  ADD COLUMN IF NOT EXISTS offerings     jsonb,    -- e.g. ["turf field","5v5 leagues","open play"]
  ADD COLUMN IF NOT EXISTS source        text,     -- provenance, e.g. 'municipal-sweep-2026-07'
  ADD COLUMN IF NOT EXISTS verified      boolean NOT NULL DEFAULT false;
```

`facility_type` and `tier` are kept as loose `text`/`smallint` (not enums) for Slice 1 to avoid
committing an enum type through change-control before the taxonomy is settled. A `CHECK`
constraint or enum can be tightened in a later slice.

`src/lib/supabase/database.types.ts` and the `Facility` type (`src/lib/db/facilities.ts:4`)
will need regenerating/extending to include the new columns (mechanical follow-up in the plan).

## Seed migration

New migration `supabase/pending/20260721120100_seed_facilities_utah_sweep.sql`.

**Rules**

- Insert every facility below as `status = 'draft'`, `source = 'municipal-sweep-2026-07'`.
- `verified = true` for confirmed rows; `verified = false` for the `needs_verification` tail.
- **Idempotent / dedup guard:** each row inserts via
  `INSERT ... SELECT ... WHERE NOT EXISTS (SELECT 1 FROM public.facilities f WHERE lower(f.name) = lower(:name) AND lower(coalesce(f.city,'')) = lower(:city))`
  so re-running is safe and no app-onboarded duplicate is created.
- `address` holds the street line; `city` and `zip` are separate; `offerings` is a JSON array.
- **Address handling:** where the street number is *unknown* (shown as `(unverified)` in the
  table below), seed `address = NULL` — do not insert a placeholder string. Where it is
  *partial or best-guess* (a real value with `(verify)` or a partial number), seed the value
  as-is so the verification queue has something to correct. `zip = NULL` where shown as `—`.
- `latitude`/`longitude` left NULL (Slice 3 geocodes).

### Seed rows (33)

**Confirmed (`verified = true`, 24):**

| name | type | tier | address | city | zip |
|---|---|---|---|---|---|
| Just Futsal | futsal | 1 | 212 W 1300 S | Salt Lake City | 84115 |
| Futsal801 | futsal | 1 | 75 S 600 W | Salt Lake City | 84101 |
| Salt Lake Indoor Soccer | indoor_soccer | 1 | 4926 S Box Elder St | Murray | 84107 |
| Let's Play Soccer — West Jordan (Gardner Village) | indoor_soccer | 1 | 1194 W 7800 S | West Jordan | 84088 |
| Sport City Utah | multi | 1 | 757 W 11400 S | Draper | 84020 |
| KidsUnited Orem | indoor_soccer | 1 | 1355 W 800 N | Orem | 84057 |
| Lehi Legacy Center | rec_center | 2 | 123 N Center St | Lehi | 84043 |
| American Fork Fitness Center | rec_center | 2 | 454 N Center St | American Fork | 84003 |
| Pleasant Grove Recreation Center | rec_center | 2 | 547 S Locust Ave | Pleasant Grove | 84062 |
| Orem Family Fitness Center | rec_center | 2 | 575 W Center St | Orem | 84057 |
| Provo Indoor Soccer | indoor_soccer | 1 | 1775 S East Bay Blvd | Provo | 84606 |
| Peaks Arena (Peaks Ice Arena) | multi | 1 | 100 N Seven Peaks Blvd | Provo | 84606 |
| The Sports Hub | indoor_soccer | 1 | 143 W 900 N | Springville | 84663 |
| Ogden Indoor Soccer | indoor_soccer | 1 | 1036 Century Dr | Ogden | — |
| Ultimate Indoor Soccer | indoor_soccer | 1 | 2377 S 1900 W | Ogden | — |
| United Futsal Center | futsal | 1 | 1966 N 400 E | North Ogden | 84414 |
| Wasatch Indoor Facility | indoor_soccer | 1 | 1188 Sportsplex Dr | Kaysville | 84037 |
| Hansen Family Sports Complex | indoor_soccer | 1 | 220 E 2850 N | North Logan | 84341 |
| Basin Recreation Fieldhouse | rec_center | 2 | 1388 Center Dr | Park City | 84098 |
| Wasatch Recreation Center | rec_center | 2 | 345 W 600 S | Heber City | 84032 |
| STG Soccer Skills | indoor_soccer | 1 | 3087 S River Rd | St. George | 84790 |
| Reach Higher Athletics | multi | 1 | 1094 W 1600 S | St. George | 84770 |
| Southern Utah Sports Academy | multi | 1 | 494 N 2150 W | Cedar City | 84720 |
| Cedar Valley Fieldhouse | indoor_soccer | 1 | 874 N Hwy 73 Bldg C-6 | Fairfield | 84013 |

**Needs verification (`verified = false`, 9):**

| name | type | tier | address | city | zip | note |
|---|---|---|---|---|---|---|
| Utah Indoor Soccer | indoor_soccer | 1 | 1475 S 700 W | Salt Lake City | 84104 | directory listing only — confirm operating |
| Premier Indoor Soccer | indoor_soccer | 1 | 292 S (number unverified) | Salt Lake City | — | partial address |
| Let's Play Soccer — Murray | indoor_soccer | 1 | (unverified) | Murray | — | 2nd Let's Play location; pin street # |
| Dimple Dell Fitness & Recreation Center | rec_center | 2 | 10600 S 1000 E (verify) | Sandy | 84094 | rec-center address to confirm |
| J.L. Sorenson Recreation Center | rec_center | 2 | 5350 W Herriman Main St (verify) | Herriman | 84096 | rec-center address to confirm |
| La Roca FC — South Training Center | indoor_soccer | 1 | (exact # unverified) | Pleasant Grove | — | club indoor home |
| Soccer World Utah Futsal (@ Clearfield Aquatic Center) | futsal | 2 | Clearfield Aquatic Center (verify #) | Clearfield | — | plays on the city rec courts |
| City of St. George Futsal (Little Valley) | futsal | 2 | Little Valley complex (verify #) | St. George | — | city program; turf may be outdoor |
| Cedar Valley SportsPlex | indoor_soccer | 1 | (unverified) | Eagle Mountain | — | separate from Cedar Valley Fieldhouse |

`offerings` per row carries over from the sweep batches (JSON arrays); the full offerings
strings are transcribed into the migration during implementation.

### Excluded (not seeded) — visible, not silent

| item | reason |
|---|---|
| Tooele "no facility identified" | not a facility (placeholder) |
| Cedar City Recreation Center | proposed / not built yet |
| Utah Soccer Arena (SLC) | dead domain — likely defunct |
| Stan Laub Indoor Training Center (USU) | university-only, not publicly claimable |

### Deferred (insufficient data — no city) — held for a later cleanup pass

| item | missing |
|---|---|
| Riverbend Sports & Events Center | city/location unconfirmed |
| Peak Soccer Club (formerly Utah Surf Davis) | specific city + indoor address unconfirmed |

## Test plan (TDD, failing-first — per CONTRIBUTING.md)

Add an integration test in the existing suite that targets **kickr-test** (uses the
service-role fixture pattern in `tests/support/fixtures.ts`). Written failing-first, before the
migrations.

Assertions:

1. **Columns exist** — `information_schema.columns` shows `zip`, `facility_type`, `tier`,
   `offerings`, `source`, `verified` on `public.facilities` with expected types and
   `verified` default `false`.
2. **Row count** — exactly 33 rows with `source = 'municipal-sweep-2026-07'` (assumes the
   clean kickr-test baseline; the name+city dedup guard means a pre-existing match would skip a
   row, so a failure here also flags an unexpected duplicate).
3. **Verified split** — 24 rows `verified = true`, 9 rows `verified = false`.
4. **Spot-check** — a sampled row (e.g. "Sport City Utah") has correct `address`, `city`,
   `zip`, `facility_type`, `tier`, and a non-empty `offerings` array.
5. **Idempotency** — running the seed twice does not increase the row count.
6. **Claimable** — `list_claimable_facilities` returns the seeded rows (they are `draft`, not
   `archived`).

**Auth note:** the DB suite must sign in **once per user per suite** to avoid the Supabase
Auth token rate limit (established convention). Column/row assertions can use the service-role
client and need no auth; the `list_claimable_facilities` check needs one authed session.

## Dependencies & risks

- **Claimability on prod is not free yet.** The `facility_claims` migration
  (`supabase/pending/20260720154500_facility_claims.sql`) is applied to kickr-test but **prod
  promotion is pending founder approval**. On kickr-test the claim flow is live, so seeded rows
  are claimable there now. This spec does not touch prod.
- **Geo required to publish.** `publish_facility()` hard-requires `address` + `lat` + `lng` +
  ≥1 active field + ≥1 availability rule. Seeded rows stay `draft` until Slice 3 geocodes them.
- **Canonical migration home is the iOS repo.** When this eventually promotes to prod, the
  migrations must be recorded there too. Out of scope for this kickr-test pass, but noted so it
  isn't forgotten.
- **Type regeneration.** New columns require updating `database.types.ts` / the `Facility`
  type; a mechanical step captured in the implementation plan.

## Rollout (this slice)

1. Write the failing integration test (columns + counts + split + idempotency + claimable).
2. Author `20260721120000_facilities_directory_columns.sql` (ALTER).
3. Author `20260721120100_seed_facilities_utah_sweep.sql` (guarded inserts, 33 rows).
4. Apply both to kickr-test; regenerate types.
5. Run the integration suite green.
6. Stop. Slices 2 (verification UI) and 3 (geocode + publish + prod promotion) are separate
   specs.
