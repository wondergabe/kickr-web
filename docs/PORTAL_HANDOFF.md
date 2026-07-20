# kickr Admin Portal — Frontend Handoff

_For the session that builds the polished `/admin` portal UI. Written by the backend/portal-foundation session. Last updated: 2026-07-19._

You're inheriting a **working, tested backend and data layer** plus **minimal reference screens**. Your job is the real portal UI — layout, components, styling, interactions, responsive, a11y — on top of an already-wired auth boundary, role gate, and typed data-access layer. **No plumbing required.**

---

## 1. What the portal is (and who uses it)

A browser admin surface so **facility managers** can run their venue (pricing, slots) without waiting on an iOS release, and the **operator** (the founder) can manage everything. Players/hosts never touch the webapp — they're on iOS. So the portal's users are **facility managers** and **you/the operator**.

The portal lives under **`/admin`** (+ `/login`). The public marketing site (`/`, `/facilities`, legal, FAQ) is a **different session's** territory — don't touch it.

---

## 2. Run it & test it

- Node is portable at `C:\Users\gaber\nodejs` (v24). Use **PowerShell**; prepend PATH each call:
  `$env:Path = "C:\Users\gaber\nodejs;" + $env:Path`
- `npm run dev` (http://localhost:3000) · `npm run verify` (lint+typecheck+test) · `npm run build`
- Tests: two Vitest projects — **`unit`** (jsdom, `src/**/*.test.tsx`) and **`server`** (node, `tests/**` + `src/**/*.server.test.ts`). DB integration tests run against **kickr-test** only when `SUPABASE_TEST_SERVICE_ROLE_KEY` is set in `.env.test` (already set up locally; they `describe.runIf(...)`-skip otherwise, e.g. in CI).

> ⚠️ **The app currently points at PROD** (`.env.local` → `xrduhifwueagtlwibhme`). To click through the portal live against safe test data, point a dev env at **kickr-test** (`drcysaebqkelijbpxtln`) and seed a manager. That's a config task worth doing early — ask the backend session if you want a seed script.

---

## 3. The data contract — call these, never write your own queries

**Lint/architecture rule: no `supabase-js` imports outside `lib/`.** In server components and server actions, get a client with `createClient()` and pass it to a `lib/db` function. Everything is typed against generated `Database` types (`src/lib/supabase/database.types.ts`).

```ts
import { createClient } from "@/lib/supabase/server"; // Promise<SupabaseClient<Database>>, cookie session
```

**`src/lib/db/portal.ts`**
- `isPortalAdmin(supabase): Promise<boolean>` — is the signed-in user a manager or the operator? Fails closed.

**`src/lib/db/facilities.ts`** (types exported: `Facility`, `Field`, `Slot`, `FacilityDashboard`)
- `listManagedFacilities(supabase): Promise<Facility[]>` — their own for a manager, all for the operator, none otherwise.
- `listFacilityFields(supabase, facilityId): Promise<Field[]>`
- `listUpcomingSlots(supabase, facilityId): Promise<Slot[]>` — soonest first, next 200.
- `getFacilityDashboard(supabase, facilityId): Promise<FacilityDashboard | null>` — `{ upcomingOpenSlots, claimedMatchesUpcoming, confirmedPlayers7d, fillRate7d }`. Throws if the caller doesn't manage the facility.
- `repriceSlot(supabase, slotId, newPrice): Promise<void>` — guarded (manager + slot open/unreserved). Throws the DB message on any violation.
- `updateFieldDefaultPrice(supabase, fieldId, newPrice): Promise<void>` — RLS-gated; throws if not permitted.
- `setSlotClosed(supabase, slotId, closed: boolean): Promise<void>` — takes an open slot off the board / puts a closed one back; a claimed slot is never touched.

**Server actions already written** (use with `useActionState`):
- `src/app/login/actions.ts` → `login(prev, formData)`, `logout()`
- `src/app/admin/facilities/[facilityId]/actions.ts` → `repriceSlotAction`, `updateFieldPriceAction`, `toggleSlotAction` (all return `{ ok?: boolean; error?: string }`)

**Need a data function that doesn't exist yet** (e.g. edit a facility's address, list blackout dates, availability rules)? **Don't write the query yourself — ask the backend session to add a tested `lib/db` function + RPC/migration.** That's the contract that keeps RLS and types honest.

---

## 4. What exists (routes) — restyle/expand these

| Route | File | State |
|---|---|---|
| `/login` | `src/app/login/` (`page.tsx`, `LoginForm.tsx`, `actions.ts`) | Working email/password form, minimal styling |
| `/admin` | `src/app/admin/page.tsx` | Gated; lists managed facilities (links to detail). Bare. |
| `/admin/facilities/[facilityId]` | `src/app/admin/facilities/[facilityId]/` | Dashboard stats + fields (default-price editor) + slots (reprice, close/reopen). Functional, unstyled. |
| Auth guard | `src/proxy.ts` | **Next 16 renamed Middleware → Proxy.** Redirects unauthenticated `/admin/*` → `/login?returnTo=…`. |

**Auth/role behavior you can rely on:**
- Unauthenticated → bounced to `/login` (returnTo preserved), signs in, lands back.
- Signed-in **non-admin** → `/admin` shows a clean **"No admin access"** state (not an error).
- Manager sees only **their** facilities; operator sees **all**. Enforced in the DB (RLS + `is_portal_admin`), not just the UI.

---

## 5. What's NOT done — your work

- An **admin shell/layout** (`app/admin/layout.tsx`) — the portal likely wants its own chrome, not the marketing header/footer. Add a header with the venue/user and a **sign-out** button (the `logout()` action exists; there's no UI for it yet).
- Real **layout & components** for the facility list, dashboard stat cards, fields table, and slots table — with proper **loading, empty, and error states**.
- **Pending/optimistic** UI on the mutation forms (reprice, field price, slot toggle) — right now they're bare `<form>` + `useActionState`.
- **Responsive + a11y** passes (the reference screens are desktop-ish and un-audited).
- Polished **`/login`** (the marketing-quality brand treatment).

**Design system is ready to use:** `src/components/ui/*` (`Container`, `Section`+`Eyebrow`, `Button`, `Card`+`IconTile`, `Badge`, `Field`/`Input`/`Textarea`), `src/components/brand/*` (`KickrMark`, `Wordmark`), and brand tokens in `globals.css` `@theme` (pitch green `#1ca861`, teal `#14b8a6`, warm beige bg, light scheme). The reference screens deliberately use plain utility classes — swap in the kit.

---

## 6. Ownership boundaries (three sessions in one repo)

- **Backend/portal-foundation session** (owns, don't edit): `src/proxy.ts`, `src/lib/db/**`, `src/lib/supabase/**`, `tests/**`, `supabase/**`, `database.types.ts`, CI, migrations. Ask it for new data functions.
- **You — portal-frontend session** (own): `src/app/admin/**` UI + components + styling, `src/app/login/**` styling. Add `app/admin/**` components freely.
- **Marketing-frontend session** (don't collide): the public site — `src/app/page.tsx`, `src/app/facilities/**`, legal/FAQ/SEO, `SiteHeader`/`SiteFooter`, and shared bits in `src/components/site/**` and `globals.css`. Coordinate before editing shared files.

**Commit discipline:** stage only your files (`git add <paths>`, never `git add -A`) — three sessions share this working tree, so a blanket add will sweep up others' uncommitted work.

---

## 7. Spec IDs = shared vocabulary (from the PRD §8)

Reference these instead of re-describing behavior:
- **A1** unauth → `/login` w/ returnTo · **A2** login success · **A3** non-enumerating error · **A4** sign-out · **A7** non-admin "no access" · **A8** manager sees only their facilities / operator sees all · **A9** manager can't reach another facility's data.
- **D1–D4** — host match-edit hardening (backend; relevant only if you build host-facing views later).

All of A1–A9 and D1–D4 are implemented and tested green against kickr-test.

---

## 8. Guardrails you don't need to worry about (they're enforced in the DB)

- A non-manager can't read or change another venue's data (RLS + `can_manage_facility`).
- A host can't tamper with retail pricing or dodge the match guards (the `host_update_match` lockdown).
- A claimed/reserved slot can't be repriced or closed.

So build the UI optimistically — if a mutation would violate a rule, the `lib/db` function throws the DB's message and the action returns it in `state.error`. Just surface it.

---

## 9. Status / prod

Portal foundation (auth, role gate, pricing lockdown, typed data layer, facility detail + editing) is **built, tested, and pushed to `main`**. There are **4 pending-prod migrations** in `supabase/pending/` applied to **kickr-test only** — **prod is untouched** and stays that way until a single reviewed batch (founder approval + an iOS one-line swap). **Do not apply anything to prod.**
