# kickr-web — Deploy & Launch Runbook

Everything needed to take getkickr.com live on Vercel. Steps marked **(you)** need
your accounts/credentials and can't be automated from the codebase.

---

## 0. Before you launch — fill these in

The site is deploy-ready, but a few values are intentionally left as placeholders
so nothing incomplete ships by accident. Search the repo for `[` brackets:

- **Legal pages** (`src/app/privacy`, `src/app/terms`) — replace `[Legal Entity Name]`,
  `[State/Country …]`, `[Stripe / payment processor]`, `[13/16]`, `[18]`, `[GDPR/CCPA]`.
  **Have counsel review both before publishing — these are drafts, not legal advice.**
- **Universal links** (`src/app/.well-known/apple-app-site-association/route.ts`) —
  replace `[APPLE_TEAM_ID].[BUNDLE_ID]` with the real appID. Team ID is in your Apple
  Developer account / Xcode → Signing; the app entitlement is `applinks:getkickr.com`
  and the Apple Pay merchant is `merchant.Soccer.Game-Finded` (hints the bundle id).

## 1. Prerequisites (you)

- Code pushed to a GitHub repo (this repo).
- A [Vercel](https://vercel.com) account (free Hobby tier is fine to start).
- Access to the **getkickr.com** DNS at your domain registrar.
- The Supabase **URL** + **publishable (anon) key** (already in `.env.local`).

## 2. Import the project to Vercel (you)

1. Vercel → **Add New… → Project** → import this GitHub repo.
2. Framework preset: **Next.js** (auto-detected). Build command `next build`,
   output auto. No overrides needed.
3. Add **Environment Variables** (Production + Preview) — copy from `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the publishable key — safe to expose; RLS-protected)
   > Never add the Supabase **service-role** key here — this is a browser-exposed app.

   Plus the two **server-only** Resend vars for inbound mail forwarding (no
   `NEXT_PUBLIC_` prefix, so they stay out of the browser bundle):
   - `RESEND_API_KEY` — from Resend → API Keys
   - `RESEND_WEBHOOK_SECRET` — the signing secret on the webhook in Resend → Webhooks
4. **Deploy.** You'll get a `*.vercel.app` URL to smoke-test first.

## 3. Point the domain (you)

1. Vercel → Project → **Settings → Domains** → add `getkickr.com` and `www.getkickr.com`.
2. At your registrar, add the DNS records Vercel shows — typically:
   - `getkickr.com` → **A** record to Vercel's IP (Vercel displays the current value), or an ALIAS/ANAME if your registrar supports it.
   - `www` → **CNAME** to `cname.vercel-dns.com`.
3. Wait for DNS to propagate; Vercel issues the SSL cert automatically.

## 3b. Inbound email (you)

The site publishes `hello@getkickr.com` and `privacy@getkickr.com`. MX for the
domain points at Resend, so there is no mailbox behind those addresses.

Received mail is always visible in **Resend → Receiving**, webhook or not — it is
never lost. What that tab cannot do is notify you that something arrived, or let
you reply (replying is API-only, with hand-set `In-Reply-To` and `References`
headers). The webhook at `src/app/api/webhooks/resend/route.ts` forwards each
message into Gmail so a published address behaves like a real inbox instead of a
log you have to remember to check.

Setup below is therefore optional-but-recommended: skip it and mail still
arrives in Resend; complete it and mail reaches you where you already work.

1. Resend → **Webhooks** → set the `email.received` endpoint to
   `https://www.getkickr.com/api/webhooks/resend`.
   (It previously pointed at the site root, which ignored the payload.)
2. Copy that webhook's **signing secret** into `RESEND_WEBHOOK_SECRET` in Vercel.
3. Add `RESEND_API_KEY` in Vercel.
4. Send a test email to `hello@getkickr.com` and confirm it arrives in Gmail with
   the subject tagged `[hello@]` and **Reply** addressed to the original sender.

> Do not point any forwarding destination at an `@getkickr.com` address. Resend
> receives the whole domain, so a forward aimed back at it re-triggers the
> webhook in a loop. The handler guards against this, but the guard is the last
> line, not the first.

## 4. Post-deploy verification

Once live on the real domain, confirm:

- [ ] `https://getkickr.com` loads; `/facilities`, `/privacy`, `/terms`, `/support` all 200.
- [ ] Favicon shows in the tab; sharing a link renders the OG card (test with
      [opengraph.xyz](https://www.opengraph.xyz)).
- [ ] `https://getkickr.com/robots.txt` and `/sitemap.xml` return correctly.
- [ ] **Universal links:** `curl -i https://getkickr.com/.well-known/apple-app-site-association`
      returns **200**, `content-type: application/json`, **no redirect**, and the real appID.
      Then validate with Apple's [AASA validator](https://search.developer.apple.com/appsearch-validation-tool/).
- [ ] Facility waitlist form submits and the lead lands in Supabase (`venue_leads`).

## 5. Growth follow-ups (not launch blockers)

- Analytics (privacy-friendly — Vercel Analytics or Plausible).
- Lead spam protection (honeypot + rate limit on the `submit_venue_lead` RPC).
- A real `player_waitlist` capture (today the player "notify me" CTA is a mailto).

---

## 6. Three hosts, three jobs

This section documents `portal.` (live for a while) and `cms.` (new), neither of
which was previously written down here.

| Host | Serves | Vercel project |
|---|---|---|
| `getkickr.com`, `www.getkickr.com` | public marketing site | `kickr-web` (existing) |
| `portal.getkickr.com` | facility-manager portal | `kickr-web` (existing — same project) |
| `cms.getkickr.com` | operator-only CMS + SEO admin | a **second** Vercel project, deployed from the same repo/branch |

The CMS needs its own Vercel project, not just its own domain on the existing
one, because **Vercel Deployment Protection is project-scoped**. Enabling it on
`kickr-web` would password-protect the public marketing site and the portal
along with it. A second project lets `cms.` carry Password Protection while
`getkickr.com`, `www`, and `portal.` stay open. Both projects build from the
same repo — the proxy's Host-header dispatch (`src/proxy.ts`) is what makes
each host behave differently at runtime, so there is no divergent bundle to
keep in sync.

**DNS is on SiteGround** (`ns1/ns2.siteground.net`) — not Cloudflare. No
nameserver migration is needed. `portal` is already a CNAME to
`cname.vercel-dns.com`; `cms` needs its own record.

`cms.getkickr.com` was attached to the `kickr-cms` project on 2026-07-26, and
Vercel issued this project-specific target:

```
cms   CNAME   d49de322f4ab2e78.vercel-dns-017.com.
```

Use that one. Vercel notes it is expanding its IP range and recommends the
per-project target over the legacy shared `cname.vercel-dns.com` / `76.76.21.21`
— the legacy records still work, so `portal` does not need changing, but a new
record should use the value above. Until this record exists the domain shows
**Invalid Configuration** in Vercel, which is expected, not a fault.

**Supabase Auth → URL Configuration → Redirect URLs** should still include
`https://cms.getkickr.com/**` — it's harmless and correct to have there for
any future email-based flow (password recovery via the Supabase dashboard,
an eventual invite flow, etc.). But it is **not** required for the CMS login
to work today: `login()` in `src/app/cms/login/actions.ts` calls
`supabase.auth.signInWithPassword()` and then Next's own `redirect()` — a
same-origin server action, not a Supabase email link — so the redirect
allowlist is never consulted on that path. Don't debug a broken CMS sign-in
by looking here; look at `is_cms_operator()` and the `cms_operators` seed row
first (§7 below).

---

## 7. Launching the CMS host (you)

These are manual, owner-performed steps — not code, and not something an
agent should attempt.

**Do these in this exact order.** This branch collapses two spec steps into
one `kickr-web` deploy: the moment the new code ships, `/admin/cms` and
`/admin/seo` cease to exist on the portal, *and* `/cms` / `/seo` start
404ing on the portal and apex hosts. That makes the relative order of
"apply migrations" vs. "deploy `kickr-web`" a real correctness question, not
a formality — the two orderings fail differently:

- **Deploy `kickr-web` before the migrations:** `is_cms_operator()` doesn't
  exist yet, so `isCmsOperator()` (which calls it) fails closed and **every**
  `/cms` and `/seo` request 404s in production — a hard outage of the entire
  CMS, for anyone, until the migrations catch up.
- **Apply migration `20260726100100` before deploying `kickr-web`:** the
  still-live *old* code still lets the current portal operator
  (`gabe.ramos097@gmail.com`) into `/admin/cms` (it gates that route with
  `is_portal_operator()`, unchanged). But the RPCs that route now calls have
  been repointed to `is_cms_operator()`, and that table has only the new CMS
  operator in it — so every write the old UI attempts is refused. Nobody can
  publish, but nothing is publicly broken: the failure is scoped to the one
  already-privileged operator clicking Save, not to site visitors or to the
  CMS's own new front door (which doesn't exist yet).

  Only migration `20260726100000` (the new table + `is_cms_operator()`
  function, unused by any currently-deployed code) is backward-compatible
  with what's live in production today. `20260726100100` (which repoints 13
  existing RPCs onto that function) is not — it's the one that opens the
  "old UI, new authorization rule" gap described above.

  Between these, the second ordering is the only safe one: a temporary
  publish block on a route only the owner uses is recoverable and low-stakes;
  a public 404 across the entire CMS is not. So: migrations (and the CMS
  project standing up a working `cms.getkickr.com`) go first, and the
  `kickr-web` deploy — the step that actually cuts off `/admin/cms` and
  starts 404ing `/cms`/`/seo` elsewhere — goes last, once the replacement
  front door already works. Deploying `kickr-web` first would also mean
  there's a window with **no working CMS entry point at all**: the old path
  is gone (new code) and the new path doesn't exist yet (CMS project not
  created). Standing up the CMS project before that deploy closes that gap.

1. ~~**Apply the CMS migrations to production**~~ — **DONE 2026-07-26.** Both
   are live on `xrduhifwueagtlwibhme` and recorded in
   `supabase_migrations.schema_migrations` as `20260726122843
   cms_operators_role_gate` and `20260726123319 cms_rpcs_use_cms_operator`
   (the version stamps are apply-time, not the filenames — mind that when
   reconciling with the iOS repo). `cms_operators` holds exactly
   `gabriel688466@gmail.com`; `portal_operators` still holds exactly
   `gabe.ramos097@gmail.com`; the two are disjoint.

   Verified after applying: all 13 functions differ from their pre-migration
   definitions by **only** the predicate name (checked by hashing each
   `pg_get_functiondef` with `is_portal_operator`→`is_cms_operator`
   substituted, before and after). `list_facility_claims` and
   `review_facility_claim` are untouched on the portal role, all three
   `cms-media` write policies moved to the CMS role, the public-read policy
   did not, and `anon` has no grant on `upsert_cms_page`.

   One thing this surfaced that the plan had wrong: prod and kickr-test were
   **not** byte-identical. Prod's function bodies carry CRLF line endings
   (pasted from a Windows file into the SQL editor) and prod's
   `upsert_cms_page` retained two SQL comments that kickr-test's live copy had
   lost. The migration file carries those comments, so applying it preserved
   them. If you ever regenerate a migration from a live definition, generate
   it from **prod**, not from kickr-test.

   **From here until step 8, `/admin/cms` on the live site cannot save.** That
   is the intended transitional gap described above — the RPCs now check
   `is_cms_operator()` and the deployed portal operator isn't one. Nothing
   public is broken and no page is affected (prod has zero CMS pages).

   <details><summary>Original instructions (for reference)</summary>

   Apply in this exact order:

   ```
   1. supabase/pending/20260726100000_cms_operators_role_gate.sql
   2. supabase/pending/20260726100100_cms_rpcs_use_cms_operator.sql
   ```

   **The order is not cosmetic.** Migration 2 redefines 13 functions to call
   `public.is_cms_operator()`. If it runs before migration 1 creates that
   function, every CMS and SEO write on production starts failing with
   `function public.is_cms_operator() does not exist` — a hard outage of the
   CMS write path.

   Even after both migrations are applied in the right order, every write
   still fails authorization, because `cms_operators` starts **empty** — no
   row means `is_cms_operator()` returns `false` for everyone, including the
   real operator. **Apply migration 2 and the seed insert below in the same
   transaction**, so there is never a window where the RPCs check a
   populated function against an empty table:

   ```sql
   -- same transaction as migration 20260726100100:
   insert into public.cms_operators (user_id)
   values ('0e003e0f-017d-43d9-acaa-fc88f6259bb1'); -- gabriel688466@gmail.com
   ```

   This identity goes in **`cms_operators`**, not `portal_operators`. The
   existing portal operator, `gabe.ramos097@gmail.com`
   (`b69163f3-e9d5-4b2a-b0b9-c8cec43b36cf`), is untouched by this migration and
   keeps its `portal_operators` row — claims and facility-verify access are
   unaffected.

   Both migrations are already applied to **kickr-test**
   (`drcysaebqkelijbpxtln`). Production (`xrduhifwueagtlwibhme`) has neither
   `cms_operators` nor `is_cms_operator()` yet.

   </details>
2. **Create the second Vercel project** from this repo (same branch).
3. **Add its environment variables** (Production + Preview) — the same
   Supabase values as `kickr-web` in §2 above:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   Skipping this step is the most common way this launch goes wrong: without
   it, the project builds fine and then fails at runtime on every request —
   there's no Supabase URL or key to create a client with.
4. **Attach `cms.getkickr.com`** as its domain under **Settings → Domains**,
   add the CNAME at SiteGround (§6), and wait for Vercel to issue the
   certificate.
5. **Layer 1 — the edge gate.** Vercel's **Password Protection** is a Pro
   feature and this account is on **Hobby**, so it is not available. Appendix A
   of `docs/superpowers/specs/2026-07-26-cms-operator-isolation-design.md` —
   a proxy-enforced edge gate — **is built** (`src/lib/auth/cmsGate.ts`, wired
   into the `cms` branch of `src/proxy.ts`). It needs two more environment
   variables on the **CMS project only**, alongside the Supabase pair in step 3:

   - `CMS_GATE_PASSPHRASE` — what you type to get in
   - `CMS_GATE_SECRET` — signs the session cookie; never typed by anyone

   Generate the secret rather than inventing it, and don't reuse the
   passphrase anywhere else:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   **The gate fails closed.** If either variable is missing or blank, every
   request to the CMS host answers `503 CMS gate is not configured.` — it will
   not serve the CMS with Layer 1 absent. If the CMS host returns 503 after a
   deploy, this is why; check the variables before looking anywhere else.

   To rotate, change either variable. Changing `CMS_GATE_SECRET` invalidates
   every live gate cookie immediately, which is the revocation lever: pair it
   with deleting the `cms_operators` row (spec §7).

   Do **not** add these two variables to the `kickr-web` project. It never
   serves the CMS host, and the CMS zone is already 404'd there.
6. **Add the redirect URL** from §6 to Supabase Auth before testing sign-in
   on the new project.
7. **Confirm the CMS project actually works** — sign in at
   `cms.getkickr.com/cms/login` as the CMS operator and publish something —
   before moving on to step 8. This is the "replacement front door" the
   ordering above depends on; don't cut over to it sight unseen.
8. **Only now, merge and deploy `kickr-web`** from this branch. This is the
   step that removes `/admin/cms` and `/admin/seo` from the portal and makes
   `/cms` / `/seo` 404 on the portal and apex hosts — safe to do now because
   the migrations are already live and `cms.getkickr.com` is already the
   working replacement.

> **Do not "simplify" `config.matcher` in `src/proxy.ts`.** It has two kinds
> of entries: the original single clause (which skips any path containing a
> dot — that's what lets static assets, `/sitemap.xml`, `/robots.txt`, and
> `/.well-known/apple-app-site-association` bypass the proxy and serve
> directly) and four CMS-specific entries (`/cms`, `/cms/:path*`, `/seo`,
> `/seo/:path*`) added alongside it. Collapsing the CMS entries back into the
> single clause would let a dotted path like `/cms/foo.bar` skip the proxy
> entirely — no 404 guard, no session gate, served straight through. And
> touching the original clause to "fix" that breaks universal links, because
> it's the same clause that lets the AASA file bypass the proxy.

---

## 7a. CMS code-pages migrations (pending, not yet applied)

Two more migrations sit in `supabase/pending/`, layered on top of the CMS
isolation work in §7: `20260726140000_cms_code_pages.sql` (phase 1 —
operator-authored HTML/CSS/JS/JSON-LD per page) and
`20260726160000_cms_page_category.sql` (phase 2 — optional
`/{category}/{slug}` URLs). Neither is applied to production yet — prod's
`cms_pages` has none of `headline`, `page_css`, `page_js`, `json_ld`,
`category` — and the table currently has zero rows, so no published page is
at risk during this window either way. The same "migration before app"
ordering argument from §7 applies again here, with a wrinkle specific to
these two files: **the migrations also have an order between themselves.**

**Apply in this exact order, then deploy the app last:**

1. `20260726140000_cms_code_pages.sql` first, always. It widens
   `upsert_cms_page` from 13 to 17 arguments and adds the four new columns.
2. `20260726160000_cms_page_category.sql` second — it depends on phase 1
   having already run. Its own `drop function if exists
   public.upsert_cms_page(...)` names the 17-argument signature phase 1
   creates. Applied before phase 1, that DROP matches nothing — no
   17-argument overload exists yet — and is a silent no-op (`if exists`
   swallows it without warning). The `create or replace` right after does
   NOT then replace the still-live 13-argument function; Postgres treats the
   differing argument list as a new function and adds an 18-argument
   overload beside the surviving 13-argument one — the exact stale-overload
   trap this migration's own header comment exists to prevent, self-inflicted
   by skipping phase 1. Every 13-argument caller (the currently deployed app)
   keeps resolving to the untouched old function; every call shaped for the
   new one inserts into `headline`, `page_css`, `page_js`, `json_ld` and
   `category` — columns that don't exist on production without phase 1 — and
   fails at runtime on the first save. plpgsql bodies aren't name-resolved at
   `CREATE`, so none of this is caught at apply time; it only surfaces when
   someone tries to save.
3. Only then deploy the app. Deploying it before both migrations breaks
   every page save immediately, categorised or not: `upsertPage` in
   `src/lib/db/cms.ts` sends `p_category` to a function that has no such
   parameter yet, PostgREST returns `PGRST202`, and `savePageAction` errors
   out. The reverse order (both migrations first, app second) degrades
   gracefully — `r.category` reads as `undefined`, which is falsy, so
   phase-1 behavior continues serving until the app ships.

---

## 8. CMS operator provisioning (owner-only, out-of-band)

There is deliberately **no signup route and no password-recovery route** in
the CMS zone — account recovery goes through the Supabase dashboard, not
through CMS-facing UI, because the operator population is exactly one person
(§4.4 of the isolation spec).

**Granting access:**

1. Set the Vercel Password Protection password (or, if Appendix A is in play,
   the `CMS_GATE_*` env vars) in the Vercel dashboard.
2. Create the operator's Supabase Auth account, if it doesn't already exist.
3. Insert its `user_id` into `cms_operators` — **not** `portal_operators`.
   Inserting into the latter grants claims/verify access instead of CMS
   access; the two roles are no longer interchangeable.

**Revoking access** is the reverse, in this order: delete the `cms_operators`
row, then rotate the Vercel password.

---

## 9. CMS acceptance checks

Run these against production after §7 is complete:

- [ ] `cms.getkickr.com/cms` redirects to `/cms/login` when signed out
- [ ] `gabriel688466@gmail.com` signs in at `cms.getkickr.com` and can publish
- [ ] `gabe.ramos097@gmail.com` is REFUSED at `cms.getkickr.com/cms/login`
- [ ] `portal.getkickr.com/cms` returns 404, not a redirect
- [ ] `getkickr.com/seo` returns 404, not a redirect
- [ ] `getkickr.com/%63ms/pages` returns 404 (percent-encoded bypass check)
- [ ] `getkickr.com/cms/foo.bar` returns 404 (dotted-path matcher check)
- [ ] A portal session does not grant CMS access
- [ ] `gabe.ramos097@gmail.com` can still use `/admin/claims` and
      `/admin/facilities/verify`
- [ ] `getkickr.com`, `www`, `/robots.txt`, `/sitemap.xml`, and
      `/.well-known/apple-app-site-association` all still load unprotected

---

**Division of labor:** the codebase is production-ready (build passes, SEO +
AASA + legal routes in place, CMS isolation code merged). The remaining
launch steps — Vercel import for both projects, env vars, DNS at SiteGround,
the CMS migrations and operator seed, filling the `[placeholders]`, and legal
review — are yours.
