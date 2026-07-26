# kickr — Storyblok-style Page Builder (build spec)

**Purpose:** upgrade the existing CMS from a single rich-text body to a
**block-based visual page builder** (Storyblok-similar): the operator composes a
page from designed, reorderable **blocks**, each rendered through the kickr
design system so every page is on-brand and **mobile-first responsive by
construction**. This spec is self-contained — a fresh session should be able to
execute it end to end.

Author it as its own set of small, labeled commits. Verify with
`npm run build`, `npm run lint`, `npx tsc --noEmit`, and `npx vitest run` after
each stage. Prod DB writes are classifier-blocked in some sessions — apply
migrations to **kickr-test** (`drcysaebqkelijbpxtln`) and hand the prod SQL to
the founder to run in the Supabase SQL editor (prod project `xrduhifwueagtlwibhme`).

---

## 0. What already exists (extend, don't rebuild)

Built in prior sessions — read these before starting:

- **Table `cms_pages`** (migration `supabase/pending/20260725070000_cms_pages.sql`,
  live on kickr-test; prod promotion of that base file may still be pending —
  check). Columns: `slug` (PK, kebab), `title`, `meta_description`,
  `og_image_url`, `body_html`, `status` ('draft'|'published'), `published_at`,
  `created_at`, `updated_at`. RLS on; access only via SECURITY DEFINER RPCs
  gated by `is_portal_operator()`.
- **RPCs**: `list_published_cms_pages`, `get_cms_page` (draft only to operator),
  `list_all_cms_pages` (operator), `upsert_cms_page`, `set_cms_page_status`,
  `delete_cms_page`.
- **Storage**: public-read bucket `cms-media`, operator-only write (used for
  image uploads). Browser client: `src/lib/supabase/browser.ts`.
- **Data layer**: `src/lib/db/cms.ts` (typed RPC wrappers; `CmsPage` type).
- **Public route**: `src/app/[slug]/page.tsx` — top-level catch-all, published
  only via anon client, `dynamicParams=true`, `revalidate=300`, WebPage +
  BreadcrumbList JSON-LD, renders body via `src/components/cms/CmsProse.tsx`.
- **Admin**: `src/app/cms/(authenticated)/` — list (`page.tsx`), `new/`, `[slug]/`,
  `PageForm.tsx`, TipTap `Editor.tsx` (+ `extensions.ts` callout/button),
  `actions.ts` (sanitize→upsert→revalidate). Operator-gated (`isOperator` from
  `@/lib/db/claims`). Nav link "Pages" in `src/app/cms/(authenticated)/layout.tsx`.
- **Slug guard**: `src/lib/cms/slug.ts` (`RESERVED_SLUGS` + validation).
- **Sanitizer**: `src/lib/cms/sanitize.ts` (`sanitizeCmsHtml`, allowlist +
  curated marker classes `cms-callout`, `cms-button`).
- **Sitemap**: `src/app/sitemap.ts` folds in published CMS pages.
- **Design system to reuse**: `Section`/`Eyebrow` (`@/components/ui/Section`),
  `Container`, `Card`/`IconTile`, `Button`, `Badge`, `FAQ`
  (`@/components/site/FAQ`, takes `items: {q,a}[]`), icons in
  `@/components/ui/icons`. Brand green `#1ca861`. Breadcrumbs
  (`@/components/content/Breadcrumbs`). SEO builders in `@/lib/seo/schema`
  (`graph`, `breadcrumbListNode`, `faqPageNode`, `WEBSITE_ID`, `ORG_ID`).
- Deps present: `@tiptap/react @tiptap/pm @tiptap/starter-kit
  @tiptap/extension-image @tiptap/extension-link` (v3), `sanitize-html`.

**Back-compat:** keep `body_html` working. The renderer uses `body_json` when
non-empty, else falls back to `body_html`. Existing simple pages keep rendering.

---

## 1. Content model

A page's content becomes an **ordered array of blocks**, stored as JSONB.

```ts
// src/lib/cms/blocks/types.ts
export type BlockId = string; // stable id per block instance (for React keys / reorder)

export type RichTextBlock = { id: BlockId; type: "richText"; html: string };

export type HeroBlock = {
  id: BlockId; type: "hero";
  eyebrow?: string;
  heading: string;
  subheading?: string;        // plain text
  ctaLabel?: string; ctaHref?: string;
  imageUrl?: string;          // optional side/hero image
  align: "left" | "center";
};

export type FeatureItem = { icon?: string; title: string; text: string }; // icon = emoji or icon key
export type FeatureGridBlock = {
  id: BlockId; type: "featureGrid";
  heading?: string;
  columns: 2 | 3 | 4;
  items: FeatureItem[];
};

export type ImageTextBlock = {
  id: BlockId; type: "imageText";
  imageUrl: string;
  imagePosition: "left" | "right"; // stacks image-on-top on mobile
  heading?: string;
  html: string;                    // rich text beside the image
  ctaLabel?: string; ctaHref?: string;
};

export type CtaBannerBlock = {
  id: BlockId; type: "ctaBanner";
  heading: string;
  subheading?: string;
  ctaLabel: string; ctaHref: string;
};

export type FaqBlock = {
  id: BlockId; type: "faq";
  heading?: string;
  items: { q: string; a: string }[];
};

export type Block =
  | RichTextBlock | HeroBlock | FeatureGridBlock
  | ImageTextBlock | CtaBannerBlock | FaqBlock;

export type PageBody = Block[];
```

Ids: generate in the editor with a helper (`crypto.randomUUID()` is fine in the
browser). Never rely on array index for identity (reorder/duplicate breaks it).

---

## 2. Migration (kickr-test first, then prod handoff)

`supabase/pending/2026XXXX_cms_body_json.sql`:

- `alter table public.cms_pages add column body_json jsonb not null default '[]'::jsonb;`
- Replace `upsert_cms_page` with a signature that also takes `p_body_json jsonb`
  (keep `p_body_html` for back-compat; new builder sends `'[]'`/empty html and
  the real content in `p_body_json`). Set `body_json = coalesce(p_body_json,'[]')`.
- Update `get_cms_page` and `list_published_cms_pages`/`list_all_cms_pages` as
  needed so `get_cms_page` also returns `body_json`. (list_all can stay compact.)
- Keep all `is_portal_operator()` gating and grants identical to the base file.

Regenerate types: hand-add `body_json: Json` to the `cms_pages` Row/Insert/Update
in `src/lib/supabase/database.types.ts` and update the `get_cms_page` /
`upsert_cms_page` function signatures there (mirror how the base cms functions
were hand-added). Or run the Supabase MCP `generate_typescript_types` and paste.

---

## 3. Block renderers (server, design-system, responsive)

`src/components/cms/blocks/*.tsx` — one pure server component per block. Each MUST
be mobile-first (single column default, multi-column only at `sm:`/`md:`+). Reuse
the UI kit. No `"use client"`. Rich-text fields render through `CmsProse`.

| Block | Renderer sketch |
|---|---|
| `richText` | `<Section><div className="mx-auto max-w-3xl"><CmsProse html={block.html}/></div></Section>` |
| `hero` | `<Section spacing="lg">` gradient bg; `Eyebrow`, `<h2 className="text-4xl sm:text-5xl …">` (h1 belongs to the page title — see §5), subheading, `Button` CTA; optional image in a 2-col grid that stacks (`grid lg:grid-cols-2`). `align:center` centers. |
| `featureGrid` | optional heading; `grid gap-5 sm:grid-cols-2 lg:grid-cols-{columns}` of `Card`+`IconTile`. Icons: emoji string, or map a small icon key set to `@/components/ui/icons`. |
| `imageText` | `grid items-center gap-10 lg:grid-cols-2`; order the image col first/last by `imagePosition` at `lg:` (mobile always image-on-top). `next/image` or `<img className="w-full h-auto rounded-card">`; `CmsProse` for `html`; optional `Button`. |
| `ctaBanner` | full-width brand band (`Section` + `bg-brand/…` card), heading + subheading + `Button`. Center, stacks fine. |
| `faq` | optional heading + `<FAQ items={block.items}/>` (existing accordion; content stays in DOM). |

`src/components/cms/BlockRenderer.tsx`:

```tsx
export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return <>{blocks.map((b) => <BlockSwitch key={b.id} block={b} />)}</>;
}
// BlockSwitch: switch(block.type) → the right component. Unknown type → null.
```

These renderers are **pure** (no server-only imports) so the editor's live
preview can reuse them client-side.

---

## 4. Editor (the Storyblok feel)

Replace TipTap-as-the-whole-body with a **block list builder**. Keep the existing
TipTap `Editor` component — reuse it as the editor for `richText` fields and the
`html` field of `imageText`.

`src/app/cms/(authenticated)/BlockEditor.tsx` (client):
- Holds `blocks: Block[]` in state; serializes to a hidden `<input name="bodyJson">`
  (JSON.stringify) consumed by the server action.
- **Block list**: each row shows the block's type + a one-line summary, with
  controls: **move up / move down**, **duplicate**, **delete**, and expand to
  edit its fields. (Drag-reorder optional; up/down avoids adding a dnd dep. If you
  want true drag, `@dnd-kit/core` is the light choice — get opt-in first.)
- **Add block**: a menu/row of the 6 block types; inserts a default instance
  (defaults from a registry — see below) with a fresh `id`.
- **Per-block field forms**: render from a small field-descriptor registry so you
  don't hand-write six bespoke forms. Field kinds: `text`, `textarea`,
  `richtext` (TipTap), `image` (upload via `cms-media` + URL), `select`
  (columns/align/imagePosition), and `list` (repeatable sub-items for
  featureGrid items and faq items — each sub-item is a mini field form).
- **Live preview**: Edit ⇄ Preview toggle with **Mobile (390px) / Desktop**
  widths (match the current `Editor.tsx` pattern), rendering the working
  `blocks` through `BlockRenderer` so it's true fidelity.

`src/lib/cms/blocks/registry.ts`: for each block type → `{ label, defaults(),
fields: FieldDescriptor[] }`. Drives the "add block" menu and the field forms.

**Sanitize on save** (server action): walk `blocks`; for every `html`/`richtext`
field run `sanitizeCmsHtml`; validate required fields (heading, ctaHref format,
image URLs http(s)); reject unknown block types. Then call `upsert_cms_page` with
`p_body_json = JSON.stringify(cleanBlocks)` and `p_body_html = ''`.

Update `src/app/cms/(authenticated)/actions.ts` `savePageAction` accordingly, and
`src/app/cms/(authenticated)/PageForm.tsx` to render `<BlockEditor>` instead of the single
`<Editor>` (title/slug/meta/og fields stay).

---

## 5. Public rendering + SEO

`src/app/[slug]/page.tsx`:
- Load page (published, anon). If `body_json` non-empty → `<BlockRenderer>`; else
  → existing `CmsProse html={bodyHtml}` (back-compat).
- Keep the single page `<h1>` = page title (blocks use `<h2>`+ only — do NOT emit
  a second h1 in any block; enforce in renderers).
- JSON-LD: keep WebPage + BreadcrumbList. **Bonus:** if any `faq` block exists,
  add a `faqPageNode` built from its items (it's visibly on the page, so it's
  honest). Reuse `@/lib/seo/schema`.
- Sitemap already includes published pages — no change.

---

## 6. File plan (create unless noted)

- `supabase/pending/2026XXXX_cms_body_json.sql` — migration.
- `src/lib/cms/blocks/types.ts` — block types.
- `src/lib/cms/blocks/registry.ts` — labels/defaults/field descriptors.
- `src/lib/cms/blocks/sanitizeBlocks.ts` — deep-sanitize + validate a `Block[]`.
- `src/components/cms/blocks/{Hero,FeatureGrid,ImageText,RichTextBlock,CtaBanner,FaqBlock}.tsx`
- `src/components/cms/BlockRenderer.tsx`
- `src/app/cms/(authenticated)/BlockEditor.tsx` + field-form components
  (`fields/TextField.tsx`, `RichTextField.tsx`, `ImageField.tsx`,
  `ListField.tsx`, `SelectField.tsx`) — or one `Fields.tsx`.
- **Modify**: `src/lib/db/cms.ts` (add `bodyJson: Block[]` to `CmsPage`; parse in
  `getPage`; pass in `upsertPage`), `src/app/cms/(authenticated)/actions.ts`,
  `src/app/cms/(authenticated)/PageForm.tsx`, `src/app/[slug]/page.tsx`,
  `src/lib/supabase/database.types.ts`.

---

## 7. Tests

- `sanitizeBlocks` unit: strips scripts in richtext fields, drops unknown block
  types, rejects non-http image/cta URLs, keeps valid blocks.
- Renderer smoke (jsdom): each block renders expected tags; featureGrid stacks
  classes present; exactly zero `<h1>` emitted by blocks.
- Integration (`tests/db/…`): upsert a page with `body_json`, read it back
  published as anon, confirm `get_cms_page` returns the JSON; operator-only write
  still enforced. Follow the sign-in-once-per-user rule (Supabase auth rate limit;
  see existing `tests/db/*.integration.test.ts`).
- Keep the whole suite green; `npm run build` must pass (the catch-all + admin
  routes compile).

---

## 8. Guardrails (non-negotiable)

- **Mobile-first**: every block single-column by default; multi-column only at
  `sm:`/`md:`/`lg:`. Images `w-full h-auto` / `max-w-full`. Test at 390px.
- **Operator-only**: all writes gated by `is_portal_operator()`; `/cms/**`
  guarded by `isOperator`. No public write path.
- **No raw HTML/CSS**: users compose blocks; rich-text fields are sanitized to the
  existing allowlist. No arbitrary classes/styles/scripts. This is what keeps
  every page on-brand + mobile-safe.
- **Design system only**: blocks render with `Section`/`Card`/`Button`/`FAQ`/etc.
  and brand tokens — never bespoke one-off CSS.
- **Voice**: lowercase "kickr"; plain, player-first copy in any placeholder/default.
- **Honesty in schema**: only emit FAQPage/JSON-LD for content actually rendered.

---

## 9. Prod promotion

Apply the base `20260725070000_cms_pages.sql` (if not already on prod) **and** the
new `2026XXXX_cms_body_json.sql` to prod (`xrduhifwueagtlwibhme`) via the Supabase
SQL editor. No seed. Then record both as dated migrations in the iOS repo's
`Game Finded/supabase/migrations/`. `/cms` then supports the block builder
live at `cms.getkickr.com/cms/new`.

---

## 10. Suggested commit sequence

1. Migration (`body_json` + updated RPCs) on kickr-test + types.
2. Block types + registry + renderers + `BlockRenderer` (+ renderer tests).
3. `sanitizeBlocks` + data-layer + actions changes (+ unit/integration tests).
4. `BlockEditor` + field forms + wire into `PageForm`; live preview.
5. `/[slug]` render `body_json` (fallback to `body_html`) + FAQ JSON-LD.
6. Verify all; update memory (`cms-pages-state.md`); prod SQL handoff.

Related memory: `cms-pages-state.md`, `seo-admin-editing-state.md`,
`claims-backend-state.md` (prod-promotion + auth-rate-limit conventions).
