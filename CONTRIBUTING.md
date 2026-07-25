# Contributing — the kickr-web process

The working agreement for every change in this repo, human- or agent-authored. Two
pillars: **TDD** and **security-first architecture**. The PR template mirrors this
file as a checklist.

## 1. The loop

1. **Red** — write the failing test first. A feature or bugfix starts as a test that
   demonstrates the missing behavior. If you can't write a test, extract the logic
   until you can (see §2 — pure logic belongs in `src/lib` / `src/content`).
2. **Green** — write the minimum code that passes.
3. **Refactor** — clean up with tests green.
4. **Gate** — `npm run verify` (lint + typecheck + all tests) must pass before every
   commit. CI re-runs verify + `next build` on every push/PR; a red CI is a stop-ship.

Read `node_modules/next/dist/docs/` before writing Next.js code — this major version
has breaking changes (see `AGENTS.md`).

## 2. Test taxonomy (where a test lives decides how it runs)

Vitest runs two projects (`vitest.config.mts`):

| Project | Files | Environment | Use for |
|---|---|---|---|
| `unit` | `src/**/*.test.{ts,tsx}` (colocated) | jsdom | Components, pure logic, schema/SEO builders |
| `server` | `tests/**/*.test.ts`, `src/**/*.server.test.{ts,tsx}` | node | Proxy/route logic, Server Actions, DB integration |

Conventions:

- **Colocate** unit tests next to the module (`Button.tsx` + `Button.test.tsx`).
- Assert component styling via **class names**, not computed CSS.
- Extract branching logic out of components/actions into pure functions so the
  interesting behavior is unit-testable without mocks (existing pattern:
  `src/content/gating`, claim-search filter, `lib/routing/hosts`).
- DB-integration tests (`tests/db/`) hit the real **kickr-test** Supabase project
  over the network. Credentials come from `.env.test` (git-ignored); without it the
  suite self-skips via `describe.runIf`. kickr-test setup and rebuild instructions:
  `supabase/README.md`.
- **Never point tests at prod.** Test helpers refuse the prod project ref; keep it
  that way. New integration fixtures go through `tests/support/`.

## 3. Security architecture (non-negotiables)

**Trust boundary:** the browser is untrusted; Postgres RLS is the enforcement line.
There is no API server to hide behind — every client talks to Supabase directly.

- **Keys.** Browser-exposed env (`.env.local`, `NEXT_PUBLIC_*`) carries only the
  publishable/anon key. The service-role key exists **only** as an edge-function
  secret (`supabase secrets set`) — never in this repo, never in any env file here.
- **Server-only secrets.** One exception to "no API server": the Resend inbound
  webhook (`src/app/api/webhooks/resend`) holds `RESEND_API_KEY` and
  `RESEND_WEBHOOK_SECRET` server-side. It authenticates by svix signature (as
  `stripe-webhook` does by Stripe signature), touches no Supabase client and no
  user data, and fails closed when either var is absent. Any future route of this
  shape must clear the same bar: unprefixed env, signature-authenticated, no RLS
  bypass.
- **Data access.** Every table gets RLS; writes go through narrow `SECURITY DEFINER`
  RPCs that validate inputs server-side (pattern: `submit_venue_lead`). No broad
  INSERT/UPDATE policies to anon. Privileged columns are protected against
  self-escalation (see commit `22d7af1`).
- **Fail closed.** Auth/role gates default to deny (`is_portal_admin` pattern —
  `src/lib/auth/adminGuard`). New portal surfaces get a guard test proving the
  unauthenticated and wrong-role paths are rejected.
- **Migrations.** Author SQL in `supabase/pending/` → dress-rehearse on
  **kickr-test** → run the DB-integration suite → founder approval → apply to prod
  and record it in the iOS repo's `Game Finded/supabase/migrations/` (the single
  migration home for the shared project). Prod is never the first environment a
  migration touches. After schema changes, regenerate
  `src/lib/supabase/database.types.ts` and check Supabase advisors.
- **Edge functions.** Deployed code is backed up verbatim in `supabase/functions/`
  (see its README for JWT/secret rules — `stripe-webhook` authenticates by Stripe
  signature, everything else requires a caller JWT). If you edit a function, re-pull
  the backup so it doesn't drift.
- **Secrets hygiene.** `.env*` is git-ignored — keep it that way. No credentials,
  project service keys, or tokens in code, comments, docs, or test fixtures
  (kickr-test anon key in `.env.test` is the only sanctioned local credential).

## 4. Repo hygiene

- New docs go in `docs/`; root is reserved for `README`, `CONTRIBUTING`,
  `CLAUDE.md`/`AGENTS.md`.
- Screenshots and scratch references go in `design-refs/` (git-ignored) — never in
  `src/`.
- Multiple agent sessions may work this repo concurrently; stage only your own
  files, and check `git status` for other sessions' work before committing.
