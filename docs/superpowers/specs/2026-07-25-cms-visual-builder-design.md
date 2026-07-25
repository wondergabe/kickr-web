# kickr — CMS visual builder (Puck) + content-SEO authoring

**Date:** 2026-07-25
**Status:** design approved, not yet implemented
**Supersedes:** `docs/CMS_PAGE_BUILDER_SPEC.md` (hand-rolled block builder). That
spec's block catalogue and guardrails survive; its hand-built editor does not.

---

## 1. Purpose

Turn the existing single-rich-text CMS into an **ultra-polished visual page
builder** that a non-engineer can use to ship SEO-grade content pages without a
deploy.

Three goals, in priority order:

1. **Composition feel** — drag blocks, click a block in the live preview to edit
   it, see mobile and desktop truthfully. Storyblok-class, not "good for a
   hand-rolled tool".
2. **Content SEO by construction** — a page built here is extractable by Google
   and AI answer engines *by default*, and the editor tells the author when it
   isn't.
3. **Escape hatch** — full HTML/CSS control for bespoke sections, without letting
   that control break the rest of the site.

This also closes the gap named in `docs/blog-templates/README.md`: eight static
HTML content archetypes exist as drafts and each currently needs a manual
conversion into the Next.js site. Here they become **page templates**, and the
JSON-LD + sitemap wiring happens automatically.

---

## 2. Decisions made during brainstorming

| Question | Decision |
|---|---|
| Design control | **Full HTML/CSS** available to the operator (they are the only operator; `/admin/**` is `isOperator`-gated) |
| Editor shape | **Blocks + a Custom HTML block**, mixed freely in one page |
| Polish scope | **All four**: side-by-side preview + click-to-edit, drag-and-drop, autosave + version history, media library + templates |
| Build vs adopt | **Adopt Puck** (`@puckeditor/core`, MIT) rather than hand-roll |

**Why Puck.** Drag-and-drop, click-to-select-in-preview, undo/redo, a field
panel, and iframe viewport switching are its core competency and arrive
working. Hand-rolling those consumes most of the budget and is where hand-built
editors feel *almost* polished. It is BYO-storage, so `cms_pages`, the RPCs,
`/[slug]`, and the sitemap are unaffected — Puck's JSON simply becomes
`body_json`. Its iframe canvas also independently solves the CSS-leak hazard the
full-HTML decision creates.

**Licence (verified 2026-07-25).** The editor is MIT: free forever, commercial
use fine, no licence key, no seat cap, no feature gating, forkable. The paid
tiers ($25/$150/$500 per month) are *Puck Cloud* only — AI credits, priority
triage, dedicated support, SSO. **We use none of them.** Data stays in Supabase.

---

## 3. What already exists (extend, do not rebuild)

- **`cms_pages`** — `supabase/pending/20260725070000_cms_pages.sql`, live on
  kickr-test, **prod promotion pending**. Columns: `slug` (PK, kebab), `title`,
  `meta_description`, `og_image_url`, `body_html`, `status`, `published_at`,
  `created_at`, `updated_at`. RLS on; access only via SECURITY DEFINER RPCs
  gated by `is_portal_operator()` (already on prod).
- **RPCs** — `list_published_cms_pages`, `get_cms_page` (draft only to
  operator), `list_all_cms_pages`, `upsert_cms_page`, `set_cms_page_status`,
  `delete_cms_page`.
- **Storage** — public-read bucket `cms-media`, operator-only write.
- **Data layer** — `src/lib/db/cms.ts` (typed wrappers, `CmsPage`).
- **Public route** — `src/app/[slug]/page.tsx`: catch-all, published-only via
  anon client, `dynamicParams`, `revalidate=300`, WebPage + BreadcrumbList
  JSON-LD, renders via `src/components/cms/CmsProse.tsx`.
- **Admin** — `src/app/admin/cms/**` (list / new / `[slug]`, `PageForm.tsx`,
  TipTap `Editor.tsx`, `extensions.ts`, `actions.ts`).
- **Guards** — `src/lib/cms/slug.ts` (`RESERVED_SLUGS`), `src/lib/cms/sanitize.ts`
  (`sanitizeCmsHtml`).
- **Sitemap** — `src/app/sitemap.ts` folds in published CMS pages.
- **Design system** — `Section`/`Eyebrow`, `Container`, `Card`/`IconTile`,
  `Button`, `Badge`, `FAQ` (`items:{q,a}[]`), `@/components/ui/icons`,
  `Breadcrumbs`. Brand green `#1ca861`. SEO builders in `@/lib/seo/schema`
  (`graph`, `breadcrumbListNode`, `faqPageNode`).
- **Stack** — Next **16.2.10**, React **19.2.4**. TipTap v3 + `sanitize-html`
  present.

**Back-compat is non-negotiable:** every page authored in the current editor must
keep rendering byte-identically. The renderer uses `body_json` when non-empty and
falls back to `body_html`. No data migration.

---

## 4. Content model

`cms_pages.body_json jsonb not null default '{}'::jsonb` stores a Puck `Data`
object (`{ root, content, zones? }`) verbatim. We do **not** invent a parallel
block schema — Puck owns the shape, we own the component config.

New columns on `cms_pages`:

| Column | Type | Purpose |
|---|---|---|
| `body_json` | `jsonb not null default '{}'` | Puck data |
| `page_type` | `text not null default 'page'` | `'page'` \| `'article'` — drives Article JSON-LD |
| `author_name` | `text` | Article byline |
| `canonical_url` | `text` | Override canonical |
| `noindex` | `boolean not null default false` | Exclude from index + sitemap |
| `is_template` | `boolean not null default false` | Page doubles as a template |
| `template_label` | `text` | Human name shown in the template picker |

---

## 5. Block catalogue

`src/lib/cms/puck/config.tsx` registers each block as a Puck component. Every
`render` composes existing design-system primitives — never bespoke CSS.

### 5.1 Layout / marketing blocks

| Component | Fields | Renders |
|---|---|---|
| `Hero` | eyebrow, heading, subheading, ctaLabel, ctaHref, imageUrl, align (select) | `Section spacing="lg"`, `Eyebrow`, `<h2>`, `Button`; optional image in `grid lg:grid-cols-2` |
| `FeatureGrid` | heading, columns (2\|3\|4), items (array: icon, title, text) | `grid gap-5 sm:grid-cols-2 lg:grid-cols-{n}` of `Card`+`IconTile` |
| `ImageText` | imageUrl, alt, imagePosition (left\|right), heading, html (richtext), ctaLabel, ctaHref | `grid items-center gap-10 lg:grid-cols-2`; image-on-top on mobile always |
| `CtaBanner` | heading, subheading, ctaLabel, ctaHref | brand band inside `Section` |
| `RichText` | html (richtext) | `CmsProse` in `max-w-3xl` |

### 5.2 SEO / AEO blocks — the reason this design exists

These exist because [seo-aeo-frontend-guardrails] makes them **extraction
requirements**, not stylistic choices. Each maps to an archetype need in
`docs/blog-templates/`.

| Component | Fields | Renders | Why |
|---|---|---|---|
| `QuickAnswer` | text (textarea, 1–2 sentences) | a real `<p class="…">` callout **immediately after the `<h1>`** | The direct-answer paragraph is what search engines and AI answers quote. Must be prose, never a tagline split across spans. |
| `DataTable` | caption, columns (array), rows (array of cells) | real `<table>/<thead>/<tbody>`, wrapped in `overflow-x-auto` | Tabular data must be a real table. **Never** a card grid or definition-list divs — that is unextractable. Mobile scrolls horizontally; it does not restack. |
| `Steps` | heading, items (array: title, text) | real `<ol>` with `<li>` | Step content must be an ordered list, for HowTo extraction. |
| `Faq` | heading, items (array: q, a) | existing `<FAQ>` accordion | Answers stay in the DOM when collapsed. Emits FAQPage JSON-LD. |
| `StatCallout` | value, label, sourceName, sourceUrl | figure + cited `<a>` | Sourced data posts (`stats.html`) need visible attribution. |
| `RelatedLinks` | heading, links (array: label, href) | `<nav>` grid of real `<a href>` with descriptive anchor text | Internal linking; the "More guides" grid every archetype ends with. |
| `ProsCons` | prosHeading, pros (array), consHeading, cons (array) | two `<ul>` in a stacking grid | `comparison.html` archetype. |

### 5.3 `CustomHtml` — the escape hatch

Fields: `html` (textarea), `css` (textarea).

**Sanitisation.** `html` runs through `sanitize-html` with a **wide** allowlist —
far wider than `sanitizeCmsHtml`'s prose set (sections, divs, tables, figures,
class attributes, inline `style`). Always stripped, regardless: `<script>`, all
`on*` handlers, `javascript:` / `data:` URLs in `href`/`src`, `<iframe>`,
`<object>`, `<form>`. This is the compromised-account backstop; it costs a
legitimate author nothing.

**CSS scoping.** Each instance renders inside
`<div data-cms-html="{blockId}">`, and its CSS is emitted as:

```css
@scope ([data-cms-html="{blockId}"]) { /* author CSS, verbatim */ }
```

So a bare `h2 {}` or `.hero {}` styles only that block and cannot reach the
header, footer, or any other route. CSS is rejected (with an editor error) if it
contains `@import`, `expression(`, or `url(javascript:`.

> **Verify at implementation:** confirm `@scope` support meets the browser floor
> this site targets. If it falls short, swap in a build-time selector prefixer
> (`postcss-prefix-selector`) behind the same interface — the scoping contract
> does not change, only its mechanism.

**SEO lint.** `CustomHtml` is the one block that can violate the semantic rules,
so it is linted (see §6.2): no `<h1>`, no skipped heading levels, `alt` on every
`<img>`.

---

## 6. The SEO system

### 6.1 Metadata and structured data

`generateMetadata` on `/[slug]` already overlays DB values. Extend with
`canonical_url` and `noindex` (`robots: { index: false, follow: false }`).
`noindex` pages are also excluded from `sitemap.ts`, and `lastmod` comes from
`updated_at`.

JSON-LD, built with the existing `@/lib/seo/schema` helpers — **emit only what is
actually rendered** (honesty rule):

- WebPage + BreadcrumbList — always (unchanged).
- **FAQPage** — only when the page contains at least one `Faq` block, built from
  its items.
- **Article / BlogPosting** — only when `page_type = 'article'`, using
  `author_name`, `published_at` (datePublished), `updated_at` (dateModified),
  `og_image_url`.

### 6.2 The live SEO panel

A right-hand panel in the editor (a Puck UI override), recomputing on every
change from the Puck data. Each check is **error** (blocks publish) or **warning**
(publishes with a nudge).

| Check | Severity | Rule |
|---|---|---|
| Exactly one `<h1>` | error | Page title is the only `<h1>`; blocks emit `<h2>`+ |
| No skipped heading levels | warning | h2 → h4 flagged |
| Title length | warning | 30–60 chars |
| Meta description | warning | 70–160 chars |
| `QuickAnswer` is the first block | warning | Direct answer must sit right after the `<h1>` |
| Every image has `alt` | warning | Includes images inside `CustomHtml` |
| Word count | warning | < 300 words = thin |
| Internal links | warning | At least 2 links to other kickr pages |
| Slug valid + not reserved | error | Existing `RESERVED_SLUGS` guard |
| OG image set | warning | — |
| `CustomHtml` semantics | error on `<h1>`, else warning | Per §5.3 |

The same rules run **server-side in the publish action**. The panel is a
convenience; the server is the enforcement point. Errors are rejected there
regardless of what the client believed.

### 6.3 Archetype templates

The eight files in `docs/blog-templates/` become seeded template pages
(`is_template = true`), each pre-composed from the blocks above:

| Template | Block skeleton |
|---|---|
| `roundup` | QuickAnswer → DataTable → FeatureGrid → Faq → RelatedLinks |
| `comparison` | QuickAnswer → ProsCons → DataTable → Faq → RelatedLinks |
| `howto` | QuickAnswer → Steps → RichText → Faq → RelatedLinks |
| `explainer` | QuickAnswer → RichText → StatCallout → Faq → RelatedLinks |
| `local` | QuickAnswer → DataTable → ImageText → Faq → RelatedLinks |
| `glossary` | QuickAnswer → RichText → RelatedLinks |
| `stats` | QuickAnswer → StatCallout ×n → DataTable → RelatedLinks |
| `cost` | QuickAnswer → DataTable → RichText → Faq → RelatedLinks |

"New page → from template" clones the template's `body_json`. Any page can be
flagged as a template, so new archetypes need no code change.

`kickr-blog.css` and the raw template HTML remain useful for drafts already
written — paste one into a `CustomHtml` block and it renders scoped.

---

## 7. Migrations (kickr-test first, prod handed to founder)

`supabase/pending/20260726000000_cms_visual_builder.sql`:

1. `alter table public.cms_pages add column body_json jsonb not null default '{}'::jsonb`
   plus the six columns in §4.
2. Replace `upsert_cms_page` — add `p_body_json jsonb`, `p_page_type`,
   `p_author_name`, `p_canonical_url`, `p_noindex`, `p_is_template`,
   `p_template_label`. Keep `p_body_html` for back-compat. Keep every
   `is_portal_operator()` gate and grant identical to the base file.
3. `get_cms_page` / `list_all_cms_pages` return the new columns;
   `list_published_cms_pages` gains `updated_at` + `noindex` for the sitemap.
4. **`cms_page_versions`** — `id`, `page_slug` (FK, on delete cascade),
   `body_json`, `title`, `meta_description`, `created_at`, `created_by`,
   `label` (`'publish'` | `'snapshot'` | `'restore'`). Operator-only RPCs:
   `list_cms_page_versions(p_slug)`, `get_cms_page_version(p_id)`,
   `insert_cms_page_version(...)`.
5. **`cms_media`** — `key` (PK, storage object key), `url`, `alt`, `width`,
   `height`, `uploaded_at`. Public read, operator-only write RPCs.

Regenerate `src/lib/supabase/database.types.ts` (Supabase MCP
`generate_typescript_types` against kickr-test, or hand-add mirroring how the
base `cms_pages` types were added).

**Prod promotion:** the base `20260725070000_cms_pages.sql` is *still pending on
prod*. Apply it **and** this migration to `xrduhifwueagtlwibhme` via the SQL
editor, then record both as dated migrations in the iOS repo's
`Game Finded/supabase/migrations/`.

---

## 8. Editor

`src/app/admin/cms/[slug]/PuckEditor.tsx` (`"use client"`):

```tsx
<Puck
  config={config}
  data={initialData}
  viewports={[
    { width: 390,  label: "Mobile",  icon: "Smartphone" },
    { width: 1440, label: "Desktop", icon: "Monitor" },
  ]}
  onChange={queueAutosave}
  onPublish={publish}
  overrides={{ /* SEO panel, media picker */ }}
/>
```

Puck supplies drag-and-drop, click-to-edit-in-preview, the field panel,
undo/redo, and the iframe viewport switcher. We supply the config, the SEO
panel, autosave, versions, media, and templates.

**Autosave.** `onChange` fires per keystroke. Debounce **2 s**, then call
`saveDraftAction`, which *overwrites* the draft row. A **version row** is written
only on publish and on a throttled snapshot (at most one per 10 minutes of
activity). Writing a version per change would add thousands of rows a day and
make the history panel useless.

**History panel.** Lists versions newest-first with relative timestamps and a
Restore action. Restore loads that `body_json` into the editor as the working
draft and writes a `'restore'`-labelled version — it never destroys history.

**Media library.** A Puck `type: "custom"` field rendering a picker modal:
grid of everything in `cms_media`, an upload control writing to the `cms-media`
bucket plus a metadata row, and an **alt-text input** (required — it feeds the
SEO panel's alt check).

**Server actions** (`src/app/admin/cms/actions.ts`): `saveDraftAction`,
`publishAction`, `restoreVersionAction`, `createFromTemplateAction`. Every one
re-runs sanitisation and the §6.2 error checks server-side, then
`upsert_cms_page` + `revalidatePath`.

---

## 9. Public rendering

`src/app/[slug]/page.tsx`:

- **Which renderer:** treat the page as Puck-authored when
  `Array.isArray(body_json?.content) && body_json.content.length > 0`. That is the
  single test used everywhere (route, sitemap, SEO panel) — the column defaults to
  `{}`, so "non-empty" must never mean a truthiness check on the object itself.
  Puck-authored → `<Render config={config} data={data} />`; otherwise → existing
  `<CmsProse html={bodyHtml} />`.
- The page `<h1>` remains the page title. **No block emits `<h1>`** — enforced in
  every renderer and by the lint.
- JSON-LD per §6.1.
- Sitemap: unchanged in contract; add `lastmod` from `updated_at` and skip
  `noindex` pages.

**Rendering discipline.** Block components stay pure server components so all
copy, tables, and FAQ answers are present in server HTML (verifiable with JS
off). `"use client"` only on genuinely interactive leaves — the FAQ accordion,
which already is one.

> **Implementation risk #1.** The Puck `config` is imported by both the client
> editor and the server `<Render>`. Puck documents `<Render>` working inside an
> RSC page with interactive components marked `"use client"`, but this is the
> integration most likely to bite. **Prove it in Stage 1 before building the
> other six blocks** — if `<Render>` cannot run server-side, the whole
> content-SEO premise fails and we fall back to the hand-rolled renderer from
> `CMS_PAGE_BUILDER_SPEC.md` (the block catalogue and JSON-LD design carry over
> unchanged).

---

## 10. Tests

- **Unit** — `CustomHtml` sanitiser (strips script / `on*` / `javascript:`,
  keeps legitimate markup); CSS scoper (wraps in `@scope`, rejects `@import`);
  SEO checks (each rule fires on a crafted input and stays quiet on a clean one).
- **Renderer smoke (jsdom)** — every block renders its required tag: `DataTable`
  emits `<table>`, `Steps` emits `<ol>`, `QuickAnswer` emits `<p>`; **zero
  `<h1>`** across the whole catalogue; FAQ answers present in the DOM when
  collapsed.
- **Integration (`tests/db/`)** — `body_json` round-trip; operator-only write
  still enforced; anon reads published only; version insert → list → restore;
  media metadata CRUD. Follow the existing sign-in-once-per-user rule (Supabase
  auth rate limit).
- `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npx vitest run` green
  after **every** stage.

---

## 11. Guardrails (non-negotiable)

- **Mobile-first** — every block single-column by default; multi-column only at
  `sm:`/`md:`/`lg:`. Images `w-full h-auto`. Verify at 390px.
- **Semantic HTML** — exactly one `<h1>`; never skip levels; real `<table>` for
  tabular data (never card grids); real `<ol>` for steps; `<nav aria-label>` for
  link groups; descriptive anchor text.
- **Server-rendered content** — all indexable copy in server HTML. No content
  behind client-only tabs, carousels, or modals.
- **Operator-only** — every write gated by `is_portal_operator()`; `/admin/cms/**`
  gated by `isOperator`. No public write path.
- **Honest schema** — emit FAQPage / Article JSON-LD only for content actually on
  the page.
- **No new webfonts, no new third-party scripts.** `next/image` with explicit
  dimensions; zero layout shift.
- **Voice** — lowercase "kickr" always; plain, player-first, short sentences; no
  hype. Applies to every default and placeholder string.

---

## 12. Stages

Each ends shippable, verified, and separately committed.

1. **Puck foundation** — install `@puckeditor/core` (pinned exact), migration for
   `body_json`, config with the five §5.1 blocks, editor wired, `/[slug]` renders
   Puck data with `body_html` fallback. **Prove RSC `<Render>` first.**
   → a working visual builder: drag-drop, click-to-edit, mobile/desktop preview.
2. **SEO blocks** — the seven §5.2 components + Article/FAQPage JSON-LD +
   `canonical_url` / `noindex` / `page_type` + sitemap `lastmod`.
3. **`CustomHtml`** — wide-allowlist sanitiser, `@scope` CSS scoping, lint.
4. **SEO panel** — live checks in the editor, enforced server-side on publish.
5. **Autosave + version history** — draft/publish split, snapshot throttling,
   history panel with restore.
6. **Media library** — `cms_media`, picker field, required alt text.
7. **Templates** — `is_template`, "new from template", the eight archetypes
   seeded from `docs/blog-templates/`.
8. **Promotion** — prod SQL handoff (base + this migration), record in the iOS
   repo, browser click-test the editor against prod, update memory
   (`cms-pages-state`).

Stage 1 alone delivers most of the Storyblok feel. Stages 2–4 are what make the
output rank. Realistically several days of work, not one sitting.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| Puck `<Render>` may not work in RSC | Prove in Stage 1 before further investment; documented fallback to the hand-rolled renderer |
| Puck is pre-1.0 | Pin an exact version; we own the config, so blast radius is bounded; MIT means we can fork |
| Package name inconsistent (`@puckeditor/core` in README vs `@measured/puck` in docs) | Confirm at install; the README is newer |
| `@scope` browser support | Verify against the site's browser floor; swap in a selector prefixer behind the same interface |
| Puck editor chrome won't match `/admin` styling | Accepted — internal tool, single operator |
| Raw HTML can break semantics | §6.2 lint, error-level on `<h1>`, enforced server-side |
| SEO-plumbing ownership boundary | This work touches `/[slug]` JSON-LD and sitemap `lastmod`; prior CMS sessions already merged that boundary — reconfirm no parallel SEO session is live |

---

Related memory: `cms-pages-state`, `seo-admin-editing-state`,
`seo-aeo-frontend-guardrails`, `claims-backend-state` (prod-promotion and
auth-rate-limit conventions).
