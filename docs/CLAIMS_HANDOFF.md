# Facility Claims — Backend Contract

_Written by the portal-frontend session for the backend/portal-foundation session. The manager **sign-up + claim** UI is built and merged; it talks to a temporary frontend seam at `src/app/admin/claims/data.ts`. Implement the pieces below and the frontend swaps that seam for `@/lib/db/claims` — no UI changes needed._

> **Status (2026-07-20): IMPLEMENTED on kickr-test.** Migration:
> `supabase/pending/20260720154500_facility_claims.sql` (applied to kickr-test);
> DB layer: `src/lib/db/claims.ts`; the seam at `src/app/admin/claims/data.ts`
> is now a one-line re-export of it. Integration coverage:
> `tests/db/facilityClaims.integration.test.ts` (§6 list + RLS deny paths).
> **Prod promotion is still pending founder approval** — when applied, record
> the migration in the iOS repo's `Game Finded/supabase/migrations/`.

## Why this exists

Signing up creates a Supabase auth user with **no facility access** (`is_portal_admin` fails closed). To get access, a manager submits a **claim** on an existing facility; the **operator** reviews it and, on approval, a `facility_managers` row is created — that row _is_ the ownership verification. This is the same shape as the existing **`host_applications`** flow (pending/approved/rejected + `admin_review_host_application`), applied to facility management.

## 1. Table — `facility_claims`

Model on `host_applications`:

```sql
create table public.facility_claims (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  facility_id   uuid not null references public.facilities(id) on delete cascade,
  claimant_name text not null,
  claimant_role text not null,
  contact_email text,
  contact_phone text,
  message       text,
  status        text not null default 'pending'
                  check (status in ('pending','approved','rejected')),
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid references auth.users(id),
  review_note   text
);

-- One live claim per user (mirrors host_applications_one_pending).
create unique index facility_claims_one_pending
  on public.facility_claims (user_id) where status = 'pending';

alter table public.facility_claims enable row level security;
```

### RLS (mirror `host_applications`)
- **Claimants create their own**: `INSERT` to `authenticated` `WITH CHECK (user_id = auth.uid() AND status = 'pending')`.
- **Claimants read their own**: `SELECT` `USING (user_id = auth.uid())`.
- **Operators read all**: `SELECT` `USING (is_portal_admin())` — or an operator-only check if managers must never read the queue (see §3 `is_operator`). Prefer operator-only.
- Updates happen only through the SECURITY DEFINER RPC below (no direct UPDATE policy needed).

## 2. RPCs

Each maps 1:1 to a frontend contract function.

| RPC | Args | Returns | Notes |
|---|---|---|---|
| `list_claimable_facilities` | `p_query text default null` | facilities + `already_claimed bool` | **Partly live already:** the frontend reads `facilities` directly (RLS "Facilities are viewable by authenticated users", `USING(true)`) and filters client-side — see `listClaimableFacilities` in `data.ts`. The RPC's added value is the `already_claimed` flag (caller already manages it **or** has a pending/approved claim), which needs `facility_claims`. Until then `already_claimed` is always false. |
| `submit_facility_claim` | `p_facility_id uuid, p_name text, p_role text, p_email text, p_phone text, p_message text` | `uuid` (claim id) | SECURITY DEFINER. Inserts a `pending` claim for `auth.uid()`. Reject a second pending claim (unique index) and a claim on a facility the user already manages, with a clear message. |
| `my_facility_claim` | — | the caller's most-recent claim row (or none) | For the "pending review" / "rejected, try again" states. |
| `is_portal_operator` | — | `bool` | Is the caller in `portal_operators`? Gates the review queue + its header link. |
| `list_facility_claims` | — | pending claims **joined with facility name/city** | Operator-only (raise/`return empty` if not operator). Sorted oldest-first. |
| `review_facility_claim` | `p_claim_id uuid, p_approve bool, p_note text default null` | `void` | SECURITY DEFINER. Operator-only. Sets `status`, `reviewed_at=now()`, `reviewed_by=auth.uid()`, `review_note`. **On approve**: `insert into facility_managers (facility_id, user_id, role) values (…, 'manager') on conflict do nothing`. There's already an `admin_add_manager(email, facility_id, role)` precedent to follow. |

## 3. `src/lib/db/claims.ts` — the functions the frontend imports

Match these signatures exactly (types already live in `src/app/admin/claims/data.ts` — move them here or re-export):

```ts
listClaimableFacilities(supabase, query?): Promise<ClaimableFacility[]>
getMyClaim(supabase): Promise<FacilityClaim | null>
submitFacilityClaim(supabase, input: SubmitClaimInput): Promise<void>   // throws DB message on violation
isOperator(supabase): Promise<boolean>
listPendingClaims(supabase): Promise<FacilityClaim[]>
reviewClaim(supabase, claimId, approve, note?): Promise<void>           // throws DB message on violation
```

`FacilityClaim` fields are camelCase in the app (`facilityName`, `contactEmail`, `createdAt`, `reviewNote`, …) — map the snake_case RPC columns in the `lib/db` layer, as `getFacilityDashboard` already does.

**Swap step:** once `lib/db/claims.ts` exists, replace `src/app/admin/claims/data.ts` with a one-line re-export (`export * from "@/lib/db/claims"`) or point the three importers (`actions.ts`, `claim/page.tsx`, `claims/page.tsx`, `admin/page.tsx`, `admin/layout.tsx`) at it and delete the stub.

## 4. Supabase Auth config (project settings, not code)

The sign-up action (`src/app/signup/actions.ts`) calls `supabase.auth.signUp`. For it to work end-to-end:
- **Enable email sign-ups** (Auth → Providers → Email).
- **Keep "Confirm email" ON** — the form already handles the "check your inbox" state.
- Set **Site URL** and redirect allow-list to the portal origin so confirmation links land back on `/login`.
- Sign-up grants no access by itself, so opening it up is safe — the claim review is the gate.

## 5. Frontend files already in place (no backend action needed)

- `src/app/signup/**` — page, form, action, email-confirm state.
- `src/app/admin/claim/page.tsx` + `src/app/admin/claims/{ClaimForm,ClaimReviewForm,actions}.tsx` — claim + review UI.
- `src/app/admin/page.tsx` no-access state → claim on-ramp; `src/app/admin/layout.tsx` operator "Claims" link.
- `src/app/admin/claims/data.ts` — **the seam to delete once §3 lands.**

## 6. Test hooks (for parity with the existing suite)

The `server` Vitest project already runs DB integration tests against kickr-test. Worth covering: a non-operator's `list_facility_claims` returns empty; `submit_facility_claim` twice → second rejected; `review_facility_claim(approve)` creates exactly one `facility_managers` row and flips `is_portal_admin` to true; a manager cannot call `review_facility_claim`.
