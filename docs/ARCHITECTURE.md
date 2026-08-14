# kickr-web — Architecture & Pre-Launch Review Guide

_Written 2026-07-20 for an external engineering review before launch. Everything
here is verifiable in the repo; known gaps are listed honestly in §7._

## 1. What this is

**kickr** is a pickup-soccer service in Colorado. Players use the iOS app
("Game Finded", separate repo). This repo is the entire web surface at
**getkickr.com**, and it is really two products in one deployment:

- **Marketing site** (public, SEO-driven): landing pages for players and for
  **indoor soccer facilities** (the B2B customer), plus a content/SEO engine.
- **Facility portal** (`/admin`, authenticated): where facility managers run
  their venue (fields, slots, pricing) and the operator approves claims.

There is **no application server of our own**. The browser and the server-rendered
pages talk directly to a shared Supabase (hosted Postgres) backend — the same
project the iOS app uses. Security is therefore enforced *in the database*
(§4), not in this codebase's request handlers.

**Stack:** Next.js 16 App Router (note: this major version renamed/changed APIs —
see `AGENTS.md`; docs ship in `node_modules/next/dist/docs/`) · React 19 ·
Tailwind v4 (CSS `@theme`, no config file) · `@supabase/ssr` + `supabase-js` ·
Vitest 4 · deployed on Vercel.

## 2. System context

```
┌─────────────┐     ┌──────────────────────────────┐
│  iOS app    │────▶│  Supabase project "Pickup App"│◀──── kickr-web (this repo)
│ (separate   │     │  Postgres 17 + Auth + Storage │      SSR pages + browser
│  repo)      │     │  RLS + SECURITY DEFINER RPCs  │      (anon key only)
└─────────────┘     │  4 Edge Functions (Stripe) ───┼──▶ Stripe
                    └──────────────────────────────┘
                    ┌──────────────────────────────┐
                    │  Supabase project "kickr-test"│◀──── tests/db (integration
                    │  byte-verified schema clone   │       suite, never prod)
                    └──────────────────────────────┘
```

- **Prod** Supabase project: `xrduhifwueagtlwibhme`. **Test**: `drcysaebqkelijbpxtln`
  (schema provably identical — see `supabase/README.md` for the md5-fingerprint
  verification story).
- **Migrations' single home is the iOS repo** (`Game Finded/supabase/migrations/`),
  because the project is shared. This repo's `supabase/` holds the test-project
  mirror, `pending/` dress-rehearsal SQL, and verbatim **edge-function backups**.
- Payments never touch this codebase: Stripe runs in 4 Supabase Edge Functions
  (`supabase/functions/README.md` — JWT rules, secrets, deploy flags).

## 3. The web app itself

### Host-based split ([src/proxy.ts](../src/proxy.ts))

Next.js 16 renamed middleware to "proxy". Ours does two jobs, driven purely by
the `Host` header: the **apex** (getkickr.com) serves marketing and bounces
portal paths to the **portal subdomain**, which serves the portal and bounces
marketing paths back. Second job: an optimistic auth gate — unauthenticated
`/admin/*` requests are redirected to `/login?returnTo=…` (sanitized against
open redirects in `lib/auth/adminGuard.ts`). The proxy only touches Supabase in
the portal zone, so public pages never pay for an auth lookup. **The proxy is
not the security boundary** — every server component and RPC re-checks
authorization at the database (§4).

### Route inventory

| Zone | Routes | Notes |
|---|---|---|
| Marketing | `/`, `/facilities`, `/host` | Player landing, B2B (indoor facilities) landing + waitlist, host page |
| SEO engine | `/games`, `/games/[city]`, `/venues`, `/venues/[venue]`, `/resources`, `/resources/[pillar]`, `/resources/[pillar]/[spoke]` | Driven by data modules in `src/content/` with **honest gating** (`gating.ts`) — a page only renders/indexes claims the data can back. JSON-LD via `lib/seo/schema.ts`; split sitemaps + robots |
| Legal | `/privacy`, `/terms`, `/support` | Drafts — contain `[bracketed]` placeholders, counsel review required (§7) |
| Auth | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/confirm` | Server Actions only (no browser Supabase client). Signup enforces password policy + rejects HaveIBeenPwned-breached passwords (k-anonymity range API). Login errors intentionally generic (anti-enumeration); signup reveals already-registered by founder's choice. **Portal-only sign-in** (`lib/auth/portalAccess.ts`): the app and the site share one auth pool, so an account with no facility side is refused and signed straight back out — players belong in the app |
| Portal | `/admin`, `/admin/facilities/[facilityId]`, `/admin/claim`, `/admin/claims` | Dashboard, facility management, manager claim flow, operator claim review |
| Machine | `/.well-known/apple-app-site-association`, `sitemap.ts`, `robots.ts` | Universal links (appID placeholder — §7) |

### Layers

- `src/app/` — routes, Server Actions (`actions.ts` colocated per route)
- `src/components/` — `ui/` (hand-rolled kit: Button, Card, Section…), `site/`
  (page sections), `brand/` (logo marks), `content/` (SEO blocks: Breadcrumbs,
  QuickAnswer, DataTable…)
- `src/content/` — typed data modules that *are* the SEO pages' content
  (cities, venues, resources, FAQs) + the gating logic (tested)
- `src/lib/` — `supabase/` (server/proxy clients + generated `database.types.ts`),
  `auth/` (pure guard helpers), `db/` (typed data access), `seo/`, `routing/`
  (pure host/path logic). Pattern throughout: **branchy logic is extracted into
  pure, unit-tested modules**; components and actions stay thin.

## 4. Security model (the part to scrutinize hardest)

**Trust boundary = Postgres.** Browsers are untrusted; there's no API server to
hide behind. The enforcement mechanisms, in order:

1. **RLS on every table** (47 policies at last verified count; an `ensure_rls`
   event trigger guards new tables). Reads are scoped by policy; there are no
   broad anon write policies.
2. **Writes via narrow `SECURITY DEFINER` RPCs** that validate server-side
   (e.g. `submit_venue_lead`). Function grants are least-privilege — some are
   service-role-only; `submit_venue_lead` excludes PUBLIC.
3. **Fail-closed role gates.** Portal access requires `is_portal_admin` /
   `can_manage_facility` to affirmatively pass. A fresh signup has *no* access
   until the operator approves a facility claim (`facility_managers` row is the
   grant). The site's sign-in surfaces add a product gate on top of that: the
   iOS app and the portal share one Supabase auth pool, so `hasPortalAccess`
   (portal sign-up tag OR `is_portal_admin` OR a claim on file) decides whether
   a correct password opens the portal at all — a player account is signed back
   out immediately, while one email that is *both* player and manager keeps
   working on both surfaces. Recent hardening (commit `22d7af1`): profiles
   privilege-escalation fix, storage + `search_path` hardening, EXECUTE grants
   restricted.
4. **Key hygiene.** Browser env carries only the publishable/anon key. The
   service-role key exists solely as an Edge Function secret. `.env*` is
   git-ignored; CI builds with inert placeholders.
5. **Edge functions**: 3 of 4 require a caller JWT; `stripe-webhook` instead
   verifies the Stripe signature (deployed `--no-verify-jwt`, by design).
6. **App-level details:** open-redirect-safe `returnTo`, anti-enumeration
   login, HIBP breached-password screening, session refresh confined to the
   portal zone.

**Change control:** schema changes are authored in `supabase/pending/`,
dress-rehearsed on kickr-test, run against the integration suite, and only then
applied to prod (recorded in the iOS repo's migrations). Tests physically
refuse the prod project ref.

## 5. Testing & CI

Two Vitest projects (`vitest.config.mts`):

- **unit** — jsdom, colocated `src/**/*.test.{ts,tsx}`: components, pure logic,
  SEO schema builders. Styling asserted via class names.
- **server** — node, `tests/**` + `src/**/*.server.test.ts`: proxy/action logic
  and **real network round-trips to kickr-test** (`tests/db/` covers auth flows,
  facility RLS visibility, portal role gating, host_update_match). Credentials
  from git-ignored `.env.test`; without it the DB suite self-skips
  (`describe.runIf`).

Currently ~35 files / ~211 tests. Gate: `npm run verify` (lint + typecheck +
test) locally; CI (`.github/workflows/ci.yml`) runs verify + production build
on every push/PR. **Caveat:** CI has no kickr-test secrets, so the DB-integration
suite runs only on dev machines (§7). Process rules: `CONTRIBUTING.md`.

## 6. Repo map

```
src/                  app code (see §3 layers)
tests/                db-integration suite + support (env loader, fixtures, clients)
supabase/             baseline.sql (verified schema), pending/ (rehearsal SQL),
                      functions/ (edge-function source backups) — READMEs inside
docs/                 this file · DEPLOY (launch runbook) ·
                      PROD_PROMOTION_FACILITIES (migration promotion) · APP_STORE_* (ASO/privacy)
scripts/              gen-brand-assets.mjs (icons/OG image from the brand mark)
.github/              CI + PR template (TDD/security checklist)
CONTRIBUTING.md       the process: TDD loop, test taxonomy, security rules
CLAUDE.md / AGENTS.md AI-agent session context (multiple agents work this repo)
```

## 7. Known gaps & launch blockers (honest list)

Deliberately tracked, not hidden — full runbook in [DEPLOY.md](DEPLOY.md):

1. **Legal pages are drafts** with visible `[bracketed]` placeholders (entity,
   governing law, ages, processor). Counsel review required before publishing.
2. **Universal links**: AASA serves `[APPLE_TEAM_ID].[BUNDLE_ID]` — must be the
   real appID before iOS deep links work.
3. **App Store CTAs**: `lib/appLinks.ts` `APP_STORE_URL` is a placeholder id.
4. ~~**Facility-claims backend**~~ — **resolved (prod, 2026-07-25).** The
   `facility_claims` schema + RPCs
   (`supabase/pending/20260720154500_facility_claims.sql`) are live on
   kickr-test *and* prod, with integration coverage in
   `tests/db/facilityClaims.integration.test.ts`; the claim UI runs on the real
   `src/lib/db/claims.ts` layer (the old seam is a re-export). Verified on prod
   after promotion: table + partial unique index + 3 RLS policies + 6 functions,
   `search_path` pinned empty, EXECUTE limited to `authenticated`/`service_role`
   (`is_portal_operator` also to `anon`, by design). **Facilities verification
   resolved (prod, 2026-07-30):** the directory columns and three verification
   RPCs are live via
   `Game Finded/supabase/migrations/20260730020000_facility_verification_backend.sql`,
   so `/admin/facilities/verify` is operational. **Still open:** the facility
   directory seed/geocode migrations and the SEO migration remain unpromoted;
   `/seo` is still dark on prod — see
   [PROD_PROMOTION_FACILITIES.md](PROD_PROMOTION_FACILITIES.md).
5. **One rehearsal migration is deliberately held back** (revoking hosts'
   direct `matches` UPDATE) until the iOS app ships its `host_update_match`
   swap — kickr-test-only until then.
6. **DB-integration tests don't run in CI** (no secrets wired) — they self-skip.
7. Content gaps: no real product screenshots (stylized CSS mockup), no social
   proof, player waitlist CTA is a mailto.
8. Deploy itself (Vercel project, env vars, DNS for apex + portal subdomain)
   is manual — runbook steps marked **(you)** in DEPLOY.md.

## 8. Suggested review focus

Where scrutiny pays off most, in order:

1. **RLS policies + grants** — `supabase/baseline.sql` is the full schema as
   deployed (verified against prod). Look for policy gaps, especially on newer
   portal tables and the pending SQL in `supabase/pending/`.
2. **Edge functions** (`supabase/functions/`) — money paths: webhook signature
   handling, idempotent refunds, service-role usage confined to verified writes.
3. **Auth flows** — signup/login/reset Server Actions, `auth/confirm` token
   exchange, `safeReturnTo`, cookie handling in `lib/supabase/`.
4. **Proxy host-split logic** (`src/proxy.ts` + `lib/routing/hosts.ts`) —
   redirect/rewrite matrix across apex/subdomain/dev hosts.
5. **The claims flow** (§7.4) — RLS + operator-only gates on `facility_claims`
   and its RPCs (`supabase/pending/20260720154500_facility_claims.sql`).
6. **SEO gating** (`src/content/gating.ts`) — the "no unbacked claims" rule the
   whole content engine leans on.
