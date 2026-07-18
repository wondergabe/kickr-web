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
- **Brand (from iOS `Theme.swift`):** pitch green `#1ca861`, teal accent `#14b8a6`, warm
  beige bg `#faf6ee`, white cards, 22px squircle radius, soft shadows. Light scheme only
  (the app pins light). Tokens live in `globals.css`.
- **Lead capture:** narrow anon RPC, never service-role in the public route.

---

## 5. Why it's NOT launch-ready (honest gaps)

**Content & positioning**
- Copy is first-draft placeholder. No real "how it works", no FAQ, no social proof, no
  concrete facility value (numbers, testimonials, screenshots).
- The single page serves two very different audiences (players vs. facility operators) mashed
  together. Needs a deliberate information architecture (see §6).

**Visual design**
- Logo is a text wordmark, not the real `KickrMark` (port the iOS Canvas logo → SVG).
- All imagery is emoji placeholders — needs real product screenshots / illustration / photography.
- No mobile pass, no motion/interaction polish, no OG share image, default favicon.
- Accessibility not audited (contrast, focus order, semantic landmarks, reduced-motion).

**Launch-blockers (hard requirements)**
- **No legal pages** — Privacy Policy + Terms of Service are required by the App Store AND by
  Stripe/payments. A **support URL** is an App Store submission requirement.
- **No `apple-app-site-association`** served (static JSON, correct content-type, no redirect) —
  universal links (`getkickr.com/match/{id}`) break without it.
- No deploy / domain (Vercel + getkickr.com DNS).

**Robustness**
- Lead RPC is anon-callable with **no rate-limiting / spam protection** (honeypot + throttle
  at minimum; consider Turnstile/hCaptcha). No admin notification on new lead.
- No analytics. No sitemap/robots. No error monitoring.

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

## 8. Gotchas

- Tailwind **v4**: theme tokens live in `globals.css` `@theme`, there is no `tailwind.config.js`.
  Opacity like `bg-brand/12` works (v4 uses `color-mix`).
- The webapp repo has only create-next-app's initial commit; **all app code above is
  uncommitted** — commit early in the next session.
- Migrations belong in the **iOS repo's** `supabase/migrations/`, not here (single shared DB).
- Don't move `kickr-web` into the iCloud folder — `node_modules` sync will thrash.
