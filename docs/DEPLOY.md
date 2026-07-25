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

**Division of labor:** the codebase is production-ready (build passes, SEO +
AASA + legal routes in place). The remaining launch steps — Vercel import, env
vars, DNS, filling the `[placeholders]`, and legal review — are yours.
