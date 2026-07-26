# CMS code pages — design

**Date:** 2026-07-26
**Status:** approved, not yet implemented
**Supersedes:** the "Stage E templates" idea in
`docs/superpowers/specs/2026-07-25-cms-visual-builder-design.md` §7 — see §11.

---

## 1. Goal

Let the operator author a page as **code plus metadata**: hand-written HTML, CSS
and JavaScript, a JSON-LD block, uploaded images, SEO fields, and a
category-based URL. The operator supplies the design and the content; the CMS
supplies the fields, the storage and the guardrails.

This is a deliberate turn away from assembling a page out of typed blocks. The
block editor is not removed — pages already built with it keep working — but a
code page is the primary way new pages get authored from here.

## 2. Non-goals

- **Not** a replacement for the block editor. No migration of existing pages, no
  removal of `BlockEditor`, no change to how a block page renders.
- **Not** a template gallery. Seeding the eight blog archetypes as clonable
  template pages is a separate, later piece of work (`is_template` stays unused).
- **Not** third-party script embeds. Allowing `<script src="…">` from other
  hosts needs CSP host allowlisting and is out of scope; see §8.
- **Not** a change to the `/seo` admin section. Its boundary is defended in §7,
  not moved.

## 3. The model

A code page reuses what already exists rather than adding a third body mode:

| Part | Where it lives |
|---|---|
| HTML | The existing `customHtml` block, in `body_json` |
| CSS | New page-level column |
| JavaScript | New page-level column |
| JSON-LD | New page-level column |
| SEO + URL fields | Columns on `cms_pages` |

**Why HTML stays a block rather than becoming a column.** `customHtml` already
is a full-page raw-markup field with a sanitiser, a wide allowlist and a
renderer. A parallel `body_code` column would duplicate all of it and give the
renderer a third mode to branch on (`body_html` legacy, `body_json` blocks,
`body_code`). A code page is simply a page whose `body_json` is one
`customHtml` block.

**Why CSS, JS and JSON-LD are page-level rather than blocks.** There is exactly
one of each per page and their position never varies, so making them blocks
would let them be duplicated, deleted or reordered to no purpose. Page-level
columns also escape the block-level CSS cap (§5) and keep JavaScript to a single
auditable door (§8).

## 4. Schema

New columns on `cms_pages`:

| Column | Type | Notes |
|---|---|---|
| `headline` | `text` | The on-page `<h1>`. Falls back to `title` when blank. |
| `category` | `text` | URL segment; null means a top-level page. |
| `page_css` | `text` | Scoped at render. |
| `page_js` | `text` | Emitted after content. |
| `json_ld` | `jsonb` | Validated as JSON on write. |

`upsert_cms_page` gains five parameters **with SQL defaults**, so the currently
deployed caller keeps working during the deploy window — the same technique used
for the six SEO-layer parameters on 2026-07-26. `get_cms_page` and
`list_all_cms_pages` return the new columns.

`title` keeps its current meaning: the `<title>` used for search results. What
changes is that it stops doubling as the `<h1>`.

## 5. Field rules

**`headline`** — renders as the page's single `<h1>`. Blank falls back to
`title`, which is exactly today's behaviour, so no published page changes when
the column is added.

**`page_css`** — scoped at render to the page's wrapper, the same treatment
`customHtml` CSS already gets, so a bare `h2 {}` cannot repaint the site header.
Cap 40,000 characters (the block-level cap is 8,000, which `kickr-blog.css`
already exceeds at 9,939). Scoping happens at **render, not on save** — the
editor preview renders unsaved CSS, and save-time scoping would let a bare
selector repaint the CMS admin itself. This mirrors the existing decision
recorded for `customHtml`.

**`page_js`** — emitted as one `<script>` after the page content. Cap 40,000
characters. Never sanitised, by definition; §8 records why that is acceptable
and what carries the risk instead.

**`json_ld`** — must parse as JSON on write or the save is rejected with the
parse error. Emitted as `<script type="application/ld+json">`. This type is data,
not executable, so it carries none of §8's risk. It is emitted **in addition to**
the JSON-LD the route already generates (§7.3).

**HTML** — unchanged. `<h1>` and `<script>` stay stripped: the page has fields
for both now, so inline versions are always a mistake rather than an intent.

## 6. Routing

Today the public route is a top-level catch-all, `src/app/[slug]/page.tsx`, and
the database slug rule (`^[a-z0-9]+(-[a-z0-9]+)*$`) rejects slashes outright.
Categories require changes in five places:

1. **Route** — `src/app/[slug]/page.tsx` becomes `src/app/[...slug]/page.tsx`,
   matching one or two segments and 404ing on three or more.
2. **Slug rule** — `category` and `slug` are each validated by the existing
   kebab pattern separately. The stored `slug` never contains a slash, so the
   database rule is unchanged; the composite path is assembled at render.
3. **Reserved names** — `RESERVED_SLUGS` currently guards top-level slugs. It
   must now also reject a **category** that collides with a coded route. The
   dangerous case is `resources`, which owns the nested
   `/resources/[pillar]/[spoke]` tree in the SEO section: a CMS page at
   `/resources/anything` would shadow a real spoke. `cms` and `seo` are reserved
   for the same reason even though they 404 on the apex host.
4. **Sitemap** — the root sitemap folds in published CMS pages and must emit the
   composite path. The resources sitemap is separate and untouched.
5. **Breadcrumbs** — the trail becomes Home → Category → Page, and its
   `BreadcrumbList` JSON-LD gains the matching middle entry.

A page with a null `category` keeps its current top-level URL, so nothing
already published moves.

## 7. The `/seo` section boundary

The operator-editable SEO section (`seo_page_meta`, `seo_faqs`,
`seo_resource_pillars`, `seo_resource_spokes`) must keep working untouched. It
overlaps this work in three places, each resolved by keeping the two systems
separate rather than merging them.

### 7.1 `seo_page_meta` covers coded routes only

`fetchPageMetaOverride` is called by `/`, `/facilities`, `/games`, `/venues`,
`/resources`, `/privacy`, `/terms` and `/support` — pages whose title and
description are otherwise hard-coded. CMS pages never call it, because they
carry their own `title` and `meta_description`.

**That stays true.** A CMS page's metadata comes from its own columns, full
stop. Two editable sources for one page's title is a bug waiting to happen —
the operator would change one and see no effect.

**New guard:** the `/seo` page-meta form must refuse a path owned by the CMS.
Without it an operator can create a `seo_page_meta` row for `/blog/foo`, see it
saved, and never understand why the page ignores it. The check rejects any path
matching **any** CMS page's composite path, draft included — matching only
published pages would let the operator create the row first and publish the page
afterwards, arriving at the same dead end by a longer route.

### 7.2 Reserved names protect the resources tree

Covered in §6.3. Called out again here because `resources` is the one collision
that silently breaks an existing SEO surface rather than producing an obvious
404.

### 7.3 JSON-LD is additive, and duplicates are warned about

`src/app/[slug]/page.tsx` already emits `WebPage` and `BreadcrumbList`, plus
`FAQPage` when the page contains `faq` blocks. Operator JSON-LD is emitted
alongside it.

Two graphs of the same `@type` on one page is not an error to a search engine,
but it is almost always a mistake by the author. So: **`runSeoChecks` gains a
warning** — not a blocking error — when `json_ld` contains an `@type` the route
already emits. A warning, because there are legitimate reasons to add a second
`FAQPage`, and because the only blocking check in the system is the single-`h1`
rule and that deliberateness is worth preserving.

## 8. JavaScript: the security position

The operator asked for page JavaScript to build interactive widgets, was shown
the tradeoff, and confirmed. Recording it plainly so nobody has to re-derive it:

**What is given up.** The HTML sanitiser strips `<script>` today as a backstop:
if the CMS credential is compromised, the attacker can publish ugly content but
cannot execute code on getkickr.com. A `page_js` column removes that backstop
for pages that use it.

**What carries the risk instead.** The three-layer CMS gate built on
2026-07-26 — the edge passphrase (`src/lib/auth/cmsGate.ts`), the Supabase
operator session, and `is_cms_operator()` in the database — plus the fact that
`cms_operators` holds exactly one account, disjoint from `portal_operators`.

**What does not change.** The CSP already carries `script-src 'self'
'unsafe-inline'`, so no CSP relaxation is needed and none is made. Third-party
script hosts remain blocked (§2).

**Editor preview.** The preview iframe must execute `page_js`, or a widget
cannot be tested without publishing. The iframe is therefore `sandbox`ed with
`allow-scripts` and nothing else — without it, a `while(true)` in a
half-written widget locks up the CMS tab itself, and the operator loses unsaved
work.

## 9. Media panel

The `cms-media` bucket, its operator-only write policies and an upload helper
returning a public URL all exist. What is missing is a surface for raw-HTML
authoring: a panel listing what is in the bucket, each item with a copy-URL
button, and a drop target to add more.

No schema change. The upload path already used by the block editor is reused.

## 10. Editor

`PageForm` gains a code-page mode: four code panes — HTML, CSS, JavaScript,
JSON-LD — beside the existing SEO fields and the new category/headline fields,
plus the media panel. Plain `<textarea>`s with monospace and tab handling; no
syntax-highlighting dependency, which would be the largest new dependency in the
project for a surface with one user.

The existing block editor stays exactly as it is. An existing page opens in
whichever mode its body implies: a body that is exactly one `customHtml` block
opens as a code page, anything else opens in the block editor. **A new page
opens as a code page** — that is now the primary way pages get authored — with a
one-click switch to the block editor before anything is saved. An empty page
(no blocks at all, which is what "new" means in the database) counts as a code
page, not as "anything else".

## 11. Relationship to the template idea

`docs/superpowers/specs/2026-07-25-cms-visual-builder-design.md` §7 proposed
seeding the eight blog archetypes as clonable template pages, and the
2026-07-26 block-map artifact costed the five new blocks that design needs
(`figure`, `rankedList`, `pullQuote`, `barChart`, `guideCards`).

**Neither is being built.** With hand-written HTML the archetypes are markup the
operator pastes, not block types the codebase has to model. `is_template` and
`template_label` stay in the schema, unused, for a later "new page from
template" feature that clones a code page — which is a much smaller thing than
it was.

`docs/blog-templates/kickr-blog.css` becomes the operator's own starting CSS,
pasted into `page_css`, rather than a stylesheet the app ships. At 9,939
characters it fits the 40,000 cap comfortably.

## 12. Testing

- **Slug/category validation** — kebab rule per segment; reserved category names
  rejected, `resources` explicitly among them.
- **Routing** — one segment and two segments resolve; three 404; a null category
  keeps the old top-level URL.
- **`headline` fallback** — blank `headline` renders `title` as the `<h1>`, so
  existing pages are unchanged.
- **JSON-LD** — invalid JSON rejected on save with the parse error; valid JSON
  emitted as `application/ld+json`; duplicate `@type` produces a warning, not a
  block.
- **CSS scoping** — a bare `h2 {}` in `page_css` does not match outside the page
  wrapper.
- **SEO boundary** — a CMS page ignores any `seo_page_meta` row for its path;
  the `/seo` form refuses to create one.
- **Sanitiser** — `<script>` and `<h1>` still stripped from HTML even with the
  new fields present.
- **Publish gate** — the single-`h1` rule still blocks; the new JSON-LD check
  only warns.

## 13. Phasing

Built as two plans, in this order:

**Phase 1 — code fields and media.** `headline`, `page_css`, `page_js`,
`json_ld`; the code-page editor mode; the media panel; the JSON-LD duplicate
warning. Touches nothing the public site already serves: pages keep their
current top-level URLs, the sitemap is unchanged, and no route moves.

**Phase 2 — category URLs.** `category`, the catch-all route, reserved category
names, the sitemap and breadcrumb changes, and the `/seo` page-meta guard.

The split is by risk, not by size. Phase 2 rewrites a live public route and
edits the sitemap and breadcrumb trail — surfaces that are serving traffic
today. Phase 1 is purely additive. Sequencing this way means that if the
routing change turns up something ugly, code pages already work at top-level
URLs and can be used while it is sorted out.

## 14. Deployment

New columns are additive with defaults, and `upsert_cms_page` gains defaulted
parameters, so the migration is backward-compatible with the currently deployed
code — it can be applied to production before the app that uses it, which is the
ordering `docs/DEPLOY.md` §7 argues for.
