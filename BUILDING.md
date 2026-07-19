# kickr-web — Build Notes & Handoff

_Last updated: 2026-07-18c. Read this fully before continuing in a new session._

> **Status: Phase A done, NOT launch-ready.** The site is now a **two-route** marketing
> site — `/` (player-facing) and `/facilities` (B2B) — sharing a real header/footer and a
> hand-rolled component kit. The facility waitlist form works end-to-end. It builds and runs
> clean, but content is still first-draft and Phases B–F remain — see §5/§6.

---

## 1. Run it (this machine has quirks — read this)

- **Node is portable-installed** at `C:\Users\gaber\nodejs` (v24.18.0 LTS), added to the
  User PATH. If a shell reports `node` not found, prepend it for that call:
  `$env:PATH = "C:\Users\gaber\nodejs;$env:PATH"`
- Use **PowerShell**, not the Bash tool (Bash reports "no suitable shell" on this machine).
- PowerShell tool calls **reset cwd and don't persist env** between calls — set PATH and
  `Set-Location "C:\Users\gaber\kickr-web"` at the top of each call.

```powershell
$env:PATH = "C:\Users\gaber\nodejs;$env:PATH"
Set-Location "C:\Users\gaber\kickr-web"
npm run dev      # http://localhost:3000
npm run build    # production build (passes today)
npm run lint
```

- `.env.local` holds the Supabase URL + **publishable (anon) key** — RLS-protected, safe
  to ship. **Never** put the service-role key here (this is a browser-exposed env).

---

## 2. What exists (file map)

| File | Purpose |
|------|---------|
| `src/app/page.tsx` | **Player-facing** landing: hero, 3 value props, how-it-works, secondary facilities CTA band |
| `src/app/facilities/page.tsx` | **B2B** landing: hero, 4 benefit cards, how-it-works, early-access waitlist form + per-page metadata |
| `src/app/layout.tsx` | Root layout — mounts `SiteHeader` + `<main>` + `SiteFooter`; SEO metadata (title template `%s · kickr`, OG, `metadataBase = getkickr.com`) |
| `src/app/globals.css` | Tailwind v4 `@import` + kickr brand tokens via `@theme` + `.shadow-soft` |
| `src/app/actions.ts` | `submitVenueLead` Server Action → calls the `submit_venue_lead` RPC |
| `src/components/WaitlistForm.tsx` | Client form (`useActionState`), idle/success/error states — built on the Field kit |
| `src/components/site/SiteHeader.tsx` | Sticky responsive header (client): nav + active states + mobile menu sheet |
| `src/components/site/SiteFooter.tsx` | Footer with Product/Company columns (legal links deferred to Phase D — no dead links) |
| `src/components/brand/Wordmark.tsx` | kickr wordmark (text; real SVG mark is Phase C) |
| `src/components/ui/*` | Component kit: `Container`, `Section`+`Eyebrow`, `Button` (link/button polymorphic), `Card`+`IconTile`, `Badge`, `Field`+`Input`+`Textarea` |
| `src/lib/cn.ts` | Dependency-free classname joiner |
| `src/lib/supabase/server.ts` | `@supabase/ssr` server client (cookie-wired, ready for the future `/admin` auth) |
| `.env.local` / `.env.example` | Supabase URL + publishable key |

**Stack:** Next.js 16.2.10 (App Router, Turbopack) · React 19 · Tailwind v4 (CSS `@theme`,
no `tailwind.config.js`) · `@supabase/ssr` + `@supabase/supabase-js`.

---

## 3. Backend (shared Supabase project `xrduhifwueagtlwibhme`)

The webapp talks **directly to the same Supabase project the iOS app uses** (no API server).

- **Table `venue_leads`** + **RPC `submit_venue_lead(jsonb)`** — anon-callable, validates
  facility name + email, inserts. No raw INSERT policy is exposed; admins read the table.
- **Migration source of truth:** `Game Finded/supabase/migrations/20260718140000_venue_leads.sql`
  — in the **iOS repo**, which is the single migration home for the shared project. When you
  add webapp backend, add the migration there too, and apply via the Supabase MCP recording
  the real version (see [[kickr-schema-ground-truth]] for the apply pattern).
- Connection: URL `https://xrduhifwueagtlwibhme.supabase.co`; publishable key in `.env.local`.

---

## 4. Locked decisions (don't re-litigate)

- **Architecture:** Next.js App Router + direct-to-Supabase (RLS + `SECURITY DEFINER` RPCs).
  SSR/SSG is deliberate — needed for SEO, the public `/match/{id}` page, and
  `apple-app-site-association` for universal links. (This is why we did NOT use Lovable/Vite.)
- **Placement:** `C:\Users\gaber\kickr-web`, its **own git repo, OUTSIDE iCloud** (keeps
  `node_modules` off iCloud sync). Deploys separately to Vercel. Same Supabase project as iOS.
- **Brand — canonical source is the Kickr Brand Guide v1.0 (2026).** Standalone HTML at
  `C:\Users\gaber\Downloads\Kickr Brand Guide.html` (claude.ai design workspace). Tokens in
  `globals.css`: Pitch Green `#1CA861`, Deep Green `#178A50`, teal `#0E9E86` (= icon-gradient
  stop; green→teal accents), Ink `#0B0B0C`, body `#4A4A50`, secondary `#8A8A8E`. **Icon
  gradient `#22C06E→#0E9E86` is reserved for the app icon / favicon / OG only** — in-page marks
  use a SOLID green squircle. Font: **SF Pro / system-ui** ("native voice"), NOT Geist. Page
  background stays **warm beige `#faf6ee`** (user's sanctioned ground-tone choice; the guide's
  own neutral is cool `#F2F2F7`). White cards, 24px panel radius, light scheme only.
- **Lead capture:** narrow anon RPC, never service-role in the public route.

---

## 5. Why it's NOT launch-ready (honest gaps)

**Content & positioning**
- ~~First-draft placeholder, no how-it-works/FAQ~~ **DEEPENED (Phase B):** both pages now carry
  brand-voice copy and real sections — player `/` has a hero ("Find a game. Lace up. Play
  today."), value props, a "lock it in" reliability section (live-roster product visual),
  how-it-works, a **player FAQ**, and a "get the app / notify me at launch" band; `/facilities`
  adds a "how the money works" section and a **facility FAQ**. FAQ is `src/components/site/FAQ.tsx`
  (native `<details>`, a11y, tested).
- Still missing: **social proof** (no real numbers/testimonials yet — kept honest, no fabricated
  stats), real **product screenshots**, and a functional **player waitlist** (the "notify me"
  CTA is a mailto today; a `player_waitlist` table/RPC would make it a real capture).
- Two audiences are split across `/` (players) and `/facilities` (operators) with a shared kit.

**Visual design**
- ~~Logo is a text wordmark~~ **DONE (Phase C):** real `KickrMark` → `src/components/brand/
  KickrMark.tsx`, geometry per the Brand Guide (`solid` in-page / `gradient` icon / `glyph`
  mono variants, tested). `Wordmark` is a mark+text lockup used in the header/footer. Site
  aligned to the Brand Guide v1.0 (tokens, native font, solid in-page mark, theme-color).
- ~~No OG share image, default favicon~~ **DONE (Phase C):** `src/app/icon.svg`,
  `apple-icon.png` (180), `favicon.ico` (16/32/48), and `opengraph-image.png` (1200×630)
  are generated from the mark by `scripts/gen-brand-assets.mjs`; Twitter card wired in metadata.
- ~~Emoji placeholder icons~~ **DONE (Phase C):** crafted line-icon set `src/components/ui/
  icons.tsx` (brand-green, in the IconTile) replaces emoji on both pages.
- ~~No motion/interaction polish~~ **DONE (Phase C):** `src/components/ui/Reveal.tsx` scroll-in
  fade/rise (IntersectionObserver, respects reduced-motion, no-JS `<noscript>` fallback);
  hover-lift cards; a live-pulse `Badge live`; a shine-sweep on the fill bar (`.shine-sweep`);
  floating-glass sticky header.
- ~~No phone mockup~~ **DONE (Phase C):** `src/components/site/PhoneMockup.tsx` — a pure CSS/SVG
  iPhone showing the app (nearby-games feed + Liquid-Glass floating tab bar), anchoring a split
  hero (`/`). It's a stylized mock, not a real screenshot — swap in real captures when available.
- ~~No mobile pass~~ **DONE (Phase C):** verified at 375px — hero/cards/form stack, no horizontal
  overflow, hamburger menu opens with the right links. Both `/` and `/facilities` clean.
- Still TODO: real **app screenshots**, and a full **a11y audit** (contrast, focus order,
  landmarks — reduced-motion is already handled).

**Launch-blockers (hard requirements)** — mostly built (Phase D), see `DEPLOY.md`.
- ~~No legal pages~~ **DRAFTED (Phase D):** `/privacy`, `/terms`, `/support` (shared
  `src/components/site/LegalPage.tsx`), linked in the footer. ⚠ They contain visible
  `[bracketed]` placeholders (legal entity, governing law, processor, ages) and **need
  counsel review + those values filled before publishing** — they are drafts, not legal advice.
- ~~No `apple-app-site-association`~~ **SERVED (Phase D):** route handler at
  `src/app/.well-known/apple-app-site-association/route.ts` → 200, `application/json`, no
  redirect, `/match/*` component. ⚠ appID is `[APPLE_TEAM_ID].[BUNDLE_ID]` — fill the real
  Team ID + bundle id before launch (entitlement `applinks:getkickr.com`; merchant hint
  `merchant.Soccer.Game-Finded`).
- ~~No sitemap/robots~~ **DONE (Phase D):** `src/app/robots.ts` + `src/app/sitemap.ts`.
- **Deploy / domain — still yours:** Vercel import + env vars + getkickr.com DNS. Full runbook
  in `DEPLOY.md`.

**Robustness**
- Lead RPC is anon-callable with **no rate-limiting / spam protection** (honeypot + throttle
  at minimum; consider Turnstile/hCaptcha). No admin notification on new lead.
- No analytics. No error monitoring. (Sitemap/robots now done.)

---

## 6. Roadmap to a good site (suggested order)

**Phase A — Structure & IA (decide first)**
- Choose the model: (a) player-first single page with a clear secondary facilities path, or
  (b) two distinct landings (`/` for players, `/facilities` for operators). Recommendation
  below in §7.
- Set up routes, a shared layout/nav/footer, and a small component kit (buttons, inputs,
  cards, section wrapper). Consider adding shadcn/ui for consistency.

**Phase B — Content & credibility**
- Write real copy per audience. Add "How it works" (3–4 steps), FAQ, and a facilities value
  section with concrete benefits. Add App Store "coming soon" capture for players.

**Phase C — Design polish**
- Real `KickrMark` SVG logo, product screenshots/illustration, typography scale, spacing
  rhythm, hover/scroll motion, mobile pass, OG image + favicon set, a11y audit.

**Phase D — Launch-blockers**
- Legal: `/privacy`, `/terms`, `/support` (can be MDX/static). Serve `apple-app-site-association`.
- Deploy to Vercel, point `getkickr.com`, set env vars in Vercel.

**Phase E — Growth & hardening**
- Analytics (privacy-friendly, e.g. Vercel/Plausible), sitemap + robots, structured data,
  lead spam protection + admin notification, performance budget.

**Phase F — The authenticated `/admin` zone** (separate, larger track)
- Supabase auth (email/password + the admin `is_admin` gate), middleware session refresh,
  then port the iOS `AdminView` RPCs (reconciliation doc Steps 9–10). This is the real reason
  the webapp exists (get admin off the App Store cycle) — but it's a big effort; keep it
  distinct from the marketing site.

---

## 7. Strategic notes (worth a think before building)

- **Pre-launch, the site's real job is facility lead-gen** (build the supply side) plus brand
  + player waitlist. The iOS app isn't live yet, so don't over-invest in player marketing until
  the app nears release — a lighter player section + a strong facilities pitch is the higher-
  leverage split right now.
- **Two audiences, one brand.** Recommendation: keep `/` player-facing (the consumer brand) with
  a prominent but secondary "For facilities" path to `/facilities`. Facility operators are a
  considered B2B decision and deserve their own page with depth; players need a fast, emotional
  hero. Mashing both onto one page (today's state) serves neither well.
- **Legal is a gating dependency, not a nicety** — App Store review will reject without a
  privacy policy + support URL, and payments need terms. Slot Phase D before any launch date.

---

## 8. Development workflow — TDD, branches, CI

**Test stack:** Vitest + React Testing Library + jsdom (`vitest.config.mts`,
`vitest.setup.ts`). Tests live next to source as `*.test.ts(x)` under `src/`. We do **not**
use Vitest globals — import `{ describe, it, expect, vi }` from `"vitest"` in each test.
jest-dom matchers (`toBeInTheDocument`, `toHaveClass`, …) are registered in the setup file.

**Commands:**
```powershell
npm run test         # vitest run — one-shot (CI mode)
npm run test:watch   # vitest — watch mode for the red→green loop
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run verify       # lint + typecheck + test (run before every push)
npm run build        # next build — the final gate
```

**TDD loop (do this for every feature/bugfix):**
1. **RED** — write a failing test that describes the behavior you want. Run `npm run test:watch`
   and watch it fail for the *right* reason.
2. **GREEN** — write the minimum code to make it pass.
3. **REFACTOR** — clean up with the test as a safety net; keep it green.

What to test: pure helpers (`cn`), UI-kit primitives (props → rendered output/classes/roles),
and client-component states (form idle/success/error). Server components that render async and
the real Supabase-backed Server Action are **not** unit-tested here — mock `@/app/actions`
(see `WaitlistForm.test.tsx`) and cover full-page/server behavior with E2E later (Playwright is
a planned follow-up, not yet set up).

**Branch & PR flow (one repo, `main` trunk — no separate front-end repo/branch):**
- Branch off `main`: `git switch -c feat/<slug>` (or `fix/<slug>`).
- Commit in small steps; keep `npm run verify` green.
- Open a PR → **GitHub Actions CI** (`.github/workflows/ci.yml`) runs lint → typecheck → test →
  build on every PR and on push to `main`. Merge only when green.
- Prefer squash-merge to keep `main` history clean.

**CI:** `.github/workflows/ci.yml` runs on Node 24 (matches local). The build step passes inert
placeholder Supabase env vars so it's hermetic (static pages don't hit Supabase at build). If you
add pages that read real data at build time, wire real values via repo **Secrets**, not literals.

---

## 9. Gotchas

- Tailwind **v4**: theme tokens live in `globals.css` `@theme`, there is no `tailwind.config.js`.
  Opacity like `bg-brand/12` works (v4 uses `color-mix`).
- Migrations belong in the **iOS repo's** `supabase/migrations/`, not here (single shared DB).
- Don't move `kickr-web` into the iCloud folder — `node_modules` sync will thrash.
- This machine's portable npm restricts install scripts (`sharp`/`unrs-resolver` show
  `allow-scripts` warnings) — harmless for dev/test/build; standard npm on CI builds them fine.
