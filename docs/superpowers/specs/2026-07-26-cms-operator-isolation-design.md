# kickr — CMS operator isolation

**Date:** 2026-07-26 (revised same day — see §4.4 and §6)
**Status:** design pending approval, not yet implemented. The account
consolidation in §4.4 **has** been applied to prod; nothing else has.
**Builds on:** the two-host split shipped in `src/proxy.ts` + `src/lib/routing/hosts.ts`,
and the CMS shipped per `docs/superpowers/specs/2026-07-25-cms-visual-builder-design.md`.

---

## 1. Purpose

The CMS that authors and publishes pages for the public website currently lives
in the same route tree, on the same host, behind the same login as the facility
manager portal. It is gated — every CMS route calls `isOperator()` and every
write RPC re-checks `is_portal_operator()` in the database — but gating is not
separation. A facility manager signs in at the same door.

This spec separates them so that:

1. The CMS lives on **its own host**, served by **its own Vercel project**.
2. Reaching it at all requires a credential held **outside Supabase**.
3. There is **no signup** for the CMS. The single operator account is
   provisioned by the owner.
4. The manager portal keeps working exactly as it does today.

The operator population is **one person, permanently**. No editorial team is
planned. Every decision below is sized to that fact; a multi-editor CMS would
justify a different architecture (see §11).

---

## 2. Verified current state

Established by inspection and by probing production on 2026-07-26 — not assumed:

| Fact | Evidence |
|---|---|
| Host split is live | `portal.getkickr.com/` → 307 → `/login?returnTo=/admin`; `www.getkickr.com/admin` → 307 → `portal.getkickr.com/admin`; `portal.getkickr.com/facilities` → 307 → apex |
| Routing is Host-header driven, no env var | `resolveHostRouting` in `src/lib/routing/hosts.ts` |
| Auth cookies are host-scoped | No `domain` option set in `src/lib/supabase/proxy.ts` or `src/lib/supabase/server.ts` |
| App, portal and CMS share one auth pool | `hasPortalAccess` rejection path, `src/app/login/actions.ts:52` |
| Operator gate is enforced in the database | `is_portal_operator()`, `supabase/pending/20260724075959_is_portal_operator_prereq.sql` |
| `portal_operators.user_id` is `uuid references auth.users(id)` | `supabase/pending/20260719000000_portal_operators_and_role_gate.sql:11` |
| One Vercel project serves all hosts | Vercel project `kickr-web` (`prj_Q29bwsvYFpba4aBM4sCIREu6kFr0`) |
| DNS is on SiteGround nameservers | `ns1/ns2.siteground.net`; `portal` is a CNAME to `cname.vercel-dns.com` |

Two consequences follow from the last two rows, and they set the shape of this
design:

- **Vercel Deployment Protection is project-scoped.** Enabling it on `kickr-web`
  would password-protect the public marketing site. The CMS must therefore be a
  **separate Vercel project** for an edge gate to be targetable at it alone.
- **Cloudflare Access is not viable without a DNS migration.** It requires the
  domain's nameservers to be on Cloudflare (path-scoped Access on a partial CNAME
  setup is a Business-plan feature). Moving nameservers would mean re-porting MX
  for a domain where Resend receives *all* mail, plus `analytics.getkickr.com`.
  That is an email-delivery risk taken for no gain over the Vercel route.

---

## 3. Requirements

**Must:**

- CMS credentials are stored in a system separate from the facility portal's.
- No signup path exists in the CMS zone.
- CMS accounts are created only by the owner, out of band.
- CMS routes are not served on the portal host at all — not gated, not served.
- The manager portal, the claims queue, the verify queue, and the iOS app are
  unaffected.
- Authorization stays enforced in the database. No change that replaces an RLS
  or `SECURITY DEFINER` check with an application-level `if`.

**Must not:**

- Introduce a new third-party identity vendor.
- Require a DNS nameserver migration.
- Grant the CMS service-role database access.

---

## 4. Architecture

Three independent layers. Each must be defeated separately, and each stores its
credential in a different system.

| Layer | Mechanism | Credential store |
|---|---|---|
| 1 — Edge | Vercel Password Protection, scoped to the CMS project | Vercel |
| 2 — App | Supabase login gated on `is_cms_operator()` | Supabase `auth.users` |
| 3 — Data | RLS + `is_cms_operator()` re-checked inside every CMS write RPC | Postgres |

Layer 3's *mechanism* is unchanged — the CMS still reaches the database as an
authenticated user under RLS, never with a service-role key. What changes is the
predicate it checks: see §6.

### 4.1 Layer 1 — which implementation

Layer 1 has two fully specified implementations. The choice is resolved by one
observation before implementation begins, not left open:

> **Step 0.** Open Vercel → CMS project → Settings → Deployment Protection.
> If **Password Protection** is offered, implement §4.2. If the plan does not
> offer it, implement Appendix A instead. Nothing else in this spec changes
> either way.

§4.2 is preferred wherever available: it is a maintained product rather than
hand-written authentication code.

### 4.2 Layer 1 — Vercel Password Protection (preferred)

Password Protection enabled on the CMS Vercel project only. The password is set
in the Vercel dashboard and is never stored in the repo, in Supabase, or in any
environment variable consumed by application code.

Because the marketing site and manager portal remain on the separate `kickr-web`
project, they are untouched.

### 4.3 Layer 2 — operator-only Supabase login

The CMS zone gets its own `/login`, distinct from the portal's. Its server
action follows the existing idiom in `src/app/login/actions.ts:52` — sign in,
check the role, and on failure `signOut()` and return a generic error — but gates
on `is_cms_operator()` rather than `hasPortalAccess`.

The generic-error property is load-bearing and must be preserved: a wrong
password, an unknown email, and a valid-but-non-operator credential all produce
the identical message, so the CMS login never reveals which accounts exist.

Because auth cookies are host-scoped (§2), a session established on
`portal.getkickr.com` is not transmitted to the CMS host. The two sessions cannot
be interchanged.

### 4.4 The operator identity

The CMS operator is **`gabriel688466@gmail.com`** (`0e003e0f-017d-43d9-acaa-fc88f6259bb1`).

It must not be a player, host, or facility-manager credential, because all those
surfaces share one Supabase auth pool (§2) — reusing one account would defeat the
separation this spec exists to create.

That was not true when this spec was first written, and was fixed before
implementation. A prod audit on 2026-07-26 found that account managing **eight
facilities** with `profiles.is_host = true`, while `gabe.ramos097@gmail.com`
carried the sole `portal_operators` row *and* 12 hosted matches, 10 reservations
and a facility. Capabilities were consolidated onto `gabe.ramos097@gmail.com`:

```sql
update public.facility_managers set user_id = 'b69163f3-…'
 where user_id = '0e003e0f-…';                              -- 8 rows
update public.profiles set is_host = false where id = '0e003e0f-…';
```

Verified after: `gabe.ramos097@gmail.com` holds 9 facilities, `is_host`,
`is_admin`, and the `portal_operators` row; `gabriel688466@gmail.com` holds zero
facilities, `is_host = false`, `is_admin = false`, and no operator row.

**The CMS account is capability-free, not history-free.** It retains 1
reservation, 2 payments, and one approved `host_applications` row. Those are
records of things that account did, not permissions — reassigning a payment would
misattribute a financial record and risk desyncing from Stripe, and reassigning
the host application would make `gabe.ramos097@gmail.com` both applicant and
reviewer of its own application. They are deliberately left in place.

One residual risk to check during implementation: if the iOS app derives
`profiles.is_host` from an approved `host_applications` row, the `is_host = false`
above could be flipped back by app-side logic. That cannot be determined from
this repository; verify against the Swift app before relying on it.

---

## 5. Routing changes

`HostRouting` gains a fourth mode:

```
type HostRouting =
  | { mode: "single" }
  | { mode: "portal"; apexHost: string }
  | { mode: "apex"; portalHost: string }
  | { mode: "cms"; apexHost: string }
```

`resolveHostRouting` classifies a host beginning `cms.` as `cms`, checked before
the `portal.` prefix. Local dev, `*.vercel.app` previews, and raw IPs continue to
resolve to `single` — unchanged behavior, so previews and `localhost` keep
working with the CMS at its existing paths.

### 5.1 What moves

| Today | After |
|---|---|
| `portal.getkickr.com/admin/cms/*` | `cms.getkickr.com/cms/*` |
| `portal.getkickr.com/admin/seo` | `cms.getkickr.com/seo` |

This is a physical relocation of route directories — `src/app/admin/cms/` →
`src/app/cms/`, `src/app/admin/seo/` → `src/app/seo/` — together with every
internal link and redirect that targets them, including the nav links in
`src/app/admin/layout.tsx:67,75`. The CMS zone gets its own layout; it no longer
inherits the portal's header, which advertises portal navigation the operator
zone should not show.

Keeping the paths at `/admin/cms/*` and merely gating them by host was
considered and rejected: it would leave the same path prefix meaning two
different things on two different hosts, with `isProtectedAdminPath` shared
between them. The rename is mechanical and removes that ambiguity permanently.

A new pure predicate `isCmsPath(pathname)` — sibling to the existing
`isPortalPath` in `src/lib/routing/hosts.ts` — is the single source of truth for
which paths belong to the CMS zone.

### 5.2 What stays on the portal

`/admin`, `/admin/claim`, `/admin/facilities/[facilityId]`, `/admin/claims`, and
`/admin/facilities/verify`.

Claims and verify are operator-only surfaces, but they exist to vet facility
managers rather than to produce website pages. They stay adjacent to the portal
they administer. This was an explicit decision, not an oversight.

### 5.3 Cross-host behavior

- CMS paths requested on the **portal** or **apex** host return **404**, not a
  redirect. A redirect would advertise the CMS host's existence; a 404 does not.
  This differs deliberately from the existing portal/apex redirect behavior,
  which is a convenience for legitimately-shared URLs.
- Non-CMS paths requested on the **CMS** host redirect to the apex, matching how
  the portal host already handles marketing paths.
- The CMS host serves **no** `/signup`, `/forgot-password`, or `/reset-password`
  route. Password recovery for the single operator account is performed by the
  owner through the Supabase dashboard.

### 5.4 Vercel project topology

A second Vercel project deployed from the same repository and the same branch.
The two projects are distinguished only by the domains attached to them; the
proxy's Host-header dispatch does the rest, so there is no build-time flag and no
divergent bundle to keep in sync.

`cms.getkickr.com` is added as a CNAME to `cname.vercel-dns.com` at SiteGround —
the same record type `portal` already uses. No nameserver change.

---

## 6. Data layer — splitting the operator role

`is_portal_operator()` currently gates **two** zones that this spec separates:
the CMS and SEO surfaces (moving to the new host) and the claims and verify
queues (staying on the portal, §5.2). One predicate cannot serve both once they
are meant to be independent — neither available option works:

- Move the dedicated identity into `portal_operators` and remove the personal
  account → the owner loses claims and verify, and the CMS identity gains the
  ability to sign into the manager portal.
- Keep both rows → the owner's player/host/manager account retains full CMS
  rights, which is exactly what this spec exists to remove.

The role is therefore split in two:

| Predicate | Table | Gates | Holder |
|---|---|---|---|
| `is_portal_operator()` | `portal_operators` | claims, verify | `gabe.ramos097@gmail.com` |
| `is_cms_operator()` | `cms_operators` | CMS, SEO | `gabriel688466@gmail.com` |

### 6.1 Migration

One migration, mirroring `supabase/pending/20260719000000_portal_operators_and_role_gate.sql`
exactly — same shape, same grants, same RLS posture:

- `public.cms_operators (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now())`
- RLS enabled; a single "operators read own row" select policy for `authenticated`.
- `public.is_cms_operator()` — `language sql`, `stable`, `security definer`,
  `set search_path to ''`, returning `exists (select 1 from public.cms_operators where user_id = auth.uid())`.
- `revoke execute … from public; grant execute … to anon, authenticated, service_role.`
- `grant select on public.cms_operators to authenticated; grant all to service_role.`

### 6.2 Repointing the CMS write RPCs

Every RPC in `supabase/pending/20260724080000_seo_content.sql` (and the CMS pages
migrations) that currently raises on `if not public.is_portal_operator()` is
repointed to `is_cms_operator()`. The claims and facility-verification RPCs in
`20260720154500_facility_claims.sql` and `20260721140000_facility_verification.sql`
are **not** touched.

This must be applied atomically with the `cms_operators` row insert. An interval
where the RPCs check a table with no rows in it locks the owner out of publishing.

The CMS continues to reach the database as an authenticated user under RLS, never
with a service-role key. That is why the separate-Supabase-project approach was
rejected: it would have forced service-role access and demoted this
database-level gate to an application-level check.

The upshot is that the separation is real at the data layer, not only at the host
and edge: the owner's player account has no database-level path to publishing,
regardless of what happens at Layers 1 and 2.

---

## 7. Provisioning runbook

Creating CMS access is an owner-only, out-of-band procedure with no UI:

1. Set the Password Protection password in the Vercel dashboard (or the
   `CMS_GATE_*` env vars, per Appendix A).
2. Create the operator account in the Supabase dashboard, if it does not already
   exist. For this deployment it does — see §4.4.
3. Insert its `user_id` into `cms_operators`.

Revoking access is the reverse: delete the `cms_operators` row, then rotate the
edge password.

Note that step 3 targets `cms_operators`, not `portal_operators`. Inserting into
the latter would grant claims and verify access instead of CMS access — the two
are no longer the same permission (§6).

---

## 8. Testing

Following `CONTRIBUTING.md` (TDD — tests first).

**Pure unit tests**, extending the existing `hosts.ts` test patterns:

- `resolveHostRouting` returns `cms` for `cms.getkickr.com`, with and without a
  port, and case-insensitively.
- `cms.` is matched before `portal.`, and neither prefix is matched inside a
  longer label (e.g. `notcms.getkickr.com` is apex).
- `*.vercel.app`, `localhost`, and raw IPs still resolve to `single`.
- `isCmsPath` returns true for `/cms`, `/cms/...`, `/seo`, and the CMS login,
  and false for every portal and marketing path — in particular false for
  `/admin/cms`, which must no longer exist.

**Proxy tests:**

- CMS paths on the portal and apex hosts return 404.
- Non-CMS paths on the CMS host redirect to the apex.
- An unauthenticated request to a CMS path on the CMS host redirects to the CMS
  login with `returnTo` preserved.

**CMS login server-action tests**, mirroring `src/app/login/actions.server.test.ts`:

- A valid operator credential succeeds and redirects to the sanitized `returnTo`.
- A valid **non-operator** credential is rejected, and `signOut()` is called — the
  session must not survive the rejection.
- A wrong password, an unknown email, and a rejected non-operator credential all
  return byte-identical error messages.

**Database tests** (the `kickr-test` project, per `CONTRIBUTING.md`):

- `is_cms_operator()` returns true for a user with a `cms_operators` row, false
  for a user without one, and false for an anonymous caller.
- A user in `portal_operators` but **not** in `cms_operators` is refused by every
  repointed CMS/SEO write RPC. This is the regression that would silently
  reunify the two roles, so it is the most important assertion in the suite.
- A user in `cms_operators` but **not** in `portal_operators` is refused by the
  claims and verify RPCs — the split holds in both directions.

**Regression:** the existing portal and apex host-routing tests must remain green
unmodified, and the existing claims and facility-verification DB tests must pass
untouched. If any needs changing, the change is a behavior change to the manager
portal and is out of scope for this spec.

---

## 9. Deployment sequence

Ordering matters — the CMS must be reachable on its new host before it is removed
from the old one, or there is a window with no CMS at all.

0. **Already done (2026-07-26):** capabilities consolidated onto
   `gabe.ramos097@gmail.com`, leaving `gabriel688466@gmail.com` capability-free
   (§4.4).
1. Apply the §6.1 migration to `kickr-test`, run the DB suite, then apply to prod
   — with the `cms_operators` insert for `gabriel688466@gmail.com` and the §6.2
   RPC repointing **in the same transaction** (§6.2).
2. Merge the routing and login changes. `cms.` traffic is served; nothing is
   removed from the portal yet.
3. Create the second Vercel project, attach `cms.getkickr.com`, add the CNAME at
   SiteGround, wait for the certificate.
4. Enable Layer 1 on the new project (Step 0 decides which implementation).
5. Verify: sign in end-to-end on `cms.getkickr.com` as the CMS operator; confirm
   `gabe.ramos097@gmail.com` is **refused** there; confirm a portal session does
   not grant CMS access; confirm claims and verify still work on the portal for
   `gabe.ramos097@gmail.com`.
6. Only then land the change that 404s CMS paths on the portal host.
7. Update `docs/DEPLOY.md`, which currently documents neither `portal` nor `cms`.

Step 1 precedes step 2 deliberately: the migration is backward-compatible with
the current single-host CMS, so it can land and be verified before any routing
changes are in play.

---

## 10. Error handling

- **Layer 1 rejection:** handled by Vercel (or Appendix A) before application
  code runs. No application state is touched.
- **Layer 2 rejection:** generic message, session destroyed, no enumeration
  signal (§4.3).
- **Operator row missing or `is_cms_operator()` erroring:** `isOperator()`
  already returns `false` on RPC error (`src/lib/db/claims.ts:147`). The
  fail-closed default is correct and must be preserved by its `is_cms_operator()`
  counterpart.
- **CMS path on the wrong host:** 404, with no hint that the resource exists
  elsewhere.

---

## 11. Non-goals

- **Multi-editor support.** The operator population is one person. No invite
  flow, no role hierarchy, no per-page permissions. If this ever changes, the
  right answer is a dedicated identity provider (Clerk/Auth0/WorkOS) wired to
  Supabase Third-Party Auth, which keeps RLS intact by re-keying
  `cms_operators.user_id` from an `auth.users` UUID to the external issuer's
  subject. The role split in §6 is what makes that a contained change rather
  than a rewrite. Explicitly deferred, not designed here.
- **Moving claims or verify off the portal** (§5.2).
- **Changing the iOS app's or the manager portal's authentication** in any way.
- **MFA on the operator account.** Worth doing, independent of this spec, and
  configured in Supabase rather than in code.

---

## Appendix A — Layer 1 fallback: proxy gate

**BUILT 2026-07-26.** Step 0 found Password Protection unavailable — it is a Pro
feature and the Vercel team is on Hobby. Implementation: `src/lib/auth/cmsGate.ts`
(primitives) and the `cms` branch of `src/proxy.ts` (`cmsEdgeGate`), tested in
`src/lib/auth/cmsGate.server.test.ts` and `src/proxy.server.test.ts`.

Two deviations from the text below, both deliberate:

- **Constant-time comparison is done on HMACs of the two passphrases**, not on
  the raw strings. Comparing raw values leaks length through the loop bound even
  when the loop itself doesn't short-circuit; digests are always 64 hex chars.
- **The gate fails closed when unconfigured** (503). The spec didn't say what to
  do with missing env vars, and the alternative — serving the CMS anyway — would
  silently ship one layer short.

Implement **only** if Step 0 finds Password Protection unavailable.

A gate in `src/proxy.ts`, running on the CMS host before any other logic:

- A passphrase held in `CMS_GATE_PASSPHRASE` (Vercel env var, CMS project only),
  compared in **constant time** against the submitted value.
- On success, set an HttpOnly, Secure, `SameSite=Lax` cookie containing an
  HMAC-SHA256 signature over an expiry timestamp, keyed by `CMS_GATE_SECRET`.
  Verify signature and expiry on every subsequent request.
- Expiry of 7 days, sliding.
- On failure, a fixed-delay generic response. No logging of the submitted value.
- Rotation is done by changing the env vars, which invalidates all cookies.

This is a single shared secret plus a signed cookie — a well-understood primitive,
not a general authentication system — and it is adequate precisely because there
is exactly one user. It stores its credential in Vercel's environment, satisfying
the separation requirement in §3.

Its tests: constant-time comparison is used; a tampered or expired cookie is
rejected; a valid cookie passes; the gate runs before Supabase is consulted.
