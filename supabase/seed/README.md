# Facility seed data

## `kickr_co_facilities.json`

Seed dataset of **indoor soccer & indoor multi-sport facilities in Colorado** for the kickr
facilities table, compiled from a region-by-region web crawl (13 geographic clusters covering the
Front Range metros through the rural/mountain/plains regions).

- **77 records**, one object per physical facility, `state` always `"CO"`.
- **Tiers:** `tier: 1` = dedicated indoor soccer / futsal / turf venues (29). `tier: 2` = multi-sport
  complexes, rec centers, and school/community gyms that host or *could* host soccer/futsal (48).
- **Verification:** `verified` 28 · `probable` 44 · `possibly_closed` 2 · `unverified` 3.
  `has_indoor_soccer` is `true` on 34.
- Unknown values are `null` / `[]` — never guessed. `confidence` is 0–1.

### Record shape (KickrFacility)

Required keys on every record: `id`, `name`, `tier`, `facility_type`, `city`, `state`,
`has_indoor_soccer`, `source_urls` (non-empty), `confidence`. See any record for the full field set
(address, geo, contact, `sports_offered`, `surface_types`, `programs`, `verification_status`,
`last_checked`, `notes`, …). `id` is a kebab-case `name-city` slug and is unique across the file.

Last crawl: 2026-07-20.

### Known follow-ups before/after loading

- **Field gaps left as `null`** (not guessed): street addresses for Edwards Field House, Aurora
  Southeast Fieldhouse, Broomfield Community Center, Castle Rock Rec Center; some rec-center phones.
- **Under-covered:** Colorado Springs YMCA branches (Pikes Peak Y: Briargate, Downtown, Garden
  Ranch, Southeast, Tri-Lakes/Monument) + Westside Community Center + Pride Soccer futsal venue.
- **Pending real-world changes:** MRD Field House (Montrose) relocates ~Sept 2027 (address will
  change); a new 145k sq ft Castle Rock sports facility is targeted for 2027.
- ~40 Tier-2 rec centers are `has_indoor_soccer: false` / `probable` (gym *could* host futsal) —
  confirm actual soccer/futsal programming before surfacing them as playable venues.
