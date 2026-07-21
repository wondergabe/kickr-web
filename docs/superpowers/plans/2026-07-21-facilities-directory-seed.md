# Facilities Directory Columns + Utah Sweep Seed — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the kickr-test `facilities` table with directory metadata and seed ~33 real Utah indoor-soccer facilities as claimable drafts.

**Architecture:** Two additive SQL migrations in `supabase/pending/` — one DDL (`ALTER TABLE`), one DML (idempotent guarded `INSERT`) — dress-rehearsed against **kickr-test** via the Supabase MCP, verified by a new vitest integration test, with `database.types.ts` regenerated to match. No prod, no UI, no geocoding (those are later slices).

**Tech Stack:** PostgreSQL 17 (Supabase), `@supabase/supabase-js` typed client, vitest integration tests against kickr-test, Supabase MCP (`apply_migration`, `generate_typescript_types`).

**Spec:** [docs/superpowers/specs/2026-07-21-facilities-directory-seed-design.md](../specs/2026-07-21-facilities-directory-seed-design.md)

## Global Constraints

- **Target environment: kickr-test ONLY** (project ref `drcysaebqkelijbpxtln`). Do not touch prod (`xrduhifwueagtlwibhme`).
- **Migrations** live in `supabase/pending/` with dated `YYYYMMDDHHMMSS_<name>.sql` filenames and are applied to kickr-test via the Supabase MCP `apply_migration` tool (per `supabase/README.md`).
- **Schema additions are additive and nullable/defaulted** so the iOS app's existing `facilities` reads never break.
- **`src/lib/supabase/database.types.ts` is generated, not hand-edited** — regenerate via the Supabase MCP `generate_typescript_types` against kickr-test after the DDL migration (the file header says so). Task 1 shows the exact expected block as a fallback.
- **TDD, failing-first.** Every code change starts with a red test.
- **DB-suite auth rule:** sign in **once per user per suite** — the Supabase Auth token endpoint is rate-limited.
- **Tests only run when `SUPABASE_TEST_SERVICE_ROLE_KEY` is set** (local `.env.test`); otherwise `describe.runIf(canRun)` skips them silently.
- **Branch, don't commit to `main`.** Do all work on a branch (e.g. `slice1-facilities-directory-seed`).

---

## File Structure

- `supabase/pending/20260721120000_facilities_directory_columns.sql` — **new.** `ALTER TABLE facilities` adds 6 columns. DDL only.
- `supabase/pending/20260721120100_seed_facilities_utah_sweep.sql` — **new.** One idempotent guarded `INSERT` of 33 rows. DML only.
- `tests/db/facilitiesDirectory.integration.test.ts` — **new.** Integration test: columns exist, 33 rows, 24/9 verified split, spot-check, idempotency, claimable.
- `src/lib/supabase/database.types.ts` — **modify** (regenerate). The `facilities` block (currently lines 83-124) gains the 6 columns.

**Precondition (do this once before Task 1):** confirm `.env.test` has `SUPABASE_TEST_SERVICE_ROLE_KEY` (plus the kickr-test URL + anon key) so the new tests actually execute rather than skip. Quick check: `node -e "require('dotenv').config({path:'.env.test'}); console.log(!!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY)"` should print `true`. (If the repo loads test env differently, mirror how the existing `tests/db/*.integration.test.ts` suite gets its key.)

---

## Task 1: Add directory columns to `facilities` (schema + types)

**Files:**
- Create: `supabase/pending/20260721120000_facilities_directory_columns.sql`
- Create: `tests/db/facilitiesDirectory.integration.test.ts`
- Modify: `src/lib/supabase/database.types.ts:83-124` (the `facilities` block)

**Interfaces:**
- Produces: 6 new columns on `public.facilities` — `zip text`, `facility_type text`, `tier smallint`, `offerings jsonb`, `source text`, `verified boolean NOT NULL DEFAULT false`. Task 2 relies on all six existing.

- [ ] **Step 1: Write the failing test** (create the file)

```ts
// tests/db/facilitiesDirectory.integration.test.ts
import { describe, it, expect } from "vitest";
import { serviceClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
const SOURCE = "municipal-sweep-2026-07";

describe.runIf(canRun)("facilities directory columns + Utah sweep seed (kickr-test)", () => {
  // Seed-state checks read via the service role: they verify migration effects
  // (schema + data), NOT RLS behavior, so bypassing RLS here is appropriate. The
  // RLS-sensitive claimable check (Task 2) goes through an authed anon client.
  const svc = serviceClient();

  it("facilities exposes the directory columns", async () => {
    const { error } = await svc
      .from("facilities")
      .select("id, zip, facility_type, tier, offerings, source, verified")
      .limit(1);
    expect(error).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/db/facilitiesDirectory.integration.test.ts -t "exposes the directory columns"`
Expected: **FAIL** — PostgREST error like `column facilities.zip does not exist`, so `error` is non-null and `expect(error).toBeNull()` fails. (If it SKIPS instead, `.env.test` isn't loaded — fix the precondition first.)

- [ ] **Step 3: Write the DDL migration**

```sql
-- supabase/pending/20260721120000_facilities_directory_columns.sql
-- Directory metadata for the facilities table (Slice 1).
-- Additive + nullable/defaulted -> safe for the iOS app's existing reads.

alter table public.facilities
  add column if not exists zip           text,
  add column if not exists facility_type text,     -- 'indoor_soccer' | 'futsal' | 'multi' | 'rec_center'
  add column if not exists tier          smallint, -- 1 dedicated | 2 rec center
  add column if not exists offerings     jsonb,    -- e.g. ["turf field","5v5 leagues"]
  add column if not exists source        text,     -- provenance, e.g. 'municipal-sweep-2026-07'
  add column if not exists verified      boolean not null default false;
```

- [ ] **Step 4: Apply the migration to kickr-test**

Use the Supabase MCP `apply_migration` tool:
- `project_id`: `drcysaebqkelijbpxtln`
- `name`: `facilities_directory_columns`
- `query`: the SQL from Step 3.

Expected: success (no error). `ADD COLUMN IF NOT EXISTS` makes it safe to re-run.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/db/facilitiesDirectory.integration.test.ts -t "exposes the directory columns"`
Expected: **PASS**.

- [ ] **Step 6: Regenerate `database.types.ts`**

Preferred: Supabase MCP `generate_typescript_types` (`project_id: drcysaebqkelijbpxtln`), then replace `src/lib/supabase/database.types.ts` with the output.

Fallback if MCP is unavailable — replace the `facilities:` block (currently `database.types.ts:83-124`) with this exact block (columns are alphabetized to match the generator):

```ts
      facilities: {
        Row: {
          address: string | null
          city: string | null
          contact_phone: string | null
          created_at: string
          facility_type: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          offerings: Json | null
          photo_url: string | null
          source: string | null
          status: Database["public"]["Enums"]["facility_status"]
          tier: number | null
          timezone: string
          verified: boolean
          zip: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          offerings?: Json | null
          photo_url?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["facility_status"]
          tier?: number | null
          timezone?: string
          verified?: boolean
          zip?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          contact_phone?: string | null
          created_at?: string
          facility_type?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          offerings?: Json | null
          photo_url?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["facility_status"]
          tier?: number | null
          timezone?: string
          verified?: boolean
          zip?: string | null
        }
        Relationships: []
      }
```

- [ ] **Step 7: Verify lint + typecheck + test are green**

Run: `npm run verify`
Expected: **PASS** (eslint clean, `tsc --noEmit` clean with the new columns typed, vitest green).

- [ ] **Step 8: Commit**

```bash
git add supabase/pending/20260721120000_facilities_directory_columns.sql \
        tests/db/facilitiesDirectory.integration.test.ts \
        src/lib/supabase/database.types.ts
git commit -m "Facilities directory (1/2): add zip/type/tier/offerings/source/verified columns on kickr-test"
```

---

## Task 2: Seed the 33 Utah sweep rows

**Files:**
- Create: `supabase/pending/20260721120100_seed_facilities_utah_sweep.sql`
- Modify: `tests/db/facilitiesDirectory.integration.test.ts` (append seed assertions)

**Interfaces:**
- Consumes: the 6 columns from Task 1; `list_claimable_facilities` RPC and the `ClaimableRow` shape `{ id, name, city, address, already_claimed }` (from the applied `facility_claims` migration); `createConfirmedUser`, `signedInClient`, `deleteUser` from `tests/support/testClients`.
- Produces: 33 `facilities` rows with `source = 'municipal-sweep-2026-07'`, 24 `verified=true` / 9 `verified=false`, all `status='draft'`.

- [ ] **Step 1: Write the failing seed tests** (append to the existing `describe` block, after the columns test)

```ts
  it("seeds 33 sweep rows split 24 verified / 9 unverified", async () => {
    const total = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE);
    expect(total.count).toBe(33);

    const verified = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE)
      .eq("verified", true);
    expect(verified.count).toBe(24);

    const unverified = await svc
      .from("facilities")
      .select("id", { count: "exact", head: true })
      .eq("source", SOURCE)
      .eq("verified", false);
    expect(unverified.count).toBe(9);
  });

  it("a seeded row carries the full directory payload", async () => {
    const { data, error } = await svc
      .from("facilities")
      .select("name, address, city, zip, facility_type, tier, offerings, verified, status")
      .eq("source", SOURCE)
      .eq("name", "Sport City Utah")
      .single();
    expect(error).toBeNull();
    expect(data).toMatchObject({
      address: "757 W 11400 S",
      city: "Draper",
      zip: "84020",
      facility_type: "multi",
      tier: 1,
      verified: true,
      status: "draft",
    });
    expect(Array.isArray(data!.offerings)).toBe(true);
    expect((data!.offerings as string[]).length).toBeGreaterThan(0);
  });

  it("the seed is idempotent (re-running must not duplicate)", async () => {
    // Two rows sharing a name+city would break the name+city anti-join guarantee.
    const { data } = await svc
      .from("facilities")
      .select("name, city")
      .eq("source", SOURCE);
    const keys = (data as Array<{ name: string; city: string | null }>).map(
      (r) => `${r.name.toLowerCase()}|${(r.city ?? "").toLowerCase()}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("exposes a seeded row to an authed user as claimable", async () => {
    // Get the seeded target's id (names aren't unique on shared kickr-test, so match by id).
    const target = await svc
      .from("facilities")
      .select("id")
      .eq("source", SOURCE)
      .eq("name", "Sport City Utah")
      .single();
    expect(target.error).toBeNull();

    const user = await createConfirmedUser();
    try {
      const client = await signedInClient(user); // sign in ONCE (auth rate limit)
      const { data, error } = await client.rpc("list_claimable_facilities", {
        p_query: "Sport City Utah",
      });
      expect(error).toBeNull();
      const ids = (data as Array<{ id: string }>).map((r) => r.id);
      expect(ids).toContain(target.data!.id);
    } finally {
      await deleteUser(user.id);
    }
  });
```

- [ ] **Step 2: Update the test's imports** (top of file)

Replace the import line from Task 1:

```ts
import { serviceClient } from "../support/testClients";
```

with:

```ts
import {
  serviceClient,
  createConfirmedUser,
  signedInClient,
  deleteUser,
} from "../support/testClients";
```

- [ ] **Step 3: Run the seed tests to verify they fail**

Run: `npx vitest run tests/db/facilitiesDirectory.integration.test.ts -t "seeds 33 sweep rows"`
Expected: **FAIL** — `total.count` is `0` (or whatever pre-existed; not 33), so `expect(total.count).toBe(33)` fails.

- [ ] **Step 4: Write the seed migration**

```sql
-- supabase/pending/20260721120100_seed_facilities_utah_sweep.sql
-- Seed the 2026-07 municipal indoor-soccer sweep (33 rows) into facilities.
-- Idempotent: guarded by a lower(name)+lower(city) anti-join, safe to re-run.
-- Rows land as status='draft' (claimable, not published — geocoding is Slice 3).

with seed_rows (name, address, city, zip, facility_type, tier, offerings, verified) as (
  values
    ('Just Futsal','212 W 1300 S','Salt Lake City','84115','futsal',1,'["futsal courts","open play","cafe/lounge"]',true),
    ('Futsal801','75 S 600 W','Salt Lake City','84101','futsal',1,'["2 futsal courts","academy","leagues"]',true),
    ('Salt Lake Indoor Soccer','4926 S Box Elder St','Murray','84107','indoor_soccer',1,'["2 full-size turf fields","5v5 leagues","open play","rentals"]',true),
    ('Let''s Play Soccer - West Jordan (Gardner Village)','1194 W 7800 S','West Jordan','84088','indoor_soccer',1,'["indoor turf","leagues","classes","rentals"]',true),
    ('Sport City Utah','757 W 11400 S','Draper','84020','multi',1,'["2 indoor soccer fields","4 futsal courts","adult/youth leagues","training"]',true),
    ('KidsUnited Orem','1355 W 800 N','Orem','84057','indoor_soccer',1,'["climate-controlled padded turf","youth classes"]',true),
    ('Lehi Legacy Center','123 N Center St','Lehi','84043','rec_center',2,'["youth/indoor soccer program"]',true),
    ('American Fork Fitness Center','454 N Center St','American Fork','84003','rec_center',2,'["gym indoor soccer"]',true),
    ('Pleasant Grove Recreation Center','547 S Locust Ave','Pleasant Grove','84062','rec_center',2,'["gym indoor soccer"]',true),
    ('Orem Family Fitness Center','575 W Center St','Orem','84057','rec_center',2,'["gym indoor soccer"]',true),
    ('Provo Indoor Soccer','1775 S East Bay Blvd','Provo','84606','indoor_soccer',1,'["indoor turf","leagues","open play","rentals","24hr"]',true),
    ('Peaks Arena (Peaks Ice Arena)','100 N Seven Peaks Blvd','Provo','84606','multi',1,'["indoor 6v6 turf","hosts Premier Club Soccer leagues"]',true),
    ('The Sports Hub','143 W 900 N','Springville','84663','indoor_soccer',1,'["indoor turf/futsal","adult+youth leagues","5v5 tournaments","rentals"]',true),
    ('Ogden Indoor Soccer','1036 Century Dr','Ogden',null,'indoor_soccer',1,'["turf fields (mini + big)","leagues","classes","rentals"]',true),
    ('Ultimate Indoor Soccer','2377 S 1900 W','Ogden',null,'indoor_soccer',1,'["indoor soccer","leagues"]',true),
    ('United Futsal Center','1966 N 400 E','North Ogden','84414','futsal',1,'["futsal turf","year-round play"]',true),
    ('Wasatch Indoor Facility','1188 Sportsplex Dr','Kaysville','84037','indoor_soccer',1,'["2 full-size indoor fields","adult/youth leagues","rentals"]',true),
    ('Hansen Family Sports Complex','220 E 2850 N','North Logan','84341','indoor_soccer',1,'["largest soccer-specific indoor field in Utah","youth/adult leagues","rentals"]',true),
    ('Basin Recreation Fieldhouse','1388 Center Dr','Park City','84098','rec_center',2,'["indoor turf field 30x75yd","open play","programs"]',true),
    ('Wasatch Recreation Center','345 W 600 S','Heber City','84032','rec_center',2,'["3 indoor turf fields","soccer/lacrosse/rugby"]',true),
    ('STG Soccer Skills','3087 S River Rd','St. George','84790','indoor_soccer',1,'["indoor turf field","youth/adult programs","pickup","private training"]',true),
    ('Reach Higher Athletics','1094 W 1600 S','St. George','84770','multi',1,'["futsal","indoor soccer","league host"]',true),
    ('Southern Utah Sports Academy','494 N 2150 W','Cedar City','84720','multi',1,'["sports gym","soccer","volleyball","basketball","leagues/events"]',true),
    ('Cedar Valley Fieldhouse','874 N Hwy 73 Bldg C-6','Fairfield','84013','indoor_soccer',1,'["full indoor turf field","rentals","youth/HS/adult/private training"]',true),
    ('Utah Indoor Soccer','1475 S 700 W','Salt Lake City','84104','indoor_soccer',1,'["turf field","leagues","rentals"]',false),
    ('Premier Indoor Soccer','292 S','Salt Lake City',null,'indoor_soccer',1,'["indoor soccer"]',false),
    ('Let''s Play Soccer - Murray',null,'Murray',null,'indoor_soccer',1,'["indoor turf","leagues"]',false),
    ('Dimple Dell Fitness & Recreation Center','10600 S 1000 E','Sandy','84094','rec_center',2,'["gym indoor soccer"]',false),
    ('J.L. Sorenson Recreation Center','5350 W Herriman Main St','Herriman','84096','rec_center',2,'["gym indoor soccer"]',false),
    ('La Roca FC - South Training Center',null,'Pleasant Grove',null,'indoor_soccer',1,'["turf training field","club indoor home"]',false),
    ('Soccer World Utah Futsal (@ Clearfield Aquatic Center)',null,'Clearfield',null,'futsal',2,'["futsal on the city rec courts"]',false),
    ('City of St. George Futsal (Little Valley)',null,'St. George',null,'futsal',2,'["adult futsal leagues"]',false),
    ('Cedar Valley SportsPlex',null,'Eagle Mountain',null,'indoor_soccer',1,'["indoor soccer field","multi-sport"]',false)
)
insert into public.facilities
  (name, address, city, zip, facility_type, tier, offerings, source, verified, status)
select
  r.name, r.address, r.city, r.zip, r.facility_type, r.tier,
  r.offerings::jsonb, 'municipal-sweep-2026-07', r.verified, 'draft'::public.facility_status
from seed_rows r
where not exists (
  select 1 from public.facilities f
  where lower(f.name) = lower(r.name)
    and lower(coalesce(f.city, '')) = lower(coalesce(r.city, ''))
);
```

- [ ] **Step 5: Apply the seed migration to kickr-test**

Supabase MCP `apply_migration`:
- `project_id`: `drcysaebqkelijbpxtln`
- `name`: `seed_facilities_utah_sweep`
- `query`: the SQL from Step 4.

Expected: success; 33 rows inserted (0 skipped on a clean kickr-test).

- [ ] **Step 6: Run the seed tests to verify they pass**

Run: `npx vitest run tests/db/facilitiesDirectory.integration.test.ts`
Expected: **PASS** — all five tests green (columns, count/split, payload, idempotency, claimable).

- [ ] **Step 7: Verify idempotency for real** (optional but recommended)

Re-apply the Step 4 migration once more via `apply_migration`, then re-run Step 6. Expected: still 33 rows, tests still green (the anti-join skips every row the second time).

- [ ] **Step 8: Full verify**

Run: `npm run verify`
Expected: **PASS** (lint, typecheck, full vitest suite).

- [ ] **Step 9: Commit**

```bash
git add supabase/pending/20260721120100_seed_facilities_utah_sweep.sql \
        tests/db/facilitiesDirectory.integration.test.ts
git commit -m "Facilities directory (2/2): seed 33 Utah sweep facilities as claimable drafts on kickr-test"
```

---

## Done / Not Done

**Done after this plan:** 33 facilities exist on kickr-test with directory metadata, split 24 verified / 9 needs-verification, all `draft` and claimable via `list_claimable_facilities`.

**Explicitly NOT done (later slices / passes):**
- Geocoding `latitude`/`longitude` + `publish_facility()` to make rows `active` (Slice 3).
- Operator verification-queue UI to flip `verified` / edit metadata (Slice 2).
- Prod promotion + recording the migrations in the iOS repo (`Game Finded/supabase/migrations/`), gated on the pending `facility_claims` prod approval.
- The 2 deferred rows (Riverbend, Peak Soccer Club) and re-confirming the 9 `needs_verification` addresses.
