# kickr — iOS App Store Optimization (ASO) package

Research date: 2026-07-20. Competitor data pulled live from apps.apple.com listings.
Scope: the App Store listing for the kickr iOS app (repo: `soccer-pickup-game`, product
"Game Finded"). Web SEO is a separate workstream owned by the SEO session — nothing here
touches site routes or metadata.

---

## 1. Executive summary

Founder direction (2026-07-20): kickr is **indoor soccer at local facilities — not
futsal** (don't market the term), Colorado is the **launch market**, and the ambition is
**national**. The metadata below is built to scale with that.

Every competitor's listing says some version of "pickup soccer near you." **Nobody owns
"indoor."** kickr's identity — pickup soccer at local indoor facilities — is exactly the
keyword space the incumbents have left open, and it scales nationally: the name and
subtitle claim "indoor" permanently, while launch-market terms (Denver, Colorado cities)
live in the invisible keyword field and rotate as new markets open. Don't fight
GoodRec's 14K ratings head-on for generic "pickup soccer."

Biggest threat: GoodRec is already in Denver at 5+ facilities (Soccer City, TOCA, The
Eddy, Foothills, Rocky Mountain) with a 4.9★/14K listing. Biggest opportunity: their
listing and Plei's are national-generic; an indoor-specific listing wins the intent
searches in every market kickr enters, and es-MX localization doubles keyword coverage
for free.

⚠ Naming risk: **KICKR is Wahoo Fitness's trademarked smart-trainer brand** (Sports
category). See §7.

---

## 2. Competitive ASO landscape

| App (App Store name) | Subtitle | Ratings | Positioning |
|---|---|---|---|
| **GoodRec** | Play Pickup Sports Near You | 4.9★ / 14K | Multi-sport marketplace, 70+ cities, hosted games, 1M+ players |
| **Plei \| Pick Up Soccer** | Play Fútbol Anytime | 4.8★ / 12K | Soccer-only, 27 cities, "as easy as ordering an Uber", 500K community |
| **Jogo – Pickup Soccer Near You** | Find local soccer games | 4.8★ / 16 | New indie; keyword-stuffed title, "no group chats" angle |
| **Dribble Pickup Soccer** | Pickup Soccer Near You | 4.6★ / 22 | Free-games angle ("breaking pay-to-play barriers") |
| **Pickup: Connect & Play Sports** | Find & Join Local Sports Games | 4.7★ / 12 | Multi-sport, skill-matching, anti-no-show |
| Pickup Sports IM Leagues | (leagues-oriented) | — | Pickup + adult leagues |

**In kickr's home market (Denver metro):** GoodRec runs daily games at Soccer City
(Aurora/Denver), TOCA Denver, The Eddy (Aurora, futsal), Foothills Sports Arena (indoor
turf), Rocky Mountain (Northglenn). Plei entered Denver April 2022 with partner
facilities incl. Boulder Indoor Soccer, Let's Play Soccer Northglenn, and Skyline Indoor
Soccer. Volo Sports also runs Denver leagues/pickup. Both majors already use *indoor*
facilities but neither says "indoor" anywhere in their store metadata.

### Keyword-space read

- "pickup soccer", "pickup games", "near you" — saturated; every title/subtitle above.
- "indoor soccer" — **unclaimed** in metadata despite being how players actually
  search in winter. ("Futsal" is also unclaimed but deliberately off-limits: kickr
  isn't futsal, and mismatched-format installs become 1★ reviews.)
- City terms (denver, colorado, aurora, boulder, colorado springs) — **unclaimed**;
  national apps can't afford metadata space per metro. kickr rotates them through the
  keyword field per launch market.
- Spanish ("fútbol") — only Plei touches it, and only one word deep.

---

## 3. Recommended metadata

Apple indexes, in priority order: **app name (30 chars) > subtitle (30) > keyword field
(100, invisible)**. The description is NOT search-indexed on the App Store — it's for
conversion. Never repeat a word across the three indexed fields; Apple combines words
across fields into phrases (e.g. "colorado" in subtitle + "springs" in keywords matches
"colorado springs").

### App name (30 char limit)

> **`kickr: Indoor Pickup Soccer`** (27 chars)

The name carries the heaviest keyword weight, and "indoor" IS the positioning — claim
it at maximum weight, in every market. Alternative: `kickr: Pickup Soccer Games` (26)
if conversion testing later favors "games". Do NOT ship the bare name "kickr" (Wahoo
collision, §7) and do NOT let "Game Finded" appear anywhere user-visible.

### Subtitle (30 char limit)

> **`Year-round games near you`** (25 chars)

Nationally durable — no rewrite (and no keyword reshuffle) when kickr expands past
Colorado. Adds "games", "year-round" (the reason indoor wins), and "near you" — the
phrase every competitor spends title space on — at subtitle weight. Launch-market
terms belong in the keyword field, not here.

### Keyword field (100 char limit, comma-separated, no spaces, never repeats title/subtitle words)

> **`denver,colorado,aurora,boulder,springs,futbol,football,league,rec,drop,in,5v5,7v7,turf,local,sports`** (99 chars)

Combinations this unlocks with the name/subtitle: "indoor soccer denver", "colorado
springs soccer", "drop in soccer", "pickup sports", "5v5 indoor", "rec league". The
city terms are the rotating slots — when a new market launches, swap them in a version
update (the field is invisible, so there's no brand cost). Deliberately excluded:
**"futsal" (founder direction — kickr isn't futsal; wrong-format installs become 1★
reviews)**, "app", "free", "me", anything already in name/subtitle.

### Promotional text (170 chars, updatable anytime without app review)

> Pickup soccer at your local indoor facilities. See the week's games, grab a spot in
> seconds, and play year-round — rain, snow, or shine. Now live in Colorado. (~158 chars)

Use this slot for seasonal pushes later ("Winter leagues are live", new-city launches).

### Category

Primary: **Sports**. Secondary: Health & Fitness.

### Description (conversion copy, not indexed — first 3 lines show before "more")

```
Pickup soccer at local indoor facilities — year-round.

kickr finds you a game at real indoor soccer facilities near you. See
what's on this week, grab a spot in seconds, and just show up and play.

WHY KICKR
• Real games at real local facilities — we go deep in every city we
  launch, not a thin layer across 70
• Year-round: snow outside, turf inside
• See the game before you join — format, spots left, who's playing
• Book in seconds. No group chats, no spreadsheets, no cash at the door
• All skill levels welcome

HOW IT WORKS
1. Open the app and see this week's games near you
2. Pick your game and grab your spot
3. Show up and play

Now live across Colorado's Front Range — new cities on the way.

RUN AN INDOOR SOCCER FACILITY?
List your games on kickr and fill your open slots — see the kickr
website to get started.
```

(Do not name specific facilities in the description until they're confirmed live
partners — the repo's fixture names are test data, and Skyline Indoor Soccer is
currently a *Plei* partner.)

---

## 4. Screenshots & preview

First 2–3 screenshots decide conversion; they show in search results before anyone taps.
Caption sequence (brand: solid `#1CA861` marks, SF Pro, per Brand Guide v1.0):

1. **"Pickup soccer. Indoors. Year-round."** — hero with game list
2. **"See this week's games at a glance"** — schedule/feed
3. **"Know the format and who's in"** — game detail (5v5/7v7, spots left)
4. **"Grab your spot in seconds"** — booking flow
5. **"Now in Colorado — more cities soon"** — coverage map (update per market launch)

A 15–30s app preview video is worth doing post-launch, not a launch blocker.

---

## 5. Ranking mechanics & ratings plan

Keyword rank ≈ metadata match × download velocity × ratings volume/quality. kickr starts
at 0 ratings against 14K; the compounding lever is the review prompt:

- Trigger `SKStoreReviewController.requestReview` after a player's **second completed
  game** (moment of demonstrated satisfaction), never at first launch.
- Respond to every early review in App Store Connect.
- Post-launch levers: In-App Events (seasonal kickoffs), Custom Product Pages (one per
  metro for ad traffic), Product Page Optimization A/B tests (icon, screenshot order).

---

## 6. Localization: es-MX (high leverage, near-zero cost)

Each localization gets its own 30+30+100 indexed characters, and US search matches both
English and Spanish (Mexico) metadata. Colorado has a large Spanish-speaking soccer
population; Plei's "Fútbol" subtitle is the only competitor gesture at it.

- es-MX name: `kickr: Fútbol Rápido y Retas` — "fútbol rápido" is the Mexican term for
  arena/indoor soccer, a perfect match for the positioning; verify with a native speaker
- es-MX keywords: `cascarita,reta,partido,cancha,futbolito,liga,torneo,jugar,equipo`
- Localize screenshots captions too if budget allows; metadata alone still wins keywords.

---

## 7. Risks & flags

1. **Wahoo KICKR trademark/search collision.** KICKR is Wahoo Fitness's smart-trainer
   brand in the same broad sports/fitness space. Consequences: (a) App Store searches
   for "kickr" surface Wahoo ecosystem apps — the full descriptive name in §3 mitigates
   discoverability; (b) Apple can reject or pull listings on trademark complaint —
   worth a real trademark opinion from a lawyer before launch. Not legal advice.
2. **"Game Finded" must not leak.** App Store name is set in App Store Connect
   (independent of the Xcode product name), but `CFBundleDisplayName` controls the name
   under the icon on the home screen — set it to `kickr` in the iOS repo.
3. **GoodRec's Denver density** means launch-week supply matters: an empty-looking app
   loses the comparison instantly. Listing promises ("see the week's games") must be
   true on day one.
4. **`APP_STORE_URL` placeholder** in `src/lib/appLinks.ts` — once the listing exists,
   grab the real id (Share → Copy Link) and replace it; every web CTA follows. The
   listing URL slug will derive from the app name (`.../kickr-pickup-soccer-games/id…`),
   which also helps Google-side "kickr app" queries.

---

## 8. Launch checklist (ASO items only)

- [ ] Reserve app name `kickr: Indoor Pickup Soccer` in App Store Connect
- [ ] Trademark check on "kickr" vs Wahoo KICKR (counsel)
- [ ] Subtitle, keyword field, promo text, description per §3
- [ ] `CFBundleDisplayName` → `kickr` (iOS repo)
- [ ] 5 screenshots per §4 (6.9" and 6.5" sizes)
- [ ] es-MX localization per §6
- [ ] Review prompt after 2nd completed game (iOS repo)
- [ ] Replace `APP_STORE_URL` placeholder in `src/lib/appLinks.ts`
- [ ] Verify day-one game supply before the listing goes live

### Data caveat

No paid ASO tool (AppTweak/Sensor Tower/Ahrefs) was connected, so keyword choices are
directional — based on competitor metadata and category convention, not measured search
volume. The marketing connectors (ahrefs, similarweb) need auth in claude.ai settings if
measured volumes are wanted later.
