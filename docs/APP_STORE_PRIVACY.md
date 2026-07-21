# App Store Privacy — data collection guide + policy draft

**Status:** Draft for counsel review. Grounded in the actual Supabase schema and app
code as of 2026-07-20. **This is not legal advice.** Fill every `[bracketed]` value
and confirm the five iOS-only items (below) against the "Game Finded" Xcode project
before submitting.

Two different scopes live in this doc — don't conflate them:

- **Apple App Privacy label** = the "select all data types you collect" questionnaire.
  It is **per-app-version for the iOS player app** ("Game Finded"). Facility-side data
  (venue addresses, claim forms, "list your facility" leads) is collected through the
  **website**, not the iOS app, so it does **not** go on the iOS label.
- **Privacy Policy** = the public document at getkickr.com/privacy. It covers the
  **whole service** (app + website) and is the URL you give Apple.

---

## Part 1 — Apple App Privacy: data-type selections (iOS app)

For every type below: **Linked to the user? Yes** (tied to the account) unless noted,
and **Used for tracking? No** (no ad SDK, no third-party data linking, no data broker).

### Select these

| Apple data type | Collected because | Code evidence |
|---|---|---|
| Contact Info → **Name** | `profiles.display_name`, shown on game rosters | `src/lib/supabase/database.types.ts:525` |
| Contact Info → **Email Address** | Supabase Auth account email | Supabase `auth.users` |
| Location → **Coarse Location** | App requests approximate location to show nearby games | `src/app/privacy/page.tsx:49-50` — *confirm iOS accuracy level* |
| User Content → **Other User Content** | Free-text: game descriptions, join notes, cancellation reasons | `matches.description`, `reservations.note`, `matches.cancellation_reason` |
| Identifiers → **User ID** | Supabase Auth UUID / account ID referenced across all tables | `profiles`, `reservations`, `matches`, `game_stats`, `host_ratings`, `payments` |
| **Purchases** | Amount, status, and refund history per player | `payments` table — `src/lib/supabase/database.types.ts:448-509` |
| Usage Data → **Product Interaction** | Records of games hosted/joined, RSVPs, in-game stats | `matches`, `reservations`, `game_stats` |

**Purposes** for the above: primarily **App Functionality**. Coarse Location may also be
**Product Personalization** (surfacing nearby games). None are used for Third-Party
Advertising, Developer's Advertising/Marketing, or Analytics.

### Do NOT select (verified absent in code)

- **Financial Info → Payment Info** — card entry happens in Apple Pay / Stripe; you never
  have access to card data (only Stripe IDs + amounts are stored). Apple's own rule
  excludes this. The amounts are disclosed under **Purchases** instead.
  Evidence: `supabase/functions/_shared/supabase.ts:4-9`, `payments` table stores only
  `stripe_payment_intent_id` / `amount_cents` — no PAN.
- **Health & Fitness (Health, Fitness)** — `game_stats` (goals/assists/self-rating) is
  gameplay data, **not** HealthKit or the Motion & Fitness API. Do not select.
- **Diagnostics (Crash Data, Performance Data)** — no Sentry / Crashlytics / analytics SDK
  in the codebase (`docs/BUILDING.md:143`: "No analytics. No error monitoring."). Select
  only if the iOS app itself links a crash/telemetry SDK.
- **Browsing History / Search History** — nothing stored per user (no search-log or
  view-history table).
- **Advertising Data, Contacts, Sensitive Info, Surroundings, Body** — none.
- **Physical Address** — facility/venue addresses are collected via the website portal,
  not the iOS app.

### Confirm against the iOS source before submitting

These cannot be verified from the backend — they depend on the "Game Finded" Xcode
project (`C:\Users\gaber\Documents\GitHub\soccer-pickup-game`, on the Mac):

1. **Coarse vs Precise Location** — does the app request *approximate* (coarse) or *full*
   accuracy? If full, select **Precise Location** instead of Coarse.
2. **Phone Number** — does the player app capture a phone number (e.g. phone-based
   sign-in)? Web auth is email + password only. If yes, add Contact Info → Phone Number.
3. **Apple Sign-In** — if used, it relays Name + Email (already covered); confirm no extra
   identifiers are captured.
4. **Photos or Videos** — is there profile-avatar upload? `profiles.avatar_url` exists; if
   players upload photos in-app, select User Content → Photos or Videos.
5. **Device ID** — select only if the app uses an advertising identifier or other
   device-level ID. Push/APNs tokens generally don't require this.

**Tracking question:** answer **No** for every data type. No advertising SDK, no cross-app
or third-party data linking, and no data-broker sharing exists in the codebase.

---

## Part 2 — Privacy Policy (full service: app + website)

> Draft to replace / fill the placeholders in `src/app/privacy/page.tsx`. Have counsel
> review. Fill `[Legal Entity Name]`, choose `[13/16]` for the children's age, and confirm
> the applicable regimes (`[GDPR / CCPA]`).

**Last updated:** [date]

kickr ("kickr", "we", "us") is operated by **[Legal Entity Name]**. This policy explains
what information we collect, why we collect it, and the choices you have. It covers both
the kickr / "Game Finded" mobile app and this website (getkickr.com). By using kickr you
agree to the practices described here.

### Information we collect

**Account & profile information.** When you create an account we collect your email
address (via our authentication provider, Supabase) and the profile details you provide —
your display name, and optionally a profile photo, preferred position, and skill level.

**Game and booking activity.** The games you host or join, your RSVPs and roster spots,
game notes and descriptions you write, cancellation reasons, and in-game stats you record
(such as goals, assists, and self-ratings). Hosts and other players see the limited
information needed to run a game — typically your display name on a roster.

**Payment information.** Payments in the app are processed by **Apple Pay** and our payment
processor, **Stripe**. We never receive or store your full card number or bank details; we
store only a payment reference (a Stripe payment/refund ID), the amount, and the
payment/refund status, so we can confirm bookings and issue refunds.

**Location.** With your permission, the app uses your approximate (coarse) location to show
games near you. You can decline or revoke this in your device settings; the app still works
without it. We do not store a history of your device location.

**Facility and waitlist information (website).** If you run or represent a facility, or join
a waitlist, we collect what you submit — facility name, contact name, city, email, phone,
and any message. Facility claim requests also include your claimant name and role.

**Device and technical data.** Basic technical information such as device type and app
version, used to operate and troubleshoot the service. We do **not** use third-party
analytics, crash-reporting, or advertising SDKs, and the website uses no advertising or
cross-site tracking cookies.

**Security check at signup.** When you set a password on the website, we check it against a
public breach database using a privacy-preserving method (only the first five characters of
a one-way hash are sent — never your password). This helps prevent the use of known-compromised
passwords.

### How we use your information

- Provide and operate kickr — match discovery, hosting, bookings, rosters, stats, refunds,
  and support.
- Show you nearby games (when you grant location permission).
- Process payments and issue refunds under the applicable cancellation policy.
- Respond to waitlist and facility requests and contact you about access and launch.
- Keep kickr safe, prevent abuse and fraud, and meet legal obligations.

We do **not** use your information for third-party advertising, cross-app tracking, or sale
to data brokers.

### How we share information

We do not sell your personal information. We share it only with service providers who help
us run kickr, and only as needed to provide the service:

- **Supabase** — hosting, database, and authentication.
- **Stripe** and **Apple (Apple Pay)** — payment processing. Limited transaction metadata
  (such as the amount, a match reference, and your account ID) is sent to Stripe to process
  a payment.
- Facilities and hosts see the limited information necessary to run a game (such as your
  display name on a roster).

We may disclose information if required by law.

### Data retention

We keep your information for as long as your account or request is active and as needed for
the purposes above, then delete or de-identify it, unless a longer period is required by law
(for example, transaction records needed for accounting or dispute resolution).

### Security

We use industry-standard measures — including access controls and row-level security (RLS)
on our database, and encrypted transport — to protect your information. No system is
perfectly secure, but we work to keep your data safe.

### Your choices and rights

You can ask us to access, correct, or delete your information, or to remove you from a
waitlist, by emailing **privacy@getkickr.com**. You can control location access in your
device settings. Depending on where you live (for example, under **[GDPR / CCPA]**), you may
have additional rights, which we honor where they apply.

### Children

kickr is not directed to children under **[13/16]**, and we do not knowingly collect their
information.

### Changes

We may update this policy from time to time. We will change the "last updated" date above
and, for material changes, provide a more prominent notice.

### Contact

Questions about privacy? Email **privacy@getkickr.com**.

---

## Cross-check: every personal data element in the schema → where it's disclosed

| Data element | Source | iOS label | Policy section |
|---|---|---|---|
| Display name | `profiles.display_name` | Contact Info → Name | Account & profile |
| Email | Supabase `auth.users` | Contact Info → Email | Account & profile |
| Profile photo | `profiles.avatar_url` | Photos (confirm upload) | Account & profile |
| Position / skill level | `profiles.*` | Product Interaction | Account & profile |
| Games hosted/joined, RSVPs | `matches`, `reservations` | Product Interaction | Game & booking activity |
| Game descriptions / notes / reasons | `matches`, `reservations` | Other User Content | Game & booking activity |
| In-game stats | `game_stats` | Product Interaction (NOT Health/Fitness) | Game & booking activity |
| Payment amount / status / refunds | `payments` | Purchases (NOT Payment Info) | Payment information |
| Coarse location | iOS location permission | Coarse Location | Location |
| User ID (UUID) | Supabase Auth | Identifiers → User ID | (implicit) |
| Facility name/address/phone | `facilities` | — (website only) | Facility & waitlist |
| Claim: name/role/email/phone/message | `facility_claims` | — (website only) | Facility & waitlist |
| Waitlist: name/email/phone/city/message | `venue_leads` | — (website only) | Facility & waitlist |
| Password breach hash-prefix | signup flow | — (not stored) | Security check at signup |
