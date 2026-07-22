# Facilities Verification Queue (Portal) — Design

**Slice 2 of 3** · Date: 2026-07-21 · Scope: **kickr-test only (dress rehearsal)**

## Context

Slice 1 seeded 33 Utah facilities on kickr-test as `draft` rows, 9 of them `verified=false`
(the address-verification tail). Slice 2 gives a **portal operator** a UI to work that tail:
review unverified facilities, fix their metadata, and flip `verified=true`.

Grounding (verified against the code):
- **No write path for `verified` or facility metadata exists.** The only facility-row writes
  are `publish_facility()` (status only, `baseline.sql:988`) and a *manager*-gated RLS UPDATE
  policy (`baseline.sql:1358`, keyed on `can_manage_facility`). The seeded rows have **no
  managers**, so the operator cannot use the manager path — Slice 2 needs **net-new
  SECURITY DEFINER RPCs gated on `is_portal_operator()`**.
- The **claims operator queue** (`src/app/admin/claims/`) is the exact template to mirror:
  server-component page with a `notFound()` operator gate → `lib/db` reads → per-row
  `useActionState` form → server actions → `lib/db` writes → `revalidatePath`, with the RPC
  re-checking `is_portal_operator()` (defense in depth).

## Goal

An operator-only `/admin/facilities/verify` queue on kickr-test that lists `verified=false`
facilities and lets the operator (a) edit their directory metadata and (b) mark them verified,
via new operator-gated RPCs — fully tested (DB integration + server-action unit tests).

## Non-goals (deferred)

- **Archiving / rejecting** rows (`status→archived`) — not in this slice (chosen scope: verify + edit).
- **lat/lng editing** — Slice 3 geocodes coordinates; not hand-edited here.
- **Publishing** (`draft→active`) — Slice 3.
- **Prod promotion** — Slice 3, gated on the pending `facility_claims` prod approval + iOS-repo recording.
- Manager-facing facility metadata editing (this queue is operator-only).

## Decisions

| Decision | Choice |
|---|---|
| Queue scope | `verified = false AND status <> 'archived'` (all unverified, archived excluded) |
| Operator actions | Verify (flip flag) + edit metadata; **no** archive |
| Authorization | `is_portal_operator()` (NOT `can_manage_facility`) — the seeded rows have no managers |
| Audit trail | add `verified_at` + `verified_by` columns, set on verify (mirrors claims `reviewed_at`/`reviewed_by`) |
| Editable fields | `name, address, city, zip, facility_type, tier, offerings` — full replace from the form |
| lat/lng | not editable here (Slice 3 geocodes) |
| `lib/db` home | extend `src/lib/db/facilities.ts` (where facility mutations already live) |
| Route | `src/app/admin/facilities/verify/page.tsx` (static segment; no `[facilityId]` collision) |

## Schema change

Migration `supabase/pending/20260721140000_facility_verification.sql` (carries the standard
"PENDING PROD — kickr-test dress rehearsal" banner). Additive audit columns:

```sql
alter table public.facilities
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by uuid;   -- the operator's auth.uid() at verify time
```

## RPCs (SECURITY DEFINER, `is_portal_operator()`-gated)

All follow the established convention (`security definer set search_path to ''`,
`auth.uid()` null-check → operator gate → validate → act → `raise 'Facility not found.'` on a
missing row) and each gets the mandated `revoke execute from public, anon; grant execute to
authenticated, service_role;` block (per `20260720200824_restrict_execute_on_privileged_functions.sql`).

1. **`list_unverified_facilities()`** → **`returns setof public.facilities`**, `stable`
   (returning the whole row guarantees the `Facility` type match and avoids column-enumeration
   drift). Operator gate, then `select f.* from public.facilities f where f.verified = false
   and f.status <> 'archived' order by coalesce(f.city,''), f.name`.

2. **`verify_facility(p_facility_id uuid, p_verified boolean)`** → `returns void`. Operator
   gate, then
   `update public.facilities set verified = p_verified,
      verified_at = case when p_verified then now() else null end,
      verified_by = case when p_verified then auth.uid() else null end
    where id = p_facility_id;` → `if not found then raise exception 'Facility not found.'`.

3. **`update_facility_metadata(p_facility_id uuid, p_name text, p_address text, p_city text,
   p_zip text, p_facility_type text, p_tier smallint, p_offerings jsonb)`** → `returns void`.
   Operator gate; validate `btrim(coalesce(p_name,'')) <> ''` (raise `'Name is required.'`);
   if `p_facility_type` non-null, it must be one of `indoor_soccer|futsal|multi|rec_center`
   (else raise); if `p_tier` non-null it must be 1–3. Then a single
   `update public.facilities set name=..., address=..., city=..., zip=..., facility_type=...,
   tier=..., offerings=... where id=p_facility_id`; `raise 'Facility not found.'` if no row.
   (Full replace of those 7 columns from the form.)

## `lib/db` wrappers (extend `src/lib/db/facilities.ts`)

Follow the file's existing pattern (client passed in as `SupabaseClient<Database>`, `rpc(...)`,
writes `throw new Error(error.message)`):

- `listUnverifiedFacilities(supabase): Promise<Facility[]>` — read; throws on error; returns
  rows directly (facilities already flow through the generated `Facility` type — no mapper).
- `verifyFacility(supabase, facilityId, verified): Promise<void>`.
- `updateFacilityMetadata(supabase, input: FacilityMetadataInput): Promise<void>` where
  `FacilityMetadataInput = { facilityId, name, address, city, zip, facilityType, tier, offerings }`
  (camelCase; wrapper maps to `p_*`). `offerings` is `string[]` at the wrapper boundary,
  serialized to the `jsonb` param.

## UI (`src/app/admin/facilities/verify/`)

- **`page.tsx`** — async server component. `createClient()` (`@/lib/supabase/server`);
  `if (!(await isOperator(supabase))) notFound();`; `const rows = await listUnverifiedFacilities(supabase)`;
  `export const metadata = { title: "Verify facilities" }` (inherits `noindex` from
  `admin/layout.tsx` — do not override robots). Empty state when the queue is clear. Renders
  each row as a `<Card as="li">` containing one `<FacilityVerifyForm facility={row} />`.
- **`FacilityVerifyForm.tsx`** — `"use client"`, `useActionState`. Pre-filled inputs for the 7
  editable fields; **offerings is a `<textarea>`, one offering per line** (the `save` action
  splits on newlines, trims, drops blanks → `string[]`). Two submit buttons
  disambiguated by `name="intent"`: `value="save"` (→ `updateFacilityMetadataAction`) and
  `value="verify"` (→ marks verified). Hidden `facilityId`. Inline `state.error`/`state.ok`.
- **`actions.ts`** — `"use server"`. `verifyFacilityAction` and `updateFacilityMetadataAction`
  with the `(_prev, formData) => Promise<{ok?, error?}>` shape: parse+validate from `FormData`
  (return `{error}` early on bad input, before touching the DB), `createClient()`, call the
  `lib/db` wrapper in try/catch surfacing `e.message`, `revalidatePath("/admin/facilities/verify")`,
  return `{ok:true}`. (A single dispatch action may branch on `intent`, or two actions — implementer's call in the plan.)
- **`data.ts`** — `export * from "@/lib/db/facilities"` (front-door re-export, like claims).
- **`admin/layout.tsx`** — add an operator-gated nav link to `/admin/facilities/verify` beside
  the existing "Claims" link (`operator ? <Link…> : null`).

## Tests

1. **DB integration** — `tests/db/facilityVerification.integration.test.ts`, `describe.runIf`
   gated on `SUPABASE_TEST_SERVICE_ROLE_KEY`, against kickr-test. Model:
   `facilityClaims.integration.test.ts`. Seed one `verified=false` facility via `serviceClient()`
   (own its lifecycle + cleanup); reuse `seedPortalFixture()` for the operator + a manager + a host.
   Sign in **once per user**. Assert:
   - `list_unverified_facilities`: operator sees the seeded unverified row; a verified row is absent.
   - `verify_facility`: operator flips `verified=true` and `verified_at`/`verified_by` get set
     (checked via `serviceClient()`); manager/host/anon are **denied** (`/not authorized/i`),
     anon fails closed.
   - `update_facility_metadata`: operator updates fields (side-effect verified via service role);
     blank name rejected; bad `facility_type`/`tier` rejected; non-operators denied.
2. **Server-action unit** — `src/app/admin/facilities/verify/actions.server.test.ts` (template:
   `admin/facilities/[facilityId]/actions.server.test.ts`): `vi.mock` `@/lib/db/facilities`,
   `@/lib/supabase/server`, `next/cache`. Assert invalid input returns `{error}` without a DB
   call; success returns `{ok:true}` and forwards parsed args; a rejected `lib/db` call surfaces
   the message. (The claims actions lack this test — we add ours.)
3. **`lib/db` unit** — extend `src/lib/db/facilities.test.ts` (fake `{ rpc }` client): the three
   wrappers call the right RPC with the right `p_*` params and throw on `error`.

## Dependencies & risks

- **kickr-test only.** New RPCs applied via Supabase MCP `apply_migration` (ref
  `drcysaebqkelijbpxtln`). Prod promotion is Slice 3, gated on the pending claims approval + iOS-repo recording.
- **Grant hardening:** every new RPC MUST include the revoke/grant block or it violates the
  project-wide `20260720200824` migration.
- `list_unverified_facilities` returns *all* `verified=false` facilities, so any future
  app-onboarded draft (also `verified=false` by default) surfaces here too — intended (the
  operator verifies any unverified facility), just noted.
- Type regen: the new columns + RPC signatures require regenerating `database.types.ts` from
  kickr-test.

## Rollout (this slice)

1. Migration (audit columns + 3 RPCs + grants) → apply to kickr-test → regenerate types; DB
   integration tests green (TDD, failing-first).
2. `lib/db` wrappers + unit tests.
3. UI (page + form + actions + nav link + `data.ts`) + server-action unit tests.
4. `npm run verify` green. Stop — Slice 3 (geocode + publish + prod) is separate.
