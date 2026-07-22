# Facilities Verification Queue (Slice 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An operator-only `/admin/facilities/verify` queue on kickr-test that lists `verified=false` facilities, edits their directory metadata, and flips `verified` — via new `is_portal_operator()`-gated RPCs.

**Architecture:** Mirror the existing claims operator queue (`src/app/admin/claims/`): server-component page with a `notFound()` operator gate → `lib/db` reads → per-row `useActionState` form → `"use server"` actions → `lib/db` writes → `revalidatePath`, with new SECURITY DEFINER RPCs re-checking the operator gate. Three layers, three tasks: DB (RPCs) → `lib/db` wrappers → UI.

**Tech Stack:** PostgreSQL (Supabase), `@supabase/supabase-js` typed client, Next.js 16 App Router server components + server actions, vitest (two projects: `unit` jsdom, `server` node), Supabase MCP (`apply_migration`, `generate_typescript_types`).

**Spec:** [docs/superpowers/specs/2026-07-21-facilities-verification-queue-design.md](../specs/2026-07-21-facilities-verification-queue-design.md)

## Global Constraints

- **kickr-test ONLY** (project ref `drcysaebqkelijbpxtln`); never prod (`xrduhifwueagtlwibhme`). Migrations applied via Supabase MCP `apply_migration`.
- **Every new RPC:** `language plpgsql security definer set search_path to ''`; body starts `auth.uid()` null-check (`raise 'Not authenticated.'`) → `if not public.is_portal_operator() then raise 'Not authorized: portal operator required.'`; row mutations `raise 'Facility not found.'` when `not found`. Messages are user-facing (surfaced verbatim by the UI).
- **Every new RPC needs the grant block** (per `20260720200824_restrict_execute_on_privileged_functions.sql`): `revoke execute ... from public, anon;` then `grant execute ... to authenticated, service_role;` — full typed signature.
- Migration file carries the banner: `-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).` / `-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).`
- `src/lib/supabase/database.types.ts` is **generated** (Supabase MCP `generate_typescript_types`, project `drcysaebqkelijbpxtln`), not hand-edited.
- **No `supabase-js` outside `src/lib/`.** All DB access via `src/lib/db/*`.
- **Portal pages** (`src/app/admin/*`): server components gate with `if (!(await isOperator(supabase))) notFound();`; export only `metadata.title` (robots `noindex` is inherited from `admin/layout.tsx` — do not override).
- **Server actions:** `"use server"`; shape `(_prev: State, formData: FormData) => Promise<State>` where `State = { ok?: boolean; error?: string }`; validate + return `{ error }` **before** any DB call; `createClient()` from `@/lib/supabase/server`; wrap the `lib/db` call in try/catch surfacing `e instanceof Error ? e.message : "..."`; `revalidatePath("/admin/facilities/verify")`; return `{ ok: true }`.
- **`lib/db`:** the `SupabaseClient<Database>` is **passed in** (never created inside `lib/`); write wrappers `throw new Error(error.message)`.
- **TDD, failing-first.** DB tests `describe.runIf(!!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY)` against kickr-test; **sign in once per user** (auth rate limit). A skipped `runIf` is not a pass.
- **Branch, not `main`** (branch `slice2-facilities-verification-queue`).

---

## File Structure

- `supabase/pending/20260721140000_facility_verification.sql` — **new.** audit columns + 3 RPCs + grants.
- `src/lib/db/facilities.ts` — **modify.** add `FacilityMetadataInput`, `listUnverifiedFacilities`, `verifyFacility`, `updateFacilityMetadata`.
- `src/lib/db/facilities.test.ts` — **new** (or extend if present). unit tests for the 3 wrappers (fake `{ rpc }` client).
- `tests/db/facilityVerification.integration.test.ts` — **new.** RPC integration tests vs kickr-test.
- `src/app/admin/facilities/verify/page.tsx` — **new.** queue server component.
- `src/app/admin/facilities/verify/data.ts` — **new.** `export * from "@/lib/db/facilities";`
- `src/app/admin/facilities/verify/actions.ts` — **new.** server actions.
- `src/app/admin/facilities/verify/FacilityVerifyForm.tsx` — **new.** client form.
- `src/app/admin/facilities/verify/actions.server.test.ts` — **new.** server-action unit tests.
- `src/app/admin/layout.tsx` — **modify.** operator-gated nav link to the queue.
- `src/lib/supabase/database.types.ts` — **modify** (regenerate after Task 1).

**Preconditions:** `.env.test` has `SUPABASE_TEST_SERVICE_ROLE_KEY` (confirmed working in Slice 1). Read the claims template files before implementing the mirrored pieces: `src/app/admin/claims/{page.tsx,actions.ts,ClaimReviewForm.tsx,data.ts}`, `src/lib/db/claims.ts`, `src/app/admin/facilities/[facilityId]/actions.server.test.ts`, and the RPC/grant conventions in `supabase/pending/20260720154500_facility_claims.sql`.

---

## Task 1: Verification RPCs + audit columns (DB) + integration tests

**Files:**
- Create: `supabase/pending/20260721140000_facility_verification.sql`
- Create: `tests/db/facilityVerification.integration.test.ts`
- Modify: `src/lib/supabase/database.types.ts` (regenerate)

**Interfaces produced:** RPCs `list_unverified_facilities() returns setof facilities`, `verify_facility(p_facility_id uuid, p_verified boolean) returns void`, `update_facility_metadata(p_facility_id uuid, p_name text, p_address text, p_city text, p_zip text, p_facility_type text, p_tier smallint, p_offerings jsonb) returns void`; columns `facilities.verified_at timestamptz`, `facilities.verified_by uuid`.

- [ ] **Step 1: Write the failing integration test**

```ts
// tests/db/facilityVerification.integration.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { seedPortalFixture, type PortalFixture } from "../support/fixtures";
import { serviceClient, signedInClient } from "../support/testClients";

const canRun = !!process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;

describe.runIf(canRun)("facility verification RPCs against kickr-test (Slice 2)", () => {
  type Client = SupabaseClient<Database>;
  let fx: PortalFixture;
  let operatorC: Client, managerC: Client, hostC: Client;
  let targetId: string;
  const svc = serviceClient();

  beforeAll(async () => {
    fx = await seedPortalFixture();
    operatorC = await signedInClient(fx.operator);
    managerC = await signedInClient(fx.manager);
    hostC = await signedInClient(fx.host);
    const { data, error } = await svc
      .from("facilities")
      .insert({ name: "Verify Target FC", city: "Testville", verified: false })
      .select("id")
      .single();
    if (error || !data) throw new Error(`seed target failed: ${error?.message}`);
    targetId = data.id;
  }, 120000);

  afterAll(async () => {
    await svc.from("facilities").delete().eq("id", targetId);
    await fx?.cleanup();
  }, 120000);

  it("list_unverified_facilities: operator sees the unverified target; non-operators denied", async () => {
    const list = await operatorC.rpc("list_unverified_facilities");
    expect(list.error).toBeNull();
    expect((list.data as Array<{ id: string }>).map((f) => f.id)).toContain(targetId);

    expect((await managerC.rpc("list_unverified_facilities")).error).not.toBeNull();
    expect((await hostC.rpc("list_unverified_facilities")).error).not.toBeNull();
  });

  it("verify_facility: operator flips verified + stamps verified_at/by; non-operators denied", async () => {
    const denied = await hostC.rpc("verify_facility", { p_facility_id: targetId, p_verified: true });
    expect(denied.error).not.toBeNull();
    expect(denied.error?.message).toMatch(/not authorized/i);

    const ok = await operatorC.rpc("verify_facility", { p_facility_id: targetId, p_verified: true });
    expect(ok.error).toBeNull();

    const row = await svc
      .from("facilities")
      .select("verified, verified_at, verified_by")
      .eq("id", targetId)
      .single();
    expect(row.data?.verified).toBe(true);
    expect(row.data?.verified_at).not.toBeNull();
    expect(row.data?.verified_by).toBe(fx.operator.id);

    // now verified -> drops off the queue
    const list = await operatorC.rpc("list_unverified_facilities");
    expect((list.data as Array<{ id: string }>).map((f) => f.id)).not.toContain(targetId);

    // reset for later assertions
    await operatorC.rpc("verify_facility", { p_facility_id: targetId, p_verified: false });
  });

  it("update_facility_metadata: operator updates fields; validates; non-operators denied", async () => {
    const ok = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId,
      p_name: "Verify Target FC",
      p_address: "500 S Main St",
      p_city: "Provo",
      p_zip: "84601",
      p_facility_type: "indoor_soccer",
      p_tier: 1,
      p_offerings: ["turf field", "leagues"],
    });
    expect(ok.error).toBeNull();
    const row = await svc
      .from("facilities")
      .select("address, city, zip, facility_type, tier, offerings")
      .eq("id", targetId)
      .single();
    expect(row.data).toMatchObject({ address: "500 S Main St", city: "Provo", zip: "84601", facility_type: "indoor_soccer", tier: 1 });

    const blank = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "   ", p_address: null, p_city: null, p_zip: null,
      p_facility_type: null, p_tier: null, p_offerings: null,
    });
    expect(blank.error?.message).toMatch(/name/i);

    const badType = await operatorC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "X", p_address: null, p_city: null, p_zip: null,
      p_facility_type: "bowling", p_tier: null, p_offerings: null,
    });
    expect(badType.error).not.toBeNull();

    const deniedHost = await hostC.rpc("update_facility_metadata", {
      p_facility_id: targetId, p_name: "Hax", p_address: null, p_city: null, p_zip: null,
      p_facility_type: null, p_tier: null, p_offerings: null,
    });
    expect(deniedHost.error?.message).toMatch(/not authorized/i);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/db/facilityVerification.integration.test.ts`
Expected: **FAIL** — `list_unverified_facilities` (and the other RPCs) don't exist yet (`Could not find the function public.list_unverified_facilities`). Confirm it RUNS (not skips).

- [ ] **Step 3: Write the migration**

```sql
-- supabase/pending/20260721140000_facility_verification.sql
-- PENDING PROD migration — applied to kickr-test (drcysaebqkelijbpxtln) only (dress rehearsal).
-- Reaches prod ONLY after founder approval + recording in the iOS repo (Game Finded/supabase/migrations/).
-- Slice 2: operator verification queue — audit columns + operator-gated RPCs.

alter table public.facilities
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid;

create or replace function public.list_unverified_facilities()
returns setof public.facilities
language plpgsql stable security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated.'; end if;
  if not public.is_portal_operator() then raise exception 'Not authorized: portal operator required.'; end if;
  return query
    select f.* from public.facilities f
    where f.verified = false and f.status <> 'archived'
    order by coalesce(f.city, ''), f.name;
end;
$$;

create or replace function public.verify_facility(p_facility_id uuid, p_verified boolean)
returns void
language plpgsql security definer set search_path to ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated.'; end if;
  if not public.is_portal_operator() then raise exception 'Not authorized: portal operator required.'; end if;
  update public.facilities
     set verified = p_verified,
         verified_at = case when p_verified then now() else null end,
         verified_by = case when p_verified then v_uid else null end
   where id = p_facility_id;
  if not found then raise exception 'Facility not found.'; end if;
end;
$$;

create or replace function public.update_facility_metadata(
  p_facility_id uuid, p_name text, p_address text, p_city text, p_zip text,
  p_facility_type text, p_tier smallint, p_offerings jsonb)
returns void
language plpgsql security definer set search_path to ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated.'; end if;
  if not public.is_portal_operator() then raise exception 'Not authorized: portal operator required.'; end if;
  if btrim(coalesce(p_name, '')) = '' then raise exception 'Name is required.'; end if;
  if p_facility_type is not null
     and p_facility_type not in ('indoor_soccer','futsal','multi','rec_center')
     then raise exception 'Invalid facility_type: %', p_facility_type; end if;
  if p_tier is not null and (p_tier < 1 or p_tier > 3) then raise exception 'Invalid tier: %', p_tier; end if;
  update public.facilities
     set name = btrim(p_name), address = p_address, city = p_city, zip = p_zip,
         facility_type = p_facility_type, tier = p_tier, offerings = p_offerings
   where id = p_facility_id;
  if not found then raise exception 'Facility not found.'; end if;
end;
$$;

revoke execute on function public.list_unverified_facilities() from public, anon;
grant  execute on function public.list_unverified_facilities() to authenticated, service_role;
revoke execute on function public.verify_facility(uuid, boolean) from public, anon;
grant  execute on function public.verify_facility(uuid, boolean) to authenticated, service_role;
revoke execute on function public.update_facility_metadata(uuid, text, text, text, text, text, smallint, jsonb) from public, anon;
grant  execute on function public.update_facility_metadata(uuid, text, text, text, text, text, smallint, jsonb) to authenticated, service_role;
```

- [ ] **Step 4: Apply to kickr-test** — Supabase MCP `apply_migration`, `project_id: drcysaebqkelijbpxtln`, `name: facility_verification`, `query`: the SQL above.

- [ ] **Step 5: Regenerate types** — Supabase MCP `generate_typescript_types` (`project_id: drcysaebqkelijbpxtln`); replace `src/lib/supabase/database.types.ts` with the output (adds `verified_at`/`verified_by` to `facilities` and the 3 RPCs to `Functions`).

- [ ] **Step 6: Run to verify green** — `npx vitest run tests/db/facilityVerification.integration.test.ts` → **PASS**.

- [ ] **Step 7: Full gate** — `npm run verify` → PASS (lint, typecheck, all tests).

- [ ] **Step 8: Commit**

```bash
git add supabase/pending/20260721140000_facility_verification.sql \
        tests/db/facilityVerification.integration.test.ts \
        src/lib/supabase/database.types.ts
git commit -m "Facilities verify (1/3): operator-gated verification RPCs + audit columns on kickr-test"
```

---

## Task 2: `lib/db` wrappers + unit tests

**Files:**
- Modify: `src/lib/db/facilities.ts`
- Create/Modify: `src/lib/db/facilities.test.ts`

**Interfaces produced (consumed by Task 3):**
- `FacilityMetadataInput = { facilityId: string; name: string; address: string | null; city: string | null; zip: string | null; facilityType: string | null; tier: number | null; offerings: string[] }`
- `listUnverifiedFacilities(supabase): Promise<Facility[]>`
- `verifyFacility(supabase, facilityId: string, verified: boolean): Promise<void>`
- `updateFacilityMetadata(supabase, input: FacilityMetadataInput): Promise<void>`

- [ ] **Step 1: Write failing unit tests**

First read `src/lib/db/claims.test.ts` for the fake-client pattern. Then create/extend `src/lib/db/facilities.test.ts` (in the `unit` project — jsdom, `src/**/*.test.ts`):

```ts
import { describe, it, expect, vi } from "vitest";
import {
  listUnverifiedFacilities,
  verifyFacility,
  updateFacilityMetadata,
} from "./facilities";

function client(result: { data?: unknown; error?: unknown }) {
  const rpc = vi.fn().mockResolvedValue(result);
  return { rpc } as never;
}

describe("verification lib/db wrappers", () => {
  it("listUnverifiedFacilities calls the RPC and returns rows", async () => {
    const c = client({ data: [{ id: "f1" }], error: null });
    const rows = await listUnverifiedFacilities(c);
    expect((c as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("list_unverified_facilities");
    expect(rows).toEqual([{ id: "f1" }]);
  });

  it("verifyFacility forwards p_ params", async () => {
    const c = client({ data: null, error: null });
    await verifyFacility(c, "f1", true);
    expect((c as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("verify_facility", {
      p_facility_id: "f1",
      p_verified: true,
    });
  });

  it("updateFacilityMetadata maps camelCase input to p_ params", async () => {
    const c = client({ data: null, error: null });
    await updateFacilityMetadata(c, {
      facilityId: "f1", name: "N", address: "A", city: "C", zip: "Z",
      facilityType: "futsal", tier: 2, offerings: ["x"],
    });
    expect((c as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("update_facility_metadata", {
      p_facility_id: "f1", p_name: "N", p_address: "A", p_city: "C", p_zip: "Z",
      p_facility_type: "futsal", p_tier: 2, p_offerings: ["x"],
    });
  });

  it("write wrappers throw on RPC error", async () => {
    const c = client({ data: null, error: { message: "boom" } });
    await expect(verifyFacility(c, "f1", true)).rejects.toThrow("boom");
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npx vitest run src/lib/db/facilities.test.ts` → FAIL (functions not exported).

- [ ] **Step 3: Add the wrappers to `src/lib/db/facilities.ts`** (match the file's existing import style for `SupabaseClient`/`Database`/`Facility`):

```ts
export interface FacilityMetadataInput {
  facilityId: string;
  name: string;
  address: string | null;
  city: string | null;
  zip: string | null;
  facilityType: string | null;
  tier: number | null;
  offerings: string[];
}

export async function listUnverifiedFacilities(
  supabase: SupabaseClient<Database>,
): Promise<Facility[]> {
  const { data, error } = await supabase.rpc("list_unverified_facilities");
  if (error) throw new Error(error.message);
  return (data ?? []) as Facility[];
}

export async function verifyFacility(
  supabase: SupabaseClient<Database>,
  facilityId: string,
  verified: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("verify_facility", {
    p_facility_id: facilityId,
    p_verified: verified,
  });
  if (error) throw new Error(error.message);
}

export async function updateFacilityMetadata(
  supabase: SupabaseClient<Database>,
  input: FacilityMetadataInput,
): Promise<void> {
  const { error } = await supabase.rpc("update_facility_metadata", {
    p_facility_id: input.facilityId,
    p_name: input.name,
    p_address: input.address,
    p_city: input.city,
    p_zip: input.zip,
    p_facility_type: input.facilityType,
    p_tier: input.tier,
    p_offerings: input.offerings,
  });
  if (error) throw new Error(error.message);
}
```

(If `SupabaseClient`/`Database`/`Facility` aren't already imported in `facilities.ts`, add them the same way the file's existing functions reference them.)

- [ ] **Step 4: Run to verify green** — `npx vitest run src/lib/db/facilities.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/db/facilities.ts src/lib/db/facilities.test.ts
git commit -m "Facilities verify (2/3): lib/db wrappers for the verification RPCs"
```

---

## Task 3: Verification queue UI + nav + server-action tests

**Files:** create `src/app/admin/facilities/verify/{page.tsx,data.ts,actions.ts,FacilityVerifyForm.tsx,actions.server.test.ts}`; modify `src/app/admin/layout.tsx`.

**Interfaces consumed:** the Task 2 `lib/db` wrappers; `isOperator` from `@/lib/db/*`; `createClient` from `@/lib/supabase/server`.

Read first: `src/app/admin/claims/{page.tsx,actions.ts,ClaimReviewForm.tsx,data.ts}` (the exact idioms to mirror) and `src/app/admin/facilities/[facilityId]/actions.server.test.ts` (the test template).

- [ ] **Step 1: `data.ts`** — front-door re-export. `isOperator` lives in `@/lib/db/claims` (the operator gate), so re-export both so `page.tsx` can import both from `./data`:

```ts
export * from "@/lib/db/facilities";
export { isOperator } from "@/lib/db/claims";
```

(Verify `isOperator`'s exact export name/location by reading `src/app/admin/claims/data.ts` + `src/lib/db/claims.ts` first; if the portal already has a shared operator-gate module, import from there instead of `claims`.)

- [ ] **Step 2: Write failing server-action tests** — `src/app/admin/facilities/verify/actions.server.test.ts` (node project — `*.server.test.ts`), mirroring `src/app/admin/facilities/[facilityId]/actions.server.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { updateFacilityMetadataAction, verifyFacilityAction } from "./actions";

vi.mock("@/lib/db/facilities");
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import * as db from "@/lib/db/facilities";

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => vi.clearAllMocks());

describe("verify actions", () => {
  it("verifyFacilityAction: missing facilityId returns error without calling db", async () => {
    const res = await verifyFacilityAction({}, form({ verified: "true" }));
    expect(res.error).toBeTruthy();
    expect(db.verifyFacility).not.toHaveBeenCalled();
  });

  it("verifyFacilityAction: success forwards parsed args and returns ok", async () => {
    (db.verifyFacility as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    const res = await verifyFacilityAction({}, form({ facilityId: "f1", verified: "true" }));
    expect(db.verifyFacility).toHaveBeenCalledWith(expect.anything(), "f1", true);
    expect(res.ok).toBe(true);
  });

  it("updateFacilityMetadataAction: blank name returns error without db", async () => {
    const res = await updateFacilityMetadataAction({}, form({ facilityId: "f1", name: "  " }));
    expect(res.error).toBeTruthy();
    expect(db.updateFacilityMetadata).not.toHaveBeenCalled();
  });

  it("updateFacilityMetadataAction: db rejection surfaces the message", async () => {
    (db.updateFacilityMetadata as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("nope"));
    const res = await updateFacilityMetadataAction({}, form({ facilityId: "f1", name: "N" }));
    expect(res.error).toBe("nope");
  });
});
```

- [ ] **Step 3: Run to verify failure** — `npx vitest run src/app/admin/facilities/verify/actions.server.test.ts` → FAIL (module not found).

- [ ] **Step 4: Write `actions.ts`** (`"use server"`; mirror `src/app/admin/claims/actions.ts` shape):

```ts
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { verifyFacility, updateFacilityMetadata } from "@/lib/db/facilities";

export interface VerifyState { ok?: boolean; error?: string }

const PATH = "/admin/facilities/verify";

export async function verifyFacilityAction(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const facilityId = String(formData.get("facilityId") ?? "").trim();
  const verified = String(formData.get("verified") ?? "") === "true";
  if (!facilityId) return { error: "Missing facility." };
  try {
    const supabase = await createClient();
    await verifyFacility(supabase, facilityId, verified);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not update verification." };
  }
  revalidatePath(PATH);
  return { ok: true };
}

export async function updateFacilityMetadataAction(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const facilityId = String(formData.get("facilityId") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  if (!facilityId) return { error: "Missing facility." };
  if (!name) return { error: "Name is required." };
  const str = (k: string) => { const v = String(formData.get(k) ?? "").trim(); return v === "" ? null : v; };
  const tierRaw = str("tier");
  const tier = tierRaw === null ? null : Number(tierRaw);
  const offerings = String(formData.get("offerings") ?? "")
    .split("\n").map((s) => s.trim()).filter(Boolean);
  try {
    const supabase = await createClient();
    await updateFacilityMetadata(supabase, {
      facilityId, name, address: str("address"), city: str("city"), zip: str("zip"),
      facilityType: str("facilityType"), tier, offerings,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save changes." };
  }
  revalidatePath(PATH);
  return { ok: true };
}
```

- [ ] **Step 5: Write `FacilityVerifyForm.tsx`** (`"use client"`; mirror `src/app/admin/claims/ClaimReviewForm.tsx` — `useActionState`, `<form action={action}>`, inline `state.error`/`state.ok`). One form per facility with a hidden `facilityId`, pre-filled text inputs for `name`, `address`, `city`, `zip`, `facilityType`, `tier`, and a `<textarea name="offerings">` (offerings joined by `\n`), a **Save** submit button wired to `updateFacilityMetadataAction`, and a separate small form/button for **Mark verified** (hidden `verified="true"`) wired to `verifyFacilityAction`. Props: `facility: Facility`. (Two `useActionState` hooks — one per action — is the clean split; or one form and a second nested verify form.)

- [ ] **Step 6: Write `page.tsx`** (mirror `src/app/admin/claims/page.tsx`):

```tsx
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isOperator, listUnverifiedFacilities } from "./data";
import { FacilityVerifyForm } from "./FacilityVerifyForm";

export const metadata = { title: "Verify facilities" };

export default async function VerifyFacilitiesPage() {
  const supabase = await createClient();
  if (!(await isOperator(supabase))) notFound();
  const facilities = await listUnverifiedFacilities(supabase);
  return (
    <main>
      <h1>Verify facilities</h1>
      {facilities.length === 0 ? (
        <p>No unverified facilities. 🎉</p>
      ) : (
        <ul>
          {facilities.map((f) => (
            <li key={f.id}><FacilityVerifyForm facility={f} /></li>
          ))}
        </ul>
      )}
    </main>
  );
}
```

(If the claims page uses a shared `<Card as="li">`/layout component, use the same one instead of raw `<ul>/<li>` to match the portal's visual conventions.)

- [ ] **Step 7: Add the nav link** — in `src/app/admin/layout.tsx`, beside the existing operator-gated `{operator ? <Link href="/admin/claims">Claims</Link> : null}`, add `{operator ? <Link href="/admin/facilities/verify">Verify</Link> : null}` (same guard).

- [ ] **Step 8: Run tests green** — `npx vitest run src/app/admin/facilities/verify/actions.server.test.ts` → PASS.

- [ ] **Step 9: Full gate** — `npm run verify` → PASS.

- [ ] **Step 10: Commit**

```bash
git add src/app/admin/facilities/verify src/app/admin/layout.tsx
git commit -m "Facilities verify (3/3): operator verification queue UI + nav"
```

---

## Done / Not Done

**Done:** operator-only `/admin/facilities/verify` on kickr-test — lists `verified=false` facilities, edits metadata, flips `verified` (with audit stamp), all operator-gated and tested (DB integration + lib/db unit + server-action unit).

**Not done (Slice 3 / later):** geocoding → lat/lng, `publish_facility()` (draft→active), prod promotion (gated on pending claims approval + iOS-repo recording), archiving action, manager-facing metadata editing.
