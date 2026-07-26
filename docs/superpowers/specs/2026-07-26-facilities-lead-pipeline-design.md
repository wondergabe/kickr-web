# Facilities partner-lead pipeline — design

**Date:** 2026-07-26
**Status:** Design approved, not yet implemented
**Scope:** Wire the `/facilities` "Bring kickr to your facility" form to a real
intake process — operator notification, an operator queue, and a status tracker
for the facility contact.

## The problem

A facility owner filled in the form on `/facilities` and reported that "nothing
happened." The submission actually succeeded: `submit_venue_lead` inserted a row
into `public.venue_leads` with `status = 'new'`.

Nothing is wired past that insert:

- no trigger on `venue_leads`,
- no Resend send anywhere outside the inbound-forwarding webhook,
- no admin surface reading the table,
- `status` never advances past `'new'`.

So the observable behavior is indistinguishable from a broken form. Both the
operator and the facility are told nothing. This design closes that gap.

A separate, smaller contributor: `WaitlistForm` replaces the whole form with a
much shorter success card, so the page content jumps upward and the button the
user was looking at disappears. There is no scroll-into-view and no `aria-live`.
That is a real defect but it is **out of scope here** — see "Not in scope".

## Current pipeline

```
/facilities (WaitlistForm)
   └─> submitVenueLead  (Server Action, src/app/actions.ts)
         └─> RPC submit_venue_lead(p jsonb)   [SECURITY DEFINER, anon-executable]
               └─> venue_leads row, status = 'new'
                     └─> (nothing)
```

`submit_venue_lead` is deliberately anon-executable — it is the one public write
path, and it validates `facility_name` and the email shape server-side. That
stays as is.

`venue_leads` already carries the RLS policies this design needs:

- `admins read venue leads` — SELECT, `is_admin()`
- `admins update venue leads` — UPDATE TO authenticated, `is_admin()`

**This is the fact that shapes the whole plan:** the queue and the operator
notification need no schema change at all.

## Target architecture

The durable artifact is the `venue_leads` row. **Email is best-effort decoration
on top of it.** A send failure must never fail the submission or suppress the
success state. That inverts today's failure mode: worst case after this change,
the write succeeds and no email arrives — but the lead is visible in
`/admin/leads`, which is the actual system of record.

```
/facilities form
   └─> submitVenueLead (Server Action)
         ├─> RPC submit_venue_lead ──> venue_leads row      [must succeed]
         └─> lead emails                                     [best-effort, logged]
               ├─> operator notification
               └─> auto-reply to the facility  [phase 2, carries tracker link]

/admin/leads  (operator-gated)
   └─> lib/db/leads.ts ──(existing RLS)──> venue_leads
         └─> status change ──> facility email on terminal states only

/facilities/status/<token>  [phase 2]
   └─> RPC venue_lead_status(token) ──> { facility_name, status, created_at }
```

### Where the send happens

Three options were considered.

| | Approach | Trade-off |
|---|---|---|
| **A** (chosen) | Server Action calls Resend directly; composition lives in pure functions in `src/lib/email/leads.ts`, I/O in a thin `src/lib/email/send.ts`. | `RESEND_API_KEY` is already in this app's Vercel env for the inbound webhook, so no new secret plumbing. Needs no migration, so phase 1 ships independently. Cost: a failed send is gone — no automatic retry, only a logged error. |
| B | Postgres trigger → Supabase DB webhook → edge function → Resend. | Decoupled and retried by Supabase. But it needs a trigger (a migration, which breaks the phase split), duplicates `RESEND_API_KEY` into Supabase secrets, and adds a service-role surface for something that is not security-sensitive. |
| C | Server Action writes an outbox row; a cron drains it. | Genuinely reliable, and genuinely overkill at roughly one lead per week. Revisit only if volume justifies it. |

**A is chosen.** Retry only matters if sends actually fail; at this volume a
logged failure visible in Vercel logs is a better trade than three new pieces of
infrastructure. The composition/I-O split keeps the interesting logic testable
without mocks, exactly as `src/lib/email/inbound.ts` already does.

## Decisions

| Decision | Choice |
|---|---|
| Tracker shape | Magic-link status page at `/facilities/status/<token>` — unguessable UUID, no login. Timeline: Received → Reviewing → Approved/Declined. |
| Status model | Map the four existing DB values through a pure function. No change to `venue_leads_status_check`. |
| Operator note | Internal only. Never shown to the facility, never returned by the tracker RPC. |
| Send triggers | Submit, plus terminal states only (`converted`, `declined`). Nothing on `contacted` — an operator marking a lead "contacted" is usually doing so *because* they just emailed the facility themselves. |
| Operator inbox | `gabe.ramos097@gmail.com`, directly. See "The operator inbox" below. |
| Abuse control | DB-side throttle and dedupe inside `submit_venue_lead`. Same email + facility within 24h returns the existing lead rather than inserting a duplicate. |
| Sequencing | Two phases, split on "does this need a migration." |

### Status mapping

| DB value | Public label | Facility sees |
|---|---|---|
| `new` | Received | "We have your request." |
| `contacted` | In conversation | "We're in touch with your team." |
| `converted` | Approved — you're live | "You're set up." |
| `declined` | Not a fit right now | Neutral close, no internal reason. |

One pure function owns this mapping and is shared by the admin queue and the
tracker page, so the two surfaces can never disagree about what a status means.

### The operator inbox

The obvious choice — notify `gabe@getkickr.com` — collides with existing code.
`gabe@getkickr.com` is the only verified sending identity
(`FORWARD_FROM_ADDRESS`, `src/lib/email/inbound.ts`), and it is also the
loop-guard sentinel. A notification sent from that address to that address would
hit the inbound webhook, `isSelfSent()` would return `true`, and the webhook
would ACK and drop it. The operator would see nothing — reproducing the exact
silent-drop failure this design exists to fix.

Setting `Auto-Submitted: auto-generated` (correct RFC 3834 practice for a
transactional message) would independently trip `isAutoSubmitted()` and drop it
too.

The alternative — send from a second verified identity such as
`leads@getkickr.com` so it clears the guard — works, but routes an outbound
application email through an inbound forwarding pipeline to reach the operator:
two sends and a webhook dependency per lead.

**Chosen: send the operator notification straight to
`gabe.ramos097@gmail.com`.** One hop, no dependency on the forwarding pipeline,
and no loop-guard interaction. It still sends *from* the verified
`gabe@getkickr.com` identity, with the facility's address as `Reply-To` so
replying goes to the facility.

## Phase 1 — no migration, ships immediately

| Module | Purpose |
|---|---|
| `src/lib/leads/status.ts` | Pure mapper: internal status → public label and blurb. Zero I/O. Shared by the queue and (later) the tracker. |
| `src/lib/email/leads.ts` | Pure composition — subject, html, text per message type. Mirrors `inbound.ts`. Escapes every lead-supplied value; facility name, city, and message are attacker-controlled. |
| `src/lib/email/send.ts` | Thin Resend wrapper. Returns a result, never throws. A missing `RESEND_API_KEY` (local dev) logs and no-ops so local submissions keep working. |
| `src/app/actions.ts` | After the RPC succeeds, send the operator notification; swallow and log any send error; return `success` regardless. |
| `src/lib/db/leads.ts` | `listLeads` / `updateLeadStatus` against `venue_leads` under the existing RLS. Row→domain mapper, matching the shape of `src/lib/db/claims.ts`. |
| `src/app/admin/leads/` | `page.tsx`, `data.ts` (re-export seam), `actions.ts`, `LeadStatusForm.tsx` — mirroring `src/app/admin/claims/` beat for beat. Operator-gated via `isOperator`; `notFound()` for everyone else. |
| `src/app/admin/layout.tsx` | A "Leads" link inside the existing operator-only block, same conditional and same classes as "Claims". |

Phase 1 is deployable to prod on its own, ahead of the migration backlog that
the facilities directory, `seo_*`, and CMS work are already queued behind.

## Phase 2 — one migration, then the tracker

A single file in `supabase/pending/` carrying both schema changes, so the
throttle ships with the abuse vector it guards:

1. `venue_leads.public_token uuid not null default gen_random_uuid()`, plus a
   unique index.
2. `submit_venue_lead` returns the row's `public_token` (today it returns
   nothing useful). The Server Action needs it to build the tracker link for the
   auto-reply, and this is the only way to get it — the anon caller cannot
   SELECT `venue_leads`.
3. Throttle inside `submit_venue_lead`: reject a repeat from the same email
   inside a short window; the same email + facility within 24h returns the
   **existing** token rather than inserting a duplicate. Returning the existing
   token means a facility that submits twice still lands on the same tracker
   page.
4. A new anon-executable `venue_lead_status(p_token uuid)` returning **only**
   `facility_name`, `status`, `created_at`. Never the email, phone, message, or
   the internal note — the tracker must not become a way to read a lead back.

Then:

- `src/app/facilities/status/[token]/page.tsx` — stage timeline, `noindex`.
- The auto-reply email to the facility on submit, carrying the tracker link.
- Terminal-state emails (`converted`, `declined`) linking to the same page.

Migration ceremony per `CONTRIBUTING.md` §3: author in `supabase/pending/` →
dress-rehearse on kickr-test → run the DB-integration suite → founder approval →
apply to prod and record it in the iOS repo's migration home. Then regenerate
`src/lib/supabase/database.types.ts` and check Supabase advisors.

## Error handling

| Failure | Behavior |
|---|---|
| Resend send fails | The lead is already durable. Log with context; return `success` to the user. |
| `RESEND_API_KEY` absent (local dev) | No-op, never a 500. Local development must not require the key. |
| Unknown or malformed tracker token | Plain 404, with no distinction between "never existed" and "removed", so the page leaks no enumeration signal. UUIDv4 tokens are unguessable. |
| Two operators change status concurrently | Last write wins. Acceptable for a single-operator queue. |
| Throttle rejects a submission | The form shows a neutral "we already have your request" message, not an error. A duplicate submission is not a failure from the facility's point of view. |

## Testing

Per `CONTRIBUTING.md` §1–2. Red first, in every case.

**unit** (jsdom, colocated):

- the status mapper across all four DB values, including an unrecognized value;
- email composition, including HTML-escaping of a hostile facility name;
- `LeadStatusForm` rendering and its pending/error/success states.

**server** (node):

- `src/app/actions.server.test.ts` — a send failure still returns `success`, and
  the RPC is still called exactly once;
- an `/admin/leads` guard test proving the unauthenticated and non-operator
  paths are rejected. This is the "fail closed" bar in `CONTRIBUTING.md` §3 that
  every new portal surface must clear.

**db integration** (phase 2, kickr-test only — never prod):

- the throttle rejects a rapid repeat;
- dedupe returns the existing token rather than a new row;
- `venue_lead_status` exposes no PII for a valid token, and returns nothing for
  an unknown one.

## Security notes

- No new RLS policies and no new grants in phase 1 — the queue rides on the two
  `is_admin()` policies already in prod.
- Phase 2's `venue_lead_status` is the only new anon-executable function. It is
  narrow by construction: one argument, three returned columns, no PII.
- `RESEND_API_KEY` stays server-only and unprefixed. Nothing here adds a
  `NEXT_PUBLIC_*` secret or a service-role surface.
- Lead-supplied strings reach both an HTML email and an admin page. Escaping in
  `src/lib/email/leads.ts` is a tested requirement, not an implementation
  detail.

## Not in scope

Both are real and adjacent; neither belongs in this spec.

1. **`/facilities` form feedback** — scroll-into-view and `aria-live` on the
   success card, so a successful submission is visibly acknowledged. This is the
   UI half of the original complaint and should be its own small change.
2. **The missing claims-approval email** — `/admin` promises claimants "You'll
   get an email once it's approved," and that email does not exist. Once
   `src/lib/email/send.ts` exists, it is the natural second consumer.
