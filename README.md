# kickr-web

Marketing site and facility-manager portal for **kickr** (pickup soccer, Colorado) at
[getkickr.com](https://getkickr.com). Players use the iOS app; this repo is the web
surface: the public site (`/`, `/facilities`, `/host`, `/games`, `/venues`,
`/resources`, legal pages) and the `/admin` portal where facility managers run their
venues.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind v4 · Supabase
(`@supabase/ssr`) — direct-to-Supabase with RLS, no API server. Shares its backend
with the iOS app.

## Quickstart

```bash
npm install
npm run dev        # http://localhost:3000
```

Copy `.env.example` → `.env.local` (Supabase URL + publishable key — never the
service-role key). Node 24; on Windows the repo lives outside iCloud to keep
`node_modules` off sync.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run verify` | Lint + typecheck + tests — the pre-commit gate |
| `npm run test` / `test:watch` | Vitest (unit + server projects) |
| `npm run build` | Production build |

## Repo map

```
src/app/         Routes (App Router) — marketing site + /admin portal
src/components/  ui/ (kit) · site/ (sections) · brand/ · content/ (SEO blocks)
src/content/     Data modules driving SEO pages (cities, venues, resources…)
src/lib/         auth/ · db/ (typed data access) · seo/ · supabase/ · routing/
tests/           DB-integration suite (runs against kickr-test, never prod)
supabase/        kickr-test schema mirror + edge-function source backups (docs inside)
docs/            ARCHITECTURE (system deep-dive) · DEPLOY + PROD_PROMOTION (runbooks) · APP_STORE (ASO/privacy)
scripts/         Brand-asset generation
```

## Process

**[CONTRIBUTING.md](CONTRIBUTING.md)** is the working agreement: TDD loop, test
taxonomy, and the security architecture rules (RLS-first, secrets policy, migration
flow). CI enforces `verify` + build on every push/PR. Agent-session context lives in
`CLAUDE.md` / `AGENTS.md`.
