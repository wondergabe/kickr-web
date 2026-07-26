# kickr — CMS content-SEO authoring layer

**Date:** 2026-07-25 (revised same day — see §2)
**Status:** design approved, not yet implemented
**Builds on:** the block page builder shipped in commits `5c2b020`…`de84c8d`
(`docs/CMS_PAGE_BUILDER_SPEC.md`, now executed).

---

## 1. Purpose

The CMS can compose pages from designed blocks. It cannot yet produce pages that
**rank**. This spec adds the content-SEO authoring layer:

1. **Blocks that are extractable by construction** — real `<table>` for data, real
   `<ol>` for steps, a direct-answer paragraph after the `<h1>`. These are
   extraction requirements from [seo-aeo-frontend-guardrails], not styling.
2. **An editor that tells you when a page won't rank** — live checks, enforced
   server-side on publish.
3. **Full HTML/CSS escape hatch** for bespoke sections, scoped so it cannot break
   the rest of the site.
4. **The eight blog archetypes as templates**, closing the gap named in
   `docs/blog-templates/README.md`: those drafts currently need a manual
   conversion into Next.js with `Article` JSON-LD and a sitemap entry before they
   can go live.

---

## 2. Revision note — Puck evaluated and rejected

The first draft of this spec (commit `a049d62`) proposed replacing the editor
with **Puck** (`@puckeditor/core`, MIT, free — verified: paid tiers are Puck
Cloud only, none required to self-host). While it was being written, a parallel
session executed `CMS_PAGE_BUILDER_SPEC.md` and shipped the hand-rolled builder:
commits `5c2b020` (content model) through `de84c8d` (`/{slug}` rendering), with
**396 tests green**.

That inverted the trade-off, and Puck was dropped:

- The spec's biggest risk was whether Puck's `<Render>` works in a server
  component — content SEO depends on copy being in server HTML. The hand-rolled
  renderers **are already server components with passing tests**. The risk
  disappears entirely by keeping them.
- Puck's remaining unique wins narrowed to click-to-edit-in-preview, drag-and-drop
  and undo/redo. Drag-and-drop is cheap to add directly; the other two are
  nice-to-haves, not ranking factors.
- Everything that actually moves SEO — the blocks below, the panel, JSON-LD,
  templates — is identical work under either approach and comes free from
  neither.

**Decisions carried forward from brainstorming:** full HTML/CSS available to the
operator (they are the only operator; `/admin/**` is `isOperator`-gated); blocks
and raw HTML mix freely in one page; all four polish features in scope
(drag-and-drop, autosave + version history, media library, templates).
**Click-to-edit is dropped** — it was Puck's affordance, and retrofitting it is
not worth its cost.

---

## 3. What exists (extend, do not rebuild)

- **Content model** — `src/lib/cms/blocks/types.ts`: `Block` union of `hero`,
  `richText`, `featureGrid`, `imageText`, `ctaBanner`, `faq`; `BLOCK_TYPES`,
  `isBlockType`, `newBlockId()`, `coerceBlocks()`. Pure types, no server imports,
  shared by editor and renderer.
- **Registry** — `src/lib/cms/blocks/registry.ts`: `BLOCK_REGISTRY:
  Record<BlockType, BlockDefinition>` where `BlockDefinition = { label, blurb,
  defaults(), fields, summary() }`, plus `BLOCK_MENU`. `FieldDescriptor` kinds
  today: `text`, `textarea`, `richtext`, `image`, `select`, `list`.
  **Adding a block = a type + a renderer + a registry entry.**
- **Renderers** — `src/components/cms/blocks/*.tsx` (`Hero`, `FeatureGrid`,
  `ImageText`, `RichText`, `CtaBanner`, `FaqBlock`, `CmsImage`) +
  `src/components/cms/BlockRenderer.tsx`. Pure server components.
  `BlockRenderer.test.tsx` already asserts **zero `<h1>`** across the catalogue.
- **Sanitise on save** — `src/lib/cms/blocks/sanitizeBlocks.ts`
  (`parseAndSanitizeBlocks`), called from `src/app/admin/cms/actions.ts`.
- **Editor** — `src/app/admin/cms/BlockEditor.tsx` (add / move up / move down /
  duplicate / delete, collapsible per-block forms), `fields/Fields.tsx`,
  `DevicePreview.tsx`, `Editor.tsx` (TipTap, used for `richtext` fields),
  `upload.ts`.
- **Data layer** — `src/lib/db/cms.ts`: `CmsPage` (with `bodyJson: Block[]`),
  `UpsertPageInput`, `getPage`/`upsertPage`/`listPublishedPages`/`listAllPages`
  + `*Safe` variants that degrade to empty so public builds never crash.
- **Public route** — `src/app/[slug]/page.tsx`: `built = page.bodyJson.length > 0`
  selects `<BlockRenderer>` vs legacy `<CmsProse>`; WebPage + BreadcrumbList
  JSON-LD; FAQPage already emitted when a `faq` block is present.
- **Migrations** — `20260725070000_cms_pages.sql`, `20260725090000_cms_body_json.sql`
  (both kickr-test; **prod promotion pending for both**).
- **Stack** — Next 16.2.10, React 19.2.4, TipTap v3, `sanitize-html`.

---

## 4. New blocks

Each is a type in `types.ts`, a renderer in `src/components/cms/blocks/`, and an
entry in `BLOCK_REGISTRY` — following the existing pattern exactly.

### 4.1 SEO / AEO blocks

| Type | Shape | Renders | Why it exists |
|---|---|---|---|
| `quickAnswer` | `{ text: string }` | one real `<p>` in a bordered callout | The direct answer after the `<h1>` is what search engines and AI answers quote. Prose only — never a tagline split across spans. |
| `dataTable` | `{ caption?, columns: string[], rows: string[][] }` | real `<table>/<caption>/<thead>/<tbody>` inside `overflow-x-auto` | Tabular data must be a real table. **Never** a card grid — that is unextractable. Mobile scrolls horizontally; it does not restack. |
| `steps` | `{ heading?, items: { title, text }[] }` | real `<ol>` of `<li>` | Ordered content must be an `<ol>` for HowTo extraction. |
| `statCallout` | `{ value, label, sourceName?, sourceUrl? }` | `<figure>` + cited `<a>` | Sourced data posts need visible attribution. |
| `relatedLinks` | `{ heading?, links: { label, href }[] }` | `<nav aria-label>` of real `<a href>` | Internal linking with descriptive anchor text; the "More guides" grid every archetype ends with. |
| `prosCons` | `{ prosHeading?, pros: string[], consHeading?, cons: string[] }` | two `<ul>` in a stacking grid | The `comparison.html` archetype. |

`faq` already exists and already feeds FAQPage JSON-LD.

### 4.2 `customHtml` — the escape hatch

`{ id, type: "customHtml", html: string, css: string }`

**Sanitisation.** A dedicated `sanitizeCustomHtml` with a **wide** allowlist —
much wider than `sanitizeCmsHtml`'s prose set: sections, divs, tables, figures,
headings `h2`–`h6`, `class`, and inline `style`. Always stripped regardless of
allowlist: `<script>`, `<iframe>`, `<object>`, `<form>`, every `on*` handler, and
`javascript:` / `data:` URLs in `href` and `src`. This is the compromised-account
backstop; it costs a legitimate author nothing.

**CSS scoping.** The block renders inside `<div data-cms-html="{id}">` and its CSS
is emitted as:

```css
@scope ([data-cms-html="{id}"]) { /* author CSS, verbatim */ }
```

A bare `h2 {}` or `.hero {}` therefore styles only that block and cannot reach the
header, footer, or any other route. CSS is rejected with an editor error if it
contains `@import`, `expression(`, or `url(javascript:`.

> **Verify at implementation:** confirm `@scope` meets this site's browser floor.
> If not, substitute a selector prefixer behind the same function signature — the
> scoping contract is unchanged, only its mechanism.

**Semantics lint.** This is the one block that can violate the heading rules, so
it is linted (§6): no `<h1>` (error), no skipped heading levels, `alt` on every
`<img>`.

### 4.3 Two new field kinds

`FieldDescriptor` gains:

- `{ kind: "table", key, label, columnsKey, rowsKey }` — a grid editor with
  add/remove column and add/remove row, for `dataTable`.
- `textarea` gains an optional `mono?: boolean` for the HTML and CSS fields.

`list` already covers `steps`, `relatedLinks`, and `prosCons` items.

---

## 5. Page-level SEO fields

New columns on `cms_pages`:

| Column | Type | Purpose |
|---|---|---|
| `page_type` | `text not null default 'page'` | `'page'` \| `'article'` — gates Article JSON-LD |
| `author_name` | `text` | Article byline |
| `canonical_url` | `text` | Canonical override |
| `noindex` | `boolean not null default false` | Excluded from index **and** sitemap |
| `is_template` | `boolean not null default false` | Page doubles as a template |
| `template_label` | `text` | Name shown in the template picker |

`generateMetadata` gains `canonical_url` and `robots: { index: false, follow:
false }` when `noindex`. `sitemap.ts` skips `noindex` pages and uses `updated_at`
as `lastmod`.

JSON-LD — **emit only what is actually rendered**:

- WebPage + BreadcrumbList — always (unchanged).
- FAQPage — when a `faq` block is present (already implemented).
- **Article** — only when `page_type = 'article'`, from `author_name`,
  `published_at` (datePublished), `updated_at` (dateModified), `og_image_url`.

---

## 6. The SEO panel

A collapsible panel in `BlockEditor`, recomputed on every change from the working
blocks + page fields. Pure function `runSeoChecks(input): SeoCheck[]` in
`src/lib/cms/seo/checks.ts` — no React, no server imports, so the same function
runs in the editor **and** in the publish action.

| Check | Severity | Rule |
|---|---|---|
| Exactly one `<h1>` | error | Page title owns it; no block emits one |
| No skipped heading levels | warning | h2 → h4 flagged |
| Title length | warning | 30–60 chars |
| Meta description | warning | 70–160 chars |
| `quickAnswer` is the first block | warning | Direct answer belongs right after the `<h1>` |
| Every image has `alt` | warning | Includes images inside `customHtml` |
| Word count | warning | < 300 words is thin |
| Internal links | warning | At least 2 links to other kickr pages |
| OG image set | warning | — |
| `customHtml` semantics | error on `<h1>`, else warning | Per §4.2 |

Slug validity is already enforced by `slugProblem`.

**The server is the enforcement point.** `savePageAction` re-runs `runSeoChecks`
and rejects any `error` when publishing. The panel is a convenience; a client that
lies changes nothing. Warnings never block.

---

## 7. Templates

`is_template` + `template_label` on `cms_pages`. "New page → from template" clones
a flagged page's `body_json`. Any page can become a template, so new archetypes
need no code change.

The eight archetypes from `docs/blog-templates/` seed as template pages:

| Template | Block skeleton |
|---|---|
| roundup | quickAnswer → dataTable → featureGrid → faq → relatedLinks |
| comparison | quickAnswer → prosCons → dataTable → faq → relatedLinks |
| howto | quickAnswer → steps → richText → faq → relatedLinks |
| explainer | quickAnswer → richText → statCallout → faq → relatedLinks |
| local | quickAnswer → dataTable → imageText → faq → relatedLinks |
| glossary | quickAnswer → richText → relatedLinks |
| stats | quickAnswer → statCallout → dataTable → relatedLinks |
| cost | quickAnswer → dataTable → richText → faq → relatedLinks |

Drafts already written as raw HTML can be pasted into a `customHtml` block and
render scoped.

---

## 8. Versions, media, drag-and-drop

- **`cms_page_versions`** — `id`, `page_slug` (FK cascade), `body_json`, `title`,
  `meta_description`, `created_at`, `created_by`, `label`
  (`'publish'|'snapshot'|'restore'`). Operator-only RPCs
  `list_cms_page_versions`, `get_cms_page_version`, `insert_cms_page_version`.
  **Autosave debounces 2 s and overwrites the draft; a version row is written
  only on publish and at most once per 10 minutes of activity.** Per-change
  versioning would add thousands of rows a day and make the panel useless.
  Restore loads a version as the working draft and writes a `'restore'` row — it
  never destroys history.
- **`cms_media`** — `key` (PK, storage object key), `url`, `alt`, `width`,
  `height`, `uploaded_at`. Public read, operator-only write. The `image` field
  kind becomes a picker over this table; **alt text is required**, because it
  feeds the panel's alt check and optional alt text never gets written.
- **Drag-and-drop** — `@dnd-kit/core` + `@dnd-kit/sortable` in `BlockEditor`,
  keeping the existing move up/down buttons as the keyboard-accessible path.

---

## 9. Migrations

`supabase/pending/20260726000000_cms_seo_layer.sql` — the six columns in §5,
`cms_page_versions`, `cms_media`, and a replaced `upsert_cms_page` taking the new
page fields (keep every `is_portal_operator()` gate and grant identical to the
base file). Then regenerate `src/lib/supabase/database.types.ts`.

**Prod promotion:** `20260725070000_cms_pages.sql` and `20260725090000_cms_body_json.sql`
are *both still pending on prod*. All three go to `xrduhifwueagtlwibhme` via the
SQL editor, then get recorded as dated migrations in the iOS repo's
`Game Finded/supabase/migrations/`.

---

## 10. Tests

- **Unit** — `sanitizeCustomHtml` (strips script / `on*` / `javascript:`, keeps
  legitimate markup); CSS scoper (wraps in `@scope`, rejects `@import`);
  `runSeoChecks` (each rule fires on a crafted input, silent on a clean one).
- **Renderer smoke** — extend the existing `BlockRenderer.test.tsx`: `dataTable`
  emits `<table>`, `steps` emits `<ol>`, `quickAnswer` emits `<p>`,
  `relatedLinks` emits `<nav>`; **zero `<h1>`** across the whole catalogue
  including `customHtml`.
- **Integration** — new page fields round-trip; version insert → list → restore;
  media CRUD; operator-only writes still enforced. Follow the existing
  sign-in-once-per-user rule (Supabase auth rate limit).
- `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npx vitest run` green
  after **every** stage. Baseline today: 396 tests, 52 files.

---

## 11. Guardrails (non-negotiable)

- **Mobile-first** — single column by default; multi-column only at `sm:`/`md:`/
  `lg:`. Verify at 390px.
- **Semantic HTML** — exactly one `<h1>`; never skip levels; real `<table>` for
  tabular data; real `<ol>` for steps; `<nav aria-label>` for link groups;
  descriptive anchor text.
- **Server-rendered content** — all indexable copy in server HTML; `"use client"`
  only on interactive leaves. Never hide indexable content behind client-only
  tabs, carousels, or modals.
- **Operator-only** — every write gated by `is_portal_operator()`; `/admin/cms/**`
  gated by `isOperator`.
- **Honest schema** — emit FAQPage / Article only for content actually on the page.
- **No new webfonts, no new third-party scripts.** `next/image` with explicit
  dimensions; zero layout shift.
- **Voice** — lowercase "kickr" always; plain, player-first, short sentences; no
  hype. Applies to every default and placeholder string.

---

## 12. Stages

Each ends shippable, tested, separately committed.

| # | Stage | Delivers |
|---|---|---|
| A | SEO blocks | `quickAnswer`, `dataTable`, `steps`, `statCallout`, `relatedLinks`, `prosCons` + `table` field kind |
| B | Page SEO fields | migration, Article JSON-LD, canonical, noindex, sitemap `lastmod` |
| C | `customHtml` | wide sanitiser, `@scope` scoping, semantics lint |
| D | SEO panel | `runSeoChecks` + editor panel + server enforcement |
| E | Templates | `is_template`, new-from-template, eight archetypes seeded |
| F | Versions | `cms_page_versions`, autosave, history + restore |
| G | Media library | `cms_media`, picker, required alt text |
| H | Drag-and-drop | `@dnd-kit` in `BlockEditor` |
| I | Promotion | three migrations to prod, iOS repo record, browser click-test, memory update |

A–D are the ranking payload and should land first. E–H are polish. I is the
release gate.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| **A parallel session is editing these same files** | Confirm it is finished before starting. Concurrent edits to `registry.ts` / `types.ts` / `BlockEditor.tsx` would conflict badly |
| `@scope` browser support | Verify against the site's browser floor; swap in a selector prefixer behind the same signature |
| Raw HTML breaks semantics | §6 lint, error-level on `<h1>`, enforced server-side |
| Both base migrations still unpromoted on prod | Stage I promotes all three together; nothing here ships to prod before that |
| SEO-plumbing ownership boundary | This touches `/[slug]` JSON-LD and sitemap `lastmod`; prior CMS sessions already merged that boundary — reconfirm no parallel SEO session is live |

---

Related memory: `cms-pages-state`, `seo-admin-editing-state`,
`seo-aeo-frontend-guardrails`, `claims-backend-state`.
