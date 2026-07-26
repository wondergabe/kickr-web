# CMS Operator Isolation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the page-authoring CMS onto its own host behind its own credential, so a facility-manager login can never reach it.

**Architecture:** Three independent layers. A new `cms_operators` table and `is_cms_operator()` predicate split the operator role in two, so the CMS and the claims/verify queues stop sharing a permission. The proxy gains a `cms` host mode; CMS routes relocate out of `/admin` and 404 on the portal host. An edge credential (Vercel Password Protection) sits in front of the CMS deployment.

**Tech Stack:** Next.js 16.2.10 (`proxy.ts`, the renamed Middleware), React 19.2.4, Supabase (`@supabase/ssr`), Postgres RLS + `SECURITY DEFINER` RPCs, Vitest.

**Spec:** `docs/superpowers/specs/2026-07-26-cms-operator-isolation-design.md`

## Global Constraints

- **Read the Next.js docs before writing routing code.** `node_modules/next/dist/docs/` — this version renames Middleware to **proxy** (`16-proxy.md`). Do not write a `middleware.ts`.
- **TDD, always.** Red → green → refactor, per `CONTRIBUTING.md` §1. Every task below starts with a failing test.
- **Migrations touch `kickr-test` first**, then the DB suite runs, then founder approval, then prod. Prod is never the first environment (`CONTRIBUTING.md` §3).
- **Never point tests at prod.** Test helpers refuse the prod project ref; keep it that way.
- **CMS operator identity:** `gabriel688466@gmail.com` = `0e003e0f-017d-43d9-acaa-fc88f6259bb1`.
- **Portal operator identity:** `gabe.ramos097@gmail.com` = `b69163f3-e9d5-4b2a-b0b9-c8cec43b36cf`.
- **Verification command:** `npm run verify` (lint + typecheck + test).
- Prod project ref `xrduhifwueagtlwibhme`; test project ref `drcysaebqkelijbpxtln`.

---

## File Structure

**Created:**

| File | Responsibility |
|---|---|
| `supabase/pending/20260726100000_cms_operators_role_gate.sql` | `cms_operators` table + `is_cms_operator()` |
| `supabase/pending/20260726100100_cms_rpcs_use_cms_operator.sql` | Repoints 13 RPCs + 3 storage policies |
| `tests/db/cmsRole.integration.test.ts` | DB-level proof the two roles are disjoint |
| `src/lib/db/cmsOperator.ts` | `isCmsOperator()` — the TS-side gate |
| `src/app/cms/**` | Relocated CMS routes (from `src/app/admin/cms/**`) |
| `src/app/cms/layout.tsx` | CMS-zone shell — no portal navigation |
| `src/app/cms/login/**` | CMS sign-in surface, distinct from the portal's |
| `src/app/seo/**` | Relocated SEO routes (from `src/app/admin/seo/**`) |

**Modified:**

| File | Change |
|---|---|
| `src/lib/routing/hosts.ts` | `cms` mode + `isCmsPath` |
| `src/lib/routing/hosts.test.ts` | Coverage for both |
| `src/proxy.ts` | CMS host branch; 404 CMS paths on portal/apex |
| `src/proxy.server.test.ts` | Coverage for the above |
| `src/app/admin/layout.tsx:65-80` | Drop the SEO and Pages nav links |
| `docs/DEPLOY.md` | Document `portal.` and `cms.` (currently documents neither) |

---

## Task 1: The `cms_operators` role gate

Creates the second operator role. Backward-compatible on its own — nothing reads it yet — so it can land and be verified before anything depends on it.

**Files:**
- Create: `supabase/pending/20260726100000_cms_operators_role_gate.sql`
- Create: `tests/db/cmsRole.integration.test.ts`
- Modify: `tests/support/fixtures.ts` (add `seedCmsRoleFixture`)

**Interfaces:**
- Consumes: nothing.
- Produces: `public.cms_operators(user_id uuid primary key, created_at timestamptz)`; `public.is_cms_operator() returns boolean`.

- [ ] **Step 1: Read the model this mirrors**

Read `supabase/pending/20260719000000_portal_operators_and_role_gate.sql` and `tests/db/portalRole.integration.test.ts` in full. The new migration and test are deliberate mirrors — same shape, same grants, same RLS posture. Do not invent a different structure.

- [ ] **Step 2: Add the fixture**

The suite seeds **ephemeral users** through the service role and cleans them up — it never signs in as a real person. Add a fixture giving us one of each role, next to `seedPortalFixture` in `tests/support/fixtures.ts`:

```ts
export interface CmsRoleFixture {
  cmsOperator: TestUser;
  portalOperator: TestUser;
  cleanup: () => Promise<void>;
}

/**
 * Seeds one CMS operator and one portal operator — deliberately different users,
 * so tests can prove the two roles are disjoint in both directions.
 */
export async function seedCmsRoleFixture(): Promise<CmsRoleFixture> {
  const svc = serviceClient();

  const cmsOperator = await createConfirmedUser({ email: uniqueEmail("cmsop") });
  const portalOperator = await createConfirmedUser({ email: uniqueEmail("portalop") });

  const { error: cmsErr } = await svc
    .from("cms_operators")
    .insert({ user_id: cmsOperator.id });
  if (cmsErr) throw new Error(`seed cms operator failed: ${cmsErr.message}`);

  const { error: portalErr } = await svc
    .from("portal_operators")
    .insert({ user_id: portalOperator.id });
  if (portalErr) throw new Error(`seed portal operator failed: ${portalErr.message}`);

  return {
    cmsOperator,
    portalOperator,
    cleanup: async () => {
      // Users cascade to cms_operators / portal_operators.
      await Promise.all([deleteUser(cmsOperator.id), deleteUser(portalOperator.id)]);
    },
  };
}
```

- [ ] **Step 3: Write the failing DB test**

Create `tests/db/cmsRole.integration.test.ts`, matching the gate and lifecycle of `tests/db/portalRole.integration.test.ts` exactly:

```ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { seedCmsRoleFixture, type CmsRoleFixture } from "../support/fixtures";
import { signedInClient, anonClient } from "../support/testClients";

// Runs only with the service_role key present (local .env.test, or CI secret).
const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("is_cms_operator against kickr-test", () => {
  let fx: CmsRoleFixture;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("is true for a user with a cms_operators row", async () => {
    const cms = await signedInClient(fx.cmsOperator);
    expect((await cms.rpc("is_cms_operator")).data).toBe(true);
  });

  it("is false for a portal operator who is not a CMS operator", async () => {
    const portal = await signedInClient(fx.portalOperator);
    expect((await portal.rpc("is_cms_operator")).data).toBe(false);
  });

  it("is false for an anonymous caller", async () => {
    expect((await anonClient().rpc("is_cms_operator")).data).toBe(false);
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

```bash
npx vitest run tests/db/cmsRole.integration.test.ts
```

Expected: FAIL — the fixture's insert into `cms_operators` errors because the table does not exist yet. If the suite SKIPS, `SUPABASE_TEST_SERVICE_ROLE_KEY` is missing from `.env.test`; set it per `supabase/README.md` before continuing, because a skipped test proves nothing.

- [ ] **Step 5: Write the migration**

Create `supabase/pending/20260726100000_cms_operators_role_gate.sql`:

```sql
-- The CMS operator role — deliberately separate from portal_operators.
--
-- portal_operators gates the claims and facility-verification queues (surfaces
-- that administer facility managers). cms_operators gates the CMS and SEO
-- surfaces (which publish the public website). They were one role; splitting
-- them is the point of the 2026-07-26 CMS operator isolation spec. A portal
-- operator must NOT be able to publish, and a CMS operator must NOT be able to
-- review claims.

create table if not exists public.cms_operators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.cms_operators enable row level security;

drop policy if exists "cms operators read own row" on public.cms_operators;
create policy "cms operators read own row" on public.cms_operators
  for select to authenticated using (user_id = auth.uid());

grant select on public.cms_operators to authenticated;
grant all on public.cms_operators to service_role;

create or replace function public.is_cms_operator()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.cms_operators co
    where co.user_id = auth.uid()
  );
$function$;

revoke execute on function public.is_cms_operator() from public;
grant execute on function public.is_cms_operator() to anon, authenticated, service_role;
```

- [ ] **Step 6: Apply to kickr-test**

Apply the migration to `drcysaebqkelijbpxtln` only. No manual row insert is needed — the fixture seeds and cleans up its own operators. The **prod** row for `0e003e0f-017d-43d9-acaa-fc88f6259bb1` is seeded later, in Task 8, and must not be inserted on kickr-test (different `auth.users`; that UUID does not exist there).

- [ ] **Step 7: Run the test to verify it passes**

```bash
npx vitest run tests/db/cmsRole.integration.test.ts
```

Expected: 3 passed.

- [ ] **Step 8: Run the full suite for regressions**

```bash
npm run verify
```

Expected: all green. `portalRole.integration.test.ts` must be untouched and passing.

- [ ] **Step 9: Commit**

```bash
git add supabase/pending/20260726100000_cms_operators_role_gate.sql tests/db/cmsRole.integration.test.ts tests/support
git commit -m "CMS isolation 1: cms_operators role gate"
```

---

## Task 2: Repoint the CMS and SEO RPCs

Moves 13 functions and 3 storage policies from `is_portal_operator()` to `is_cms_operator()`. The claims and facility-verification RPCs are deliberately untouched.

**Files:**
- Create: `supabase/pending/20260726100100_cms_rpcs_use_cms_operator.sql`
- Modify: `tests/db/cmsRole.integration.test.ts`

**Interfaces:**
- Consumes: `is_cms_operator()` from Task 1.
- Produces: the 13 RPCs below now refuse a portal-only operator.

**The exact 13 functions** (verified identical on kickr-test and prod on 2026-07-26):

```
delete_cms_page(p_slug text)
delete_seo_faq(p_id uuid)
delete_seo_page_meta(p_path text)
delete_seo_pillar(p_slug text)
delete_seo_spoke(p_pillar_slug text, p_slug text)
get_cms_page(p_slug text)
list_all_cms_pages()
set_cms_page_status(p_slug text, p_status text)
upsert_cms_page(p_slug text, p_title text, p_meta_description text, p_og_image_url text, p_body_html text, p_body_json jsonb, p_status text, p_page_type text, p_author_name text, p_canonical_url text, p_noindex boolean, p_is_template boolean, p_template_label text)
upsert_seo_faq(p_group text, p_question text, p_answer text, p_sort_order integer, p_id uuid)
upsert_seo_page_meta(p_path text, p_title text, p_description text)
upsert_seo_pillar(p_slug text, p_title text, p_meta_description text, p_quick_answer text, p_anchor text, p_intro text[], p_sections jsonb, p_sort_order integer)
upsert_seo_spoke(p_pillar_slug text, p_slug text, p_title text, p_meta_description text, p_quick_answer text, p_anchor text, p_sections jsonb, p_date_published date, p_sort_order integer)
```

**Do NOT touch:** `list_facility_claims`, `review_facility_claim`, `list_unverified_facilities`, `update_facility_metadata`, `verify_facility`.

- [ ] **Step 1: Extend the DB test with the disjointness assertions**

Append to `tests/db/cmsRole.integration.test.ts`. These two tests are the regression that would catch a future change silently reunifying the roles — they matter more than any other assertion in this plan.

```ts
describe.runIf(canRun)("the two operator roles are disjoint", () => {
  let fx: CmsRoleFixture;

  beforeAll(async () => {
    fx = await seedCmsRoleFixture();
  }, 60000);

  afterAll(async () => {
    await fx?.cleanup();
  }, 60000);

  it("refuses a portal-only operator at a CMS write RPC", async () => {
    const portal = await signedInClient(fx.portalOperator);
    const { error } = await portal.rpc("upsert_seo_page_meta", {
      p_path: "/__role_split_probe",
      p_title: "probe",
      p_description: "probe",
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });

  it("refuses a CMS-only operator at a claims RPC", async () => {
    const cms = await signedInClient(fx.cmsOperator);
    const { error } = await cms.rpc("list_facility_claims");
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/not authorized/i);
  });
});
```

If the probe row survives a partial failure, `cleanup()` will not remove it — `seo_page_meta` is not user-scoped. Delete `/__role_split_probe` in the fixture's cleanup, or assert on a read-only RPC instead.

- [ ] **Step 2: Run to verify the first test fails**

```bash
npx vitest run tests/db/cmsRole.integration.test.ts
```

Expected: "refuses a portal-only operator at a CMS write RPC" FAILS (the RPC still accepts a portal operator, so `error` is null). The claims test should already pass — the CMS operator was never in `portal_operators`.

- [ ] **Step 3: Generate the migration body from the live definitions**

The 13 functions are redefined across four historical migrations (`20260724080000`, `20260725070000`, `20260725090000`, `20260726000000`), so the historical files are **not** the source of truth — only the current live definition is. Generate the new migration from kickr-test rather than hand-copying, which would silently revert later changes.

Run against `drcysaebqkelijbpxtln` and capture the single text column:

```sql
select string_agg(
         replace(pg_get_functiondef(p.oid), 'is_portal_operator()', 'is_cms_operator()'),
         E';\n\n' order by p.proname
       ) || ';' as migration_body
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prokind = 'f'
  and p.proname in (
    'delete_cms_page','delete_seo_faq','delete_seo_page_meta','delete_seo_pillar',
    'delete_seo_spoke','get_cms_page','list_all_cms_pages','set_cms_page_status',
    'upsert_cms_page','upsert_seo_faq','upsert_seo_page_meta','upsert_seo_pillar',
    'upsert_seo_spoke'
  );
```

Sanity-check the output before using it: it must contain exactly 13 `CREATE OR REPLACE FUNCTION` statements and **zero** remaining occurrences of `is_portal_operator`.

- [ ] **Step 4: Write the migration**

Create `supabase/pending/20260726100100_cms_rpcs_use_cms_operator.sql` with this header, then the generated body, then the storage policies:

```sql
-- Repoint the CMS + SEO surface from is_portal_operator() to is_cms_operator().
--
-- Bodies were generated from the live kickr-test definitions via
-- pg_get_functiondef, NOT hand-copied from the original migrations — these 13
-- functions are redefined across 20260724080000, 20260725070000, 20260725090000
-- and 20260726000000, so only the live definition is current.
--
-- CREATE OR REPLACE preserves existing privileges, so the original GRANT/REVOKE
-- lines are intentionally not repeated.
--
-- Deliberately NOT repointed: list_facility_claims, review_facility_claim,
-- list_unverified_facilities, update_facility_metadata, verify_facility. Those
-- stay on the portal role.

-- <<< generated body from Step 3 goes here >>>

-- Storage: the cms-media bucket follows the CMS role too.
drop policy if exists "cms-media operator insert" on storage.objects;
create policy "cms-media operator insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'cms-media' and public.is_cms_operator());

drop policy if exists "cms-media operator update" on storage.objects;
create policy "cms-media operator update" on storage.objects
  for update to authenticated
  using (bucket_id = 'cms-media' and public.is_cms_operator())
  with check (bucket_id = 'cms-media' and public.is_cms_operator());

drop policy if exists "cms-media operator delete" on storage.objects;
create policy "cms-media operator delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cms-media' and public.is_cms_operator());
```

- [ ] **Step 5: Apply to kickr-test and verify nothing was missed**

Apply, then confirm the only remaining references are the five portal functions:

```sql
select p.proname
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
  and p.proname <> 'is_portal_operator'
  and pg_get_functiondef(p.oid) like '%is_portal_operator%'
order by 1;
```

Expected on kickr-test, exactly: `list_facility_claims`, `list_unverified_facilities`, `review_facility_claim`, `update_facility_metadata`, `verify_facility`.

- [ ] **Step 6: Run the tests to verify they pass**

```bash
npm run verify
```

Expected: all green, including `cmsPages.integration.test.ts` and `seoContent.integration.test.ts`. If those two now fail, their fixture signs in as a portal operator and must be updated to the CMS operator — that is a correct consequence of this change, not a regression.

- [ ] **Step 7: Commit**

```bash
git add supabase/pending/20260726100100_cms_rpcs_use_cms_operator.sql tests/db/cmsRole.integration.test.ts tests/db
git commit -m "CMS isolation 2: repoint CMS+SEO RPCs to is_cms_operator"
```

---

## Task 3: The `isCmsOperator()` TypeScript gate

**Files:**
- Create: `src/lib/db/cmsOperator.ts`
- Create: `src/lib/db/cmsOperator.test.ts`
- Modify: `src/app/admin/cms/page.tsx:14`, `src/app/admin/cms/new/page.tsx:12`, `src/app/admin/cms/[slug]/page.tsx:18`, `src/app/admin/seo/page.tsx:28`

**Interfaces:**
- Consumes: `is_cms_operator()` RPC (Task 1).
- Produces: `isCmsOperator(supabase: SupabaseClient<Database>): Promise<boolean>`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/db/cmsOperator.test.ts`. Mirror the fail-closed contract of `isOperator` (`src/lib/db/claims.ts:145-149`).

```ts
import { describe, it, expect, vi } from "vitest";
import { isCmsOperator } from "./cmsOperator";

function client(result: { data: unknown; error: unknown }) {
  return { rpc: vi.fn().mockResolvedValue(result) } as never;
}

describe("isCmsOperator", () => {
  it("is true only when the RPC returns exactly true", async () => {
    expect(await isCmsOperator(client({ data: true, error: null }))).toBe(true);
  });

  it("is false when the RPC returns false", async () => {
    expect(await isCmsOperator(client({ data: false, error: null }))).toBe(false);
  });

  it("fails closed when the RPC errors", async () => {
    expect(
      await isCmsOperator(client({ data: true, error: { message: "boom" } })),
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

```bash
npx vitest run src/lib/db/cmsOperator.test.ts
```

Expected: FAIL — cannot resolve `./cmsOperator`.

- [ ] **Step 3: Implement**

Create `src/lib/db/cmsOperator.ts`:

```ts
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * True when the signed-in user may author the public website.
 *
 * Deliberately NOT the same role as isOperator() (`portal_operators`), which
 * gates the claims and verification queues. Splitting the two is the point of
 * the CMS operator isolation spec — a facility-portal operator must not be able
 * to publish. Fails closed on RPC error.
 */
export async function isCmsOperator(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_cms_operator");
  if (error) return false;
  return data === true;
}
```

- [ ] **Step 4: Run to verify it passes**

```bash
npx vitest run src/lib/db/cmsOperator.test.ts
```

Expected: 3 passed.

- [ ] **Step 5: Repoint the four page guards**

In each of `src/app/admin/cms/page.tsx`, `src/app/admin/cms/new/page.tsx`, `src/app/admin/cms/[slug]/page.tsx`, and `src/app/admin/seo/page.tsx`, replace the `isOperator` import from `@/lib/db/claims` with `isCmsOperator` from `@/lib/db/cmsOperator`, and update the call. Keep each file's existing failure behavior exactly as-is — `notFound()` in the three CMS pages, whatever `seo/page.tsx:28` already does. Do not "improve" it.

Regenerate types first so `rpc("is_cms_operator")` typechecks:

```bash
npx supabase gen types typescript --project-id drcysaebqkelijbpxtln > src/lib/supabase/database.types.ts
```

- [ ] **Step 6: Verify**

```bash
npm run verify
```

Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add src/lib/db/cmsOperator.ts src/lib/db/cmsOperator.test.ts src/lib/supabase/database.types.ts src/app/admin/cms src/app/admin/seo
git commit -m "CMS isolation 3: isCmsOperator gate on CMS+SEO pages"
```

---

## Task 4: `cms` host mode and `isCmsPath`

Pure routing logic, no I/O.

**Files:**
- Modify: `src/lib/routing/hosts.ts`
- Modify: `src/lib/routing/hosts.test.ts`

**Interfaces:**
- Produces: `HostRouting` gains `{ mode: "cms"; apexHost: string }`; `isCmsPath(pathname: string): boolean`.

- [ ] **Step 1: Write the failing tests**

Append to `src/lib/routing/hosts.test.ts`:

```ts
describe("resolveHostRouting — CMS host", () => {
  it("classifies the cms subdomain and derives its apex", () => {
    expect(resolveHostRouting("cms.getkickr.com")).toEqual({
      mode: "cms",
      apexHost: "getkickr.com",
    });
  });

  it("ignores port and case", () => {
    expect(resolveHostRouting("CMS.GetKickr.com:443")).toEqual({
      mode: "cms",
      apexHost: "getkickr.com",
    });
  });

  it("does not match the prefix inside a longer label", () => {
    expect(resolveHostRouting("notcms.getkickr.com")).toEqual({
      mode: "apex",
      portalHost: "portal.notcms.getkickr.com",
    });
  });

  it("keeps cms previews single-host", () => {
    expect(resolveHostRouting("cms.localhost:3210")).toEqual({ mode: "single" });
  });
});

describe("isCmsPath", () => {
  it("matches the CMS and SEO trees and the CMS login", () => {
    expect(isCmsPath("/cms")).toBe(true);
    expect(isCmsPath("/cms/some-slug")).toBe(true);
    expect(isCmsPath("/cms/login")).toBe(true);
    expect(isCmsPath("/seo")).toBe(true);
  });

  it("does not match portal or marketing paths", () => {
    expect(isCmsPath("/admin")).toBe(false);
    expect(isCmsPath("/admin/cms")).toBe(false);
    expect(isCmsPath("/login")).toBe(false);
    expect(isCmsPath("/facilities")).toBe(false);
    expect(isCmsPath("/")).toBe(false);
  });
});
```

Add `isCmsPath` to the import on line 2.

- [ ] **Step 2: Run to verify it fails**

```bash
npx vitest run src/lib/routing/hosts.test.ts
```

Expected: FAIL — `isCmsPath is not a function`.

- [ ] **Step 3: Implement**

In `src/lib/routing/hosts.ts`, extend the union, add the prefix constant, and check `cms.` **before** `portal.`:

```ts
export type HostRouting =
  | { mode: "single" }
  | { mode: "portal"; apexHost: string }
  | { mode: "apex"; portalHost: string }
  | { mode: "cms"; apexHost: string };

const PORTAL_PREFIX = "portal.";
const CMS_PREFIX = "cms.";
```

In `resolveHostRouting`, immediately after the `isNonSplitHost` guard:

```ts
  if (h.startsWith(CMS_PREFIX)) {
    return { mode: "cms", apexHost: h.slice(CMS_PREFIX.length) };
  }
```

Then append:

```ts
/**
 * True for paths that belong to the CMS zone — the surfaces that author the
 * public website. Served ONLY on the `cms.` host; 404 everywhere else.
 *
 * `/cms/login` is a static segment and therefore wins over `/cms/[slug]`, which
 * means `login` is a reserved CMS page slug. See the test in
 * `src/proxy.server.test.ts` that pins this.
 */
export function isCmsPath(pathname: string): boolean {
  return (
    pathname === "/cms" ||
    pathname.startsWith("/cms/") ||
    pathname === "/seo" ||
    pathname.startsWith("/seo/")
  );
}
```

- [ ] **Step 4: Run to verify it passes**

```bash
npx vitest run src/lib/routing/hosts.test.ts
```

Expected: all passed, including the pre-existing portal and apex tests unmodified.

- [ ] **Step 5: Commit**

```bash
git add src/lib/routing/hosts.ts src/lib/routing/hosts.test.ts
git commit -m "CMS isolation 4: cms host mode and isCmsPath"
```

---

## Task 5: Proxy routing for the CMS host

**Files:**
- Modify: `src/proxy.ts`
- Modify: `src/proxy.server.test.ts`

**Interfaces:**
- Consumes: `isCmsPath`, `HostRouting.cms` (Task 4).
- Produces: `CMS_LOGIN_PATH = "/cms/login"` and `DEFAULT_CMS_PATH = "/cms"`, exported from `src/lib/auth/adminGuard.ts`.

- [ ] **Step 1: Write the failing tests**

Append to `src/proxy.server.test.ts`, reusing its existing `req()` helper and `updateSession` mock:

```ts
const CMS_HOST = "cms.getkickr.com";

describe("proxy — CMS host", () => {
  it("redirects an unauthenticated visitor to the CMS login with returnTo", async () => {
    const res = await proxy(req("/cms", CMS_HOST));
    expect(res.status).toBe(307);
    const loc = new URL(res.headers.get("location")!);
    expect(loc.host).toBe(CMS_HOST);
    expect(loc.pathname).toBe("/cms/login");
    expect(loc.searchParams.get("returnTo")).toBe("/cms");
  });

  it("serves the CMS login itself without a session", async () => {
    const res = await proxy(req("/cms/login", CMS_HOST));
    expect(res.status).toBe(200);
  });

  it("sends marketing paths back to the apex", async () => {
    const res = await proxy(req("/facilities", CMS_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });

  it("sends portal paths back to the apex", async () => {
    const res = await proxy(req("/admin", CMS_HOST));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).host).toBe("getkickr.com");
  });
});

describe("proxy — CMS paths are not served off the CMS host", () => {
  it("404s CMS paths on the portal host", async () => {
    updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: "u1" },
    });
    const res = await proxy(req("/cms", PORTAL_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });

  it("404s CMS paths on the apex host", async () => {
    const res = await proxy(req("/seo", APEX_HOST));
    expect(res.status).toBe(404);
    expect(res.headers.get("location")).toBeNull();
  });
});
```

The `location` assertions are the point: a redirect would advertise that the CMS host exists. A 404 must not.

- [ ] **Step 2: Run to verify it fails**

```bash
npx vitest run src/proxy.server.test.ts
```

Expected: the CMS-host tests fail (currently `cms.getkickr.com` resolves to `apex` and `/cms` renders).

- [ ] **Step 3: Add the path constants**

In `src/lib/auth/adminGuard.ts`, append:

```ts
/** The CMS zone's sign-in surface — deliberately not the portal's LOGIN_PATH. */
export const CMS_LOGIN_PATH = "/cms/login";

/** Where the CMS host's root lands. */
export const DEFAULT_CMS_PATH = "/cms";

/** The `/cms/login` URL for an unauthenticated CMS visitor, preserving returnTo. */
export function cmsLoginRedirectUrl(pathname: string, base: URL): URL {
  const url = new URL(CMS_LOGIN_PATH, base);
  url.searchParams.set(RETURN_TO_PARAM, pathname);
  return url;
}
```

- [ ] **Step 4: Implement the proxy branch**

In `src/proxy.ts`, update the imports, then add the `cms` branch **before** the `portal` branch, and the 404 guards inside `portal` and `apex`:

```ts
  if (routing.mode === "cms") {
    // Only the CMS zone lives here; everything else belongs to the apex.
    if (pathname !== "/" && !isCmsPath(pathname)) {
      return NextResponse.redirect(hostSwap(request, routing.apexHost));
    }
    const gatePath = pathname === "/" ? DEFAULT_CMS_PATH : pathname;
    const { response, user } = await updateSession(request);

    if (gatePath !== CMS_LOGIN_PATH && !user) {
      return NextResponse.redirect(cmsLoginRedirectUrl(gatePath, request.nextUrl));
    }
    if (pathname === "/") {
      const rewrite = NextResponse.rewrite(new URL(DEFAULT_CMS_PATH, request.url));
      response.cookies.getAll().forEach((cookie) => rewrite.cookies.set(cookie));
      return rewrite;
    }
    return response;
  }
```

Add as the first statement inside both the `portal` and `apex` branches:

```ts
    // The CMS is not served here, and a redirect would advertise where it is.
    if (isCmsPath(pathname)) return new NextResponse(null, { status: 404 });
```

In the single-host fallthrough, widen the protected set so dev and previews still gate the CMS:

```ts
  if (!isProtectedAdminPath(pathname) && !isCmsPath(pathname)) {
    return NextResponse.next();
  }
  const { response, user } = await updateSession(request);
  if (!user) {
    return NextResponse.redirect(
      isCmsPath(pathname)
        ? cmsLoginRedirectUrl(pathname, request.nextUrl)
        : loginRedirectUrl(pathname, request.nextUrl),
    );
  }
  return response;
```

Guard `/cms/login` in single-host mode too, or dev sign-in becomes an infinite redirect: add `pathname !== CMS_LOGIN_PATH &&` to the `!user` condition.

- [ ] **Step 5: Run to verify it passes**

```bash
npx vitest run src/proxy.server.test.ts
```

Expected: all passed, existing portal/apex/single tests unmodified.

- [ ] **Step 6: Commit**

```bash
git add src/proxy.ts src/proxy.server.test.ts src/lib/auth/adminGuard.ts
git commit -m "CMS isolation 5: proxy serves the CMS host, 404s it elsewhere"
```

---

## Task 6: Relocate the CMS and SEO routes

Mechanical move of 22 files out of `/admin`, plus a CMS-zone layout that does not render portal navigation.

**Files:**
- Move: `src/app/admin/cms/**` → `src/app/cms/**` (15 files)
- Move: `src/app/admin/seo/**` → `src/app/seo/**` (7 files)
- Create: `src/app/cms/layout.tsx`
- Modify: `src/app/admin/layout.tsx:65-80`

- [ ] **Step 1: Move the directories with git**

```bash
git mv src/app/admin/cms src/app/cms
git mv src/app/admin/seo src/app/seo
```

Using `git mv` (not delete-and-create) keeps the history attached to these files.

- [ ] **Step 2: Update the internal links**

Eight code references, verified present on 2026-07-26:

| File | Line | Change |
|---|---|---|
| `src/app/cms/actions.ts` | 18 | `revalidatePath("/admin/cms")` → `revalidatePath("/cms")` |
| `src/app/cms/actions.ts` | 109 | `redirect("/admin/cms")` → `redirect("/cms")` |
| `src/app/cms/new/page.tsx` | 16 | `href="/admin/cms"` → `href="/cms"` |
| `src/app/cms/page.tsx` | 28 | `href="/admin/cms/new"` → `href="/cms/new"` |
| `src/app/cms/page.tsx` | 35 | `href="/admin/cms/new"` → `href="/cms/new"` |
| `src/app/cms/page.tsx` | 43 | `` href={`/admin/cms/${p.slug}`} `` → `` href={`/cms/${p.slug}`} `` |
| `src/app/cms/PageForm.tsx` | 46 | `` router.replace(`/admin/cms/${state.slug}`) `` → `` router.replace(`/cms/${state.slug}`) `` |
| `src/app/admin/layout.tsx` | 65-80 | Delete both the SEO and Pages `<Link>` blocks entirely |

Also update the five stale comments referencing `/admin/seo` in `src/app/page.tsx:25`, `src/app/facilities/page.tsx:27`, `src/app/resources/page.tsx:17`, `src/app/resources/sitemap.ts:12`, and `src/app/resources/[pillar]/page.tsx:21`. They are comments, not code, but leaving them pointing at a dead route is exactly the sort of rot that misleads the next reader.

Confirm none remain:

```bash
grep -rn "/admin/cms\|/admin/seo" src/
```

Expected: no output.

- [ ] **Step 3: Add the CMS layout**

Create `src/app/cms/layout.tsx`. It must set `robots: { index: false, follow: false }` — the CMS is never indexed — and must **not** reuse `src/app/admin/layout.tsx`'s header, whose whole purpose is portal navigation. Model the shell on the admin layout's structure (`Container`, `KickrMark`, `SignOutButton`) but link only within the CMS zone.

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { KickrMark } from "@/components/brand/KickrMark";
import { Container } from "@/components/ui/Container";
import { SignOutButton } from "../admin/SignOutButton";

// The CMS is private: never indexed, never in a sitemap. Child pages inherit
// this unless they explicitly override robots — don't.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <Container>
          <div className="flex h-16 items-center justify-between gap-4">
            <Link href="/cms" aria-label="kickr CMS — home" className="inline-flex items-center gap-2.5">
              <KickrMark size={32} title={null} />
              <span className="text-2xl font-extrabold lowercase tracking-[-0.045em]">kickr</span>
              <span className="mt-1 rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand-600">
                CMS
              </span>
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/seo" className="hidden text-sm font-medium text-muted hover:text-foreground sm:block">
                SEO
              </Link>
              <SignOutButton />
            </div>
          </div>
        </Container>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
```

If `SignOutButton` redirects to `/login`, give the CMS zone its own variant redirecting to `/cms/login` — otherwise signing out of the CMS bounces the operator to the portal's door.

- [ ] **Step 4: Verify**

```bash
npm run verify
```

Expected: all green. `src/app/cms/fields/TableField.test.tsx` and `src/app/seo/sectionsText.test.ts` moved with their subjects and must still pass.

- [ ] **Step 5: Commit**

```bash
git add -A src/app
git commit -m "CMS isolation 6: relocate CMS and SEO routes out of /admin"
```

---

## Task 7: The CMS sign-in surface

**Files:**
- Create: `src/app/cms/login/page.tsx`, `src/app/cms/login/actions.ts`, `src/app/cms/login/LoginForm.tsx`
- Create: `src/app/cms/login/actions.server.test.ts`

**Interfaces:**
- Consumes: `isCmsOperator` (Task 3), `safeReturnTo`, `CMS_LOGIN_PATH` (Task 5).
- Produces: `login(prev, formData)` server action for the CMS zone.

- [ ] **Step 1: Read the model**

Read `src/app/login/actions.ts` and `src/app/login/actions.server.test.ts` in full. The CMS action is the same shape with one substitution: `isCmsOperator` replaces `hasPortalAccess`, and there is no `playerAccount` branch — the CMS has nothing to redirect a non-operator toward.

- [ ] **Step 2: Write the failing test**

Create `src/app/cms/login/actions.server.test.ts`, mirroring the existing test's Supabase mocking:

```ts
it("signs out and returns a generic error for a non-CMS-operator", async () => {
  // signInWithPassword succeeds; is_cms_operator returns false.
  const state = await login({}, form({ email: "a@b.c", password: "pw" }));
  expect(signOut).toHaveBeenCalled();
  expect(state.error).toBe("Invalid email or password.");
});

it("returns the identical message for a wrong password", async () => {
  // signInWithPassword errors.
  const state = await login({}, form({ email: "a@b.c", password: "wrong" }));
  expect(state.error).toBe("Invalid email or password.");
});
```

The two messages being byte-identical is the assertion that matters — it is what stops the CMS login from revealing which accounts exist.

- [ ] **Step 3: Run to verify it fails**

```bash
npx vitest run src/app/cms/login/actions.server.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 4: Implement the action**

```ts
"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeReturnTo, DEFAULT_CMS_PATH } from "@/lib/auth/adminGuard";
import { isCmsOperator } from "@/lib/db/cmsOperator";

export type CmsLoginState = { error?: string };

/**
 * Signs a CMS operator in.
 *
 * Every failure — unknown email, wrong password, or a valid credential that is
 * not a CMS operator — returns the identical message, so this login never
 * reveals which accounts exist. A manager or player credential is valid against
 * the shared Supabase auth pool, so the operator check and the signOut() below
 * are what actually keep them out.
 */
export async function login(
  _prev: CmsLoginState,
  formData: FormData,
): Promise<CmsLoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const returnTo = safeReturnTo(formData.get("returnTo")?.toString());

  if (!email || !password) {
    return { error: "Enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Invalid email or password." };
  }

  if (!(await isCmsOperator(supabase))) {
    await supabase.auth.signOut();
    return { error: "Invalid email or password." };
  }

  redirect(returnTo);
}
```

`safeReturnTo` falls back to `/admin`, which is wrong for this zone. Either add a `safeCmsReturnTo` defaulting to `DEFAULT_CMS_PATH` or pass an explicit fallback — do not leave a CMS login that can bounce the operator to the portal.

- [ ] **Step 5: Build the page and form**

Model `src/app/cms/login/page.tsx` and `LoginForm.tsx` on `src/app/login/page.tsx` and `src/app/login/LoginForm.tsx`. Requirements: `robots: { index: false, follow: false }`; **no** "create an account" link; **no** "forgot password" link (§5.3 — recovery is done by the owner through the Supabase dashboard).

- [ ] **Step 6: Verify**

```bash
npm run verify
```

- [ ] **Step 7: Commit**

```bash
git add src/app/cms/login src/lib/auth/adminGuard.ts
git commit -m "CMS isolation 7: operator-only CMS sign-in surface"
```

---

## Task 8: Deployment runbook

**Files:**
- Modify: `docs/DEPLOY.md`

- [ ] **Step 1: Document all three hosts**

`docs/DEPLOY.md` currently documents only `getkickr.com` and `www` — neither `portal.` (live since before this work) nor `cms.`. Add a section covering:

- The three hosts and which Vercel project serves each.
- The CNAME records at **SiteGround** (nameservers are `ns1/ns2.siteground.net`, not Cloudflare): `portal` and `cms` → `cname.vercel-dns.com`.
- Supabase Auth redirect-URL allowlist must include `https://cms.getkickr.com/**`.
- The §7 provisioning runbook: Vercel password → operator account → `cms_operators` row. Call out that the row goes in `cms_operators`, **not** `portal_operators`.

- [ ] **Step 2: Document the manual steps (owner-performed)**

These are not code and must not be attempted by an agent:

1. Create the second Vercel project from this repo, attach `cms.getkickr.com`.
2. Add the CNAME at SiteGround; wait for the certificate.
3. **Step 0 from the spec:** Vercel → CMS project → Settings → Deployment Protection. If Password Protection is available, enable it. If not, implement Appendix A of the spec — that is a separate plan.
4. Apply both migrations to prod, with the `cms_operators` insert for `0e003e0f-017d-43d9-acaa-fc88f6259bb1` **in the same transaction** as the RPC repointing.

- [ ] **Step 3: Document the acceptance checks**

```
- [ ] cms.getkickr.com/cms redirects to /cms/login when signed out
- [ ] gabriel688466@gmail.com signs in and can publish
- [ ] gabe.ramos097@gmail.com is REFUSED at cms.getkickr.com/cms/login
- [ ] portal.getkickr.com/cms returns 404 (not a redirect)
- [ ] getkickr.com/seo returns 404 (not a redirect)
- [ ] A portal session does not grant CMS access
- [ ] gabe.ramos097@gmail.com can still use /admin/claims and /admin/facilities/verify
- [ ] getkickr.com and www still load, unprotected
```

- [ ] **Step 4: Commit**

```bash
git add docs/DEPLOY.md
git commit -m "CMS isolation 8: document the three-host deploy and CMS provisioning"
```

---

## Self-Review

**Spec coverage:**

| Spec section | Task |
|---|---|
| §4.2 Layer 1 (Vercel Password Protection) | 8 (manual) |
| §4.3 Layer 2 operator-only login | 7 |
| §4.4 Operator identity | Done 2026-07-26; seeded in 1 and 8 |
| §5 Routing, relocation, 404s | 4, 5, 6 |
| §5.4 Vercel topology + CNAME | 8 (manual) |
| §6.1 Migration | 1 |
| §6.2 RPC repointing | 2 |
| §7 Provisioning runbook | 8 |
| §8 Testing | 1, 2, 4, 5, 7 |
| §9 Deployment sequence | 8 |
| §10 Error handling (fail-closed) | 3 |
| Appendix A | Out of scope — separate plan, only if Step 0 requires it |

**Known gap, deliberate:** Appendix A (the proxy gate fallback) is not planned here. It is only needed if Vercel Password Protection is unavailable, which is unknown until the Step 0 check in Task 8. Planning both branches would mean writing a task that is discarded either way.

**Type consistency:** `isCmsOperator` (Task 3) is the name used in Tasks 6 and 7. `isCmsPath` (Task 4) is used in Task 5. `CMS_LOGIN_PATH` / `DEFAULT_CMS_PATH` / `cmsLoginRedirectUrl` are defined in Task 5 Step 3 and consumed in Task 5 Step 4 and Task 7.

**Ordering:** Tasks 1–3 are backward-compatible with the current single-host CMS and can land and be verified before any routing changes. Task 6 must follow Task 5, or the relocated routes are unreachable.
