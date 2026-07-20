# Repo cleanup + TDD/security process — design

_2026-07-20. Approved by Gabe via in-session Q&A (all recommended options)._

## Goal

Trim stray files from the repo, organize docs conventionally, and codify the
already-working TDD + security practices into a written, enforced process.

## What stays as-is (deliberately)

The repo's engineering substance is already sound and is **not** reorganized:

- `src/{app,components,content,lib}` layout with colocated unit tests
- Two-project Vitest setup (`unit` jsdom / `server` node against kickr-test)
- CI (`.github/workflows/ci.yml`): lint → typecheck → test → build
- `supabase/` as the documented kickr-test schema mirror + edge-function backups
- Root `README`-adjacent agent docs `CLAUDE.md` / `AGENTS.md`

## Changes

1. **Strays → `design-refs/` (git-ignored).** `src/app/IMG_8112–8116.PNG` (untracked
   iPhone screenshots) and `src/app/HOME_PAGE.md` (file-map reference) move to a new
   root `design-refs/` folder, added to `.gitignore`. Nothing is deleted; nothing is
   committed. Empty `src/Website assets/` tree is removed.
2. **Docs → `docs/`.** `BUILDING.md`, `DEPLOY.md`, `CLAIMS_HANDOFF.md`,
   `PORTAL_HANDOFF.md` move (git mv) to `docs/`. In-repo references updated
   (`src/app/admin/claims/data.ts` comments). Root keeps `README.md`, `CLAUDE.md`,
   `AGENTS.md`, `CONTRIBUTING.md`.
3. **Real `README.md`.** Replace the stock create-next-app boilerplate with what the
   project actually is: kickr marketing site + facility portal, stack, quickstart,
   scripts, repo map, doc links.
4. **`CONTRIBUTING.md` — the process.** Codifies the TDD loop (failing test first;
   unit vs server test taxonomy; kickr-test only, never prod) and the security
   architecture rules (browser gets anon key only; RLS + narrow SECURITY DEFINER
   RPCs; fail-closed guards; migration dress-rehearsal flow kickr-test → founder
   approval → prod via the iOS repo's migration home; secrets policy).
5. **PR template.** `.github/pull_request_template.md` with a TDD/security checklist
   mirroring CONTRIBUTING.

## Out of scope

- Wiring kickr-test secrets into CI (declined for now; suite self-skips without env)
- Any change to `src/` code, routes, styling, or the Supabase schema
- Restructuring `supabase/` or `tests/`

## Verification

`npm run verify` (lint + typecheck + test) must pass after the moves; grep confirms
no dangling references to the old doc paths.
