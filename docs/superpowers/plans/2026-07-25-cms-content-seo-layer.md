# CMS Content-SEO Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the content-SEO authoring layer to kickr's existing CMS page builder — six extraction-safe blocks, a raw HTML/CSS escape hatch with scoped styles, page-level SEO fields with Article JSON-LD, and a live SEO panel enforced server-side on publish.

**Architecture:** Extends the block builder shipped in `5c2b020`…`de84c8d`. Adding a block is always three things: a type in `src/lib/cms/blocks/types.ts`, a pure server renderer in `src/components/cms/blocks/`, and an entry in `BLOCK_REGISTRY`. Every block also needs a `sanitizeBlock` branch — that function is the only door into the database. No new runtime dependencies.

**Tech Stack:** Next 16.2.10 (App Router, RSC), React 19.2.4, TypeScript, Tailwind, Supabase (RPC-only access, `is_portal_operator()`-gated), `sanitize-html`, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-07-25-cms-visual-builder-design.md` (Stages A–D). Stages E–I get a separate plan.

## Global Constraints

- **Exactly one `<h1>` per page** — the page title owns it. No block may ever emit `<h1>`. `src/components/cms/BlockRenderer.test.tsx` already asserts this; keep it passing.
- **Never skip heading levels.** Blocks use `<h2>` for their own heading and `<h3>` for item titles.
- **Mobile-first**: single column by default; multi-column only at `sm:`/`md:`/`lg:`. Verify at 390px.
- **Tabular data must be a real `<table>`** with `<thead>`/`<tbody>`, wrapped in `overflow-x-auto`. Never a card grid, never restacked on mobile.
- **Ordered content must be a real `<ol>`.**
- **Pure server components** — no `"use client"` in `src/components/cms/blocks/**`. All indexable copy must be in server HTML.
- **No new webfonts, no new third-party scripts, no new runtime dependencies.**
- **Voice:** lowercase "kickr" always, even sentence-initial. Plain, player-first, short sentences. No hype. Applies to every default and placeholder string.
- **Renderers are shared** with the editor's live preview — never import server-only modules into `src/components/cms/blocks/**` or `src/lib/cms/blocks/types.ts`.
- Verify after every task: `npx tsc --noEmit`, `npx vitest run`, `npm run lint`. Baseline is **396 tests / 52 files green**; that number only goes up.

---

## File Structure

**Create:**
- `src/components/cms/blocks/QuickAnswer.tsx` — direct-answer paragraph
- `src/components/cms/blocks/DataTable.tsx` — real `<table>`
- `src/components/cms/blocks/Steps.tsx` — real `<ol>`
- `src/components/cms/blocks/StatCallout.tsx` — cited figure
- `src/components/cms/blocks/RelatedLinks.tsx` — internal-link nav
- `src/components/cms/blocks/ProsCons.tsx` — two lists
- `src/components/cms/blocks/CustomHtml.tsx` — sanitised raw HTML + scoped CSS
- `src/app/admin/cms/fields/TableField.tsx` — grid editor for `dataTable`
- `src/lib/cms/customHtml.ts` — `sanitizeCustomHtml`, `scopeCss` (server-only)
- `src/lib/cms/customHtml.test.ts`
- `src/lib/cms/seo/checks.ts` — `runSeoChecks` (pure, isomorphic)
- `src/lib/cms/seo/checks.test.ts`
- `src/app/admin/cms/SeoPanel.tsx` — the live panel
- `supabase/pending/20260726000000_cms_seo_layer.sql`

**Modify:**
- `src/lib/cms/blocks/types.ts` — six new block types + `customHtml`, extend `Block`, `BLOCK_TYPES`
- `src/lib/cms/blocks/registry.ts` — six new definitions + `table` field kind + `mono` on textarea
- `src/lib/cms/blocks/sanitizeBlocks.ts` — a branch per new block
- `src/components/cms/BlockRenderer.tsx` — a case per new block
- `src/components/cms/BlockRenderer.test.tsx` — extend coverage
- `src/app/admin/cms/fields/Fields.tsx` — `table` kind, `mono` textarea
- `src/lib/db/cms.ts` — new page fields on `CmsPage` / `UpsertPageInput`
- `src/app/admin/cms/actions.ts` — new fields + server-side SEO enforcement
- `src/app/admin/cms/PageForm.tsx` — new field inputs + `<SeoPanel>`
- `src/app/[slug]/page.tsx` — Article JSON-LD, canonical, noindex
- `src/app/sitemap.ts` — skip `noindex`, `lastmod` from `updated_at`
- `src/lib/supabase/database.types.ts` — regenerate

---

## Task 1: `quickAnswer` block

The direct-answer paragraph immediately after the `<h1>`. This is what search engines and AI answer engines quote, so it must be one real `<p>` of prose — never a tagline split across spans.

**Files:**
- Modify: `src/lib/cms/blocks/types.ts`, `src/lib/cms/blocks/registry.ts`, `src/lib/cms/blocks/sanitizeBlocks.ts`, `src/components/cms/BlockRenderer.tsx`, `src/components/cms/BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/QuickAnswer.tsx`

**Interfaces:**
- Produces: `QuickAnswerBlock = { id: BlockId; type: "quickAnswer"; text: string }`; component `QuickAnswer({ block }: { block: QuickAnswerBlock })`

- [x] **Step 1: Write the failing test**

Append to `src/components/cms/BlockRenderer.test.tsx`:

```tsx
it("renders quickAnswer as a single real paragraph", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "qa1",
          type: "quickAnswer",
          text: "Indoor pickup soccer in Denver runs year-round, most nights from 6pm.",
        },
      ]}
    />,
  );
  const paras = container.querySelectorAll("p");
  expect(paras).toHaveLength(1);
  expect(paras[0].textContent).toContain("year-round");
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — TypeScript rejects `"quickAnswer"` as a block type.

- [x] **Step 3: Add the type**

In `src/lib/cms/blocks/types.ts`, add above the `Block` union:

```ts
/** The direct answer, in prose, that search and AI engines quote verbatim. */
export type QuickAnswerBlock = { id: BlockId; type: "quickAnswer"; text: string };
```

Add `| QuickAnswerBlock` to the `Block` union and `"quickAnswer",` to `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/QuickAnswer.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import type { QuickAnswerBlock } from "@/lib/cms/blocks/types";

/**
 * The direct answer to the page's question, in plain prose, sitting immediately
 * under the h1. Search engines and AI answers quote this paragraph, so it stays
 * one real <p> — never a tagline split across spans.
 */
export function QuickAnswer({ block }: { block: QuickAnswerBlock }) {
  if (!block.text.trim()) return null;

  return (
    <Section spacing="sm">
      <div className="mx-auto max-w-3xl rounded-card border border-brand/20 bg-brand/[0.06] p-5">
        <p className="text-lg leading-relaxed">{block.text}</p>
      </div>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

In `src/components/cms/BlockRenderer.tsx`, import `QuickAnswer` and add to `BlockSwitch`:

```tsx
    case "quickAnswer":
      return <QuickAnswer block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

In `sanitizeBlock`'s switch in `src/lib/cms/blocks/sanitizeBlocks.ts`:

```ts
    case "quickAnswer": {
      const answer = text(rec.text, MAX_LONG);
      // An empty callout is a visual dead band and an extraction miss.
      if (!answer) return null;
      return { id: id(rec), type: "quickAnswer", text: answer };
    }
```

- [x] **Step 7: Add the registry entry**

In `BLOCK_REGISTRY` in `src/lib/cms/blocks/registry.ts` (import `QuickAnswerBlock` from `./types`):

```ts
  quickAnswer: {
    label: "Quick answer",
    blurb: "The one-paragraph answer search engines quote. Put it first.",
    defaults: (): QuickAnswerBlock => ({ id: newBlockId(), type: "quickAnswer", text: "" }),
    fields: [
      {
        key: "text",
        kind: "textarea",
        label: "The answer, in one or two plain sentences",
        rows: 3,
        placeholder: "Indoor pickup soccer in Denver runs year-round, most nights from 6pm.",
      },
    ],
    summary: (b) => preview((b as QuickAnswerBlock).text, "No answer yet"),
  },
```

Add `"quickAnswer"` **first** in the `BLOCK_MENU` array — it belongs at the top of a page and the menu order should say so.

- [x] **Step 8: Run tests**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/lib/cms/blocks src/components/cms
git commit -m "SEO blocks 1: quickAnswer — the direct-answer paragraph"
```

---

## Task 2: `table` field kind + `dataTable` block

Tabular data must be a real table. A card grid or a stack of divs is unextractable, and restacking columns on mobile destroys the row relationship — so this scrolls horizontally instead.

**Files:**
- Modify: `src/lib/cms/blocks/types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`, `src/app/admin/cms/fields/Fields.tsx`
- Create: `src/components/cms/blocks/DataTable.tsx`, `src/app/admin/cms/fields/TableField.tsx`

**Interfaces:**
- Consumes: `FieldDescriptor` from Task 1's registry
- Produces: `DataTableBlock = { id; type: "dataTable"; caption?: string; columns: string[]; rows: string[][] }`; `FieldDescriptor` gains `{ key; kind: "table"; label: string }`

- [x] **Step 1: Write the failing test**

Append to `src/components/cms/BlockRenderer.test.tsx`:

```tsx
it("renders dataTable as a real table, not a card grid", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "dt1",
          type: "dataTable",
          caption: "Denver indoor fields",
          columns: ["Venue", "Nights", "Price"],
          rows: [
            ["Wide World of Sports", "Mon–Thu", "$12"],
            ["Ascent Indoor", "Tue, Fri", "$15"],
          ],
        },
      ]}
    />,
  );
  expect(container.querySelector("table")).toBeTruthy();
  expect(container.querySelectorAll("thead th")).toHaveLength(3);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  expect(container.querySelector("caption")?.textContent).toBe("Denver indoor fields");
  // The row relationship must survive on mobile: scroll, never restack.
  expect(container.querySelector(".overflow-x-auto")).toBeTruthy();
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — `"dataTable"` is not a block type.

- [x] **Step 3: Add the type**

In `src/lib/cms/blocks/types.ts`:

```ts
/** Rows and columns of real data. Always renders as a real <table>. */
export type DataTableBlock = {
  id: BlockId;
  type: "dataTable";
  caption?: string;
  columns: string[];
  /** Row-major; each row is padded/truncated to `columns.length` on save. */
  rows: string[][];
};
```

Add to the `Block` union and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/DataTable.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import type { DataTableBlock } from "@/lib/cms/blocks/types";

/**
 * A real table — <thead>/<tbody>, one <th> per column. Card grids and
 * definition-list divs read fine to a human and are invisible to an extractor,
 * so data always lands here. On phones the table scrolls sideways rather than
 * restacking, because restacking severs the row relationship.
 */
export function DataTable({ block }: { block: DataTableBlock }) {
  if (block.columns.length === 0 || block.rows.length === 0) return null;

  return (
    <Section>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
          {block.caption && (
            <caption className="pb-3 text-left text-sm text-muted">{block.caption}</caption>
          )}
          <thead>
            <tr className="border-b border-border">
              {block.columns.map((col, i) => (
                <th key={`${col}-${i}`} scope="col" className="px-3 py-2 font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r} className="border-b border-border/60">
                {row.map((cell, c) => (
                  <td key={c} className="px-3 py-2 align-top text-muted">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

In `BlockRenderer.tsx`, import `DataTable` and add:

```tsx
    case "dataTable":
      return <DataTable block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

In `sanitizeBlocks.ts`:

```ts
    case "dataTable": {
      const columns = (Array.isArray(rec.columns) ? rec.columns : [])
        .slice(0, 8)
        .map((c) => text(c, 80))
        .filter(Boolean);
      if (columns.length === 0) return null;
      const rows = (Array.isArray(rec.rows) ? rec.rows : [])
        .slice(0, MAX_ITEMS)
        .map((row) =>
          // Ragged rows would shift every cell under the wrong header.
          Array.from({ length: columns.length }, (_, i) =>
            text(Array.isArray(row) ? row[i] : "", MAX_SHORT),
          ),
        )
        .filter((row) => row.some((cell) => cell !== ""));
      if (rows.length === 0) return null;
      return {
        id: id(rec),
        type: "dataTable",
        columns,
        rows,
        ...(text(rec.caption) ? { caption: text(rec.caption) } : {}),
      };
    }
```

- [x] **Step 7: Add the `table` field kind**

In `registry.ts`, add to the `FieldDescriptor` union:

```ts
  | { key: string; kind: "table"; label: string }
```

And add `mono?: boolean` to the `textarea` member (used in Task 11):

```ts
  | { key: string; kind: "textarea"; label: string; placeholder?: string; rows?: number; mono?: boolean }
```

- [x] **Step 8: Build the table editor**

Create `src/app/admin/cms/fields/TableField.tsx`:

```tsx
"use client";

import { Button } from "@/components/ui/Button";

const cellCls =
  "w-full rounded-md border border-border bg-background/60 px-2 py-1.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

/**
 * Grid editor for a dataTable block. Columns and rows are edited in place; the
 * shape stays rectangular here so the renderer never has to reason about ragged
 * rows.
 */
export function TableField({
  label,
  columns,
  rows,
  onChange,
}: {
  label: string;
  columns: string[];
  rows: string[][];
  onChange: (next: { columns: string[]; rows: string[][] }) => void;
}) {
  const setColumn = (i: number, value: string) => {
    const next = [...columns];
    next[i] = value;
    onChange({ columns: next, rows });
  };

  const setCell = (r: number, c: number, value: string) => {
    const next = rows.map((row) => [...row]);
    next[r][c] = value;
    onChange({ columns, rows: next });
  };

  const addColumn = () =>
    onChange({ columns: [...columns, ""], rows: rows.map((row) => [...row, ""]) });

  const removeColumn = (i: number) =>
    onChange({
      columns: columns.filter((_, x) => x !== i),
      rows: rows.map((row) => row.filter((_, x) => x !== i)),
    });

  const addRow = () => onChange({ columns, rows: [...rows, columns.map(() => "")] });

  const removeRow = (r: number) => onChange({ columns, rows: rows.filter((_, x) => x !== r) });

  return (
    <div>
      <span className="block text-xs font-medium text-muted">{label}</span>
      <div className="mt-1 overflow-x-auto rounded-card border border-border p-2">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {columns.map((col, i) => (
                <th key={i} className="p-1 align-bottom">
                  <input
                    value={col}
                    onChange={(e) => setColumn(i, e.target.value)}
                    placeholder={`Column ${i + 1}`}
                    className={`${cellCls} font-semibold`}
                  />
                  <button
                    type="button"
                    onClick={() => removeColumn(i)}
                    className="mt-1 text-xs text-muted hover:text-red-700"
                  >
                    Remove column
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className="p-1">
                    <input
                      value={cell}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      className={cellCls}
                    />
                  </td>
                ))}
                <td className="p-1">
                  <button
                    type="button"
                    onClick={() => removeRow(r)}
                    className="text-xs text-muted hover:text-red-700"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={addColumn}>
          Add column
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={addRow}>
          Add row
        </Button>
      </div>
    </div>
  );
}
```

- [x] **Step 9: Wire the field kind into `Fields.tsx`**

In `src/app/admin/cms/fields/Fields.tsx`, import `TableField` and add a branch to the field-kind switch. `dataTable` is the only block using it, so it reads `columns`/`rows` off the block and writes both back together:

```tsx
    case "table":
      return (
        <TableField
          label={field.label}
          columns={(block as DataTableBlock).columns ?? []}
          rows={(block as DataTableBlock).rows ?? []}
          onChange={(next) => onChange({ ...block, ...next })}
        />
      );
```

Import `DataTableBlock` from `@/lib/cms/blocks/types`. Match the surrounding branches' prop names — if the existing switch passes an `update(key, value)` callback rather than a whole-block `onChange`, call it twice (`update("columns", …)`, `update("rows", …)`) instead.

- [x] **Step 10: Add the registry entry**

```ts
  dataTable: {
    label: "Table",
    blurb: "Rows and columns of real data — prices, times, comparisons.",
    defaults: (): DataTableBlock => ({
      id: newBlockId(),
      type: "dataTable",
      caption: "",
      columns: ["", "", ""],
      rows: [["", "", ""]],
    }),
    fields: [
      { key: "caption", kind: "text", label: "Caption (optional)" },
      { key: "columns", kind: "table", label: "Table" },
    ],
    summary: (b) => {
      const t = b as DataTableBlock;
      return `${t.rows.length} row${t.rows.length === 1 ? "" : "s"} · ${t.columns.length} columns`;
    },
  },
```

Add `"dataTable"` to `BLOCK_MENU`.

- [x] **Step 11: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 12: Commit**

```bash
git add src/lib/cms/blocks src/components/cms src/app/admin/cms/fields
git commit -m "SEO blocks 2: dataTable + table field kind"
```

**As built (`d8d7295`)** — three deviations from the steps above, all deliberate:

- The sanitiser does **not** drop blank column headings. Filtering them while rows
  are squared off by index slides every later cell one column left, under the
  wrong header. Headings are cleaned, never removed; `MAX_COLUMNS = 8` caps them.
- Emptiness is not decided in `sanitizeBlocks.ts`. This codebase keeps
  renderability in `validate.ts::blockProblems` so the editor and the save path
  can't drift — `dataTable` got a branch there ("has at least one column
  heading", "has at least one row with something in it") plus cases in
  `validate.test.ts`, which has a test asserting every block type is covered.
- `FieldControl` gained optional `block` + `onPatch` props rather than a
  whole-block `onChange`. `table` is the only kind that writes two keys, and it
  writes them in one patch (`BlockEditor.setFields`) so no render sees rows
  squared to the previous column count. `onPatch` is block-level only — repeatable
  list items don't pass it, and a table inside a list has no meaning.
  `TableField.test.tsx` covers add/remove column, add row, and cell editing.

---

## Task 3: `steps` block

Ordered content must be a real `<ol>` — that is what HowTo extraction keys on.

**Files:**
- Modify: `types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/Steps.tsx`

**Interfaces:**
- Produces: `StepsBlock = { id; type: "steps"; heading?: string; items: { title: string; text: string }[] }`

- [x] **Step 1: Write the failing test**

```tsx
it("renders steps as a real ordered list", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "s1",
          type: "steps",
          heading: "How to join a game",
          items: [
            { title: "Download kickr", text: "It's free on iPhone." },
            { title: "Pick a game", text: "Every listed game already has enough players." },
          ],
        },
      ]}
    />,
  );
  expect(container.querySelector("ol")).toBeTruthy();
  expect(container.querySelectorAll("ol > li")).toHaveLength(2);
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — unknown block type.

- [x] **Step 3: Add the type**

```ts
/** A numbered procedure. Always a real <ol>. */
export type StepsBlock = {
  id: BlockId;
  type: "steps";
  heading?: string;
  items: { title: string; text: string }[];
};
```

Add to `Block` and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/Steps.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import type { StepsBlock } from "@/lib/cms/blocks/types";

/** A numbered procedure — a real <ol>, which is what HowTo extraction reads. */
export function Steps({ block }: { block: StepsBlock }) {
  if (block.items.length === 0) return null;

  return (
    <Section>
      <div className="mx-auto max-w-3xl">
        {block.heading && (
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{block.heading}</h2>
        )}
        <ol className={`list-decimal space-y-5 pl-6 ${block.heading ? "mt-8" : ""}`}>
          {block.items.map((item, i) => (
            <li key={`${item.title}-${i}`} className="pl-1">
              <h3 className="text-lg font-semibold">{item.title}</h3>
              {item.text && <p className="mt-1 leading-relaxed text-muted">{item.text}</p>}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

```tsx
    case "steps":
      return <Steps block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

```ts
    case "steps": {
      const items = listOf(rec.items)
        .map((item) => ({ title: text(item.title, 120), text: text(item.text, MAX_LONG) }))
        .filter((item) => !!item.title);
      if (items.length === 0) return null;
      return {
        id: id(rec),
        type: "steps",
        items,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
    }
```

- [x] **Step 7: Add the registry entry**

```ts
  steps: {
    label: "Steps",
    blurb: "A numbered how-to. Renders as a real ordered list.",
    defaults: (): StepsBlock => ({
      id: newBlockId(),
      type: "steps",
      heading: "",
      items: [{ title: "", text: "" }],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "items",
        kind: "list",
        label: "Steps",
        addLabel: "Add step",
        newItem: () => ({ title: "", text: "" }),
        itemFields: [
          { key: "title", kind: "text", label: "Step title" },
          { key: "text", kind: "textarea", label: "Detail", rows: 2 },
        ],
      },
    ],
    summary: (b) => {
      const n = (b as StepsBlock).items.length;
      return `${n} step${n === 1 ? "" : "s"}`;
    },
  },
```

Add `"steps"` to `BLOCK_MENU`.

- [x] **Step 8: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/lib/cms/blocks src/components/cms
git commit -m "SEO blocks 3: steps"
```

---

## Task 4: `statCallout` block

**Files:**
- Modify: `types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/StatCallout.tsx`

**Interfaces:**
- Consumes: `safeHref` (already exported from `sanitizeBlocks.ts`)
- Produces: `StatCalloutBlock = { id; type: "statCallout"; value: string; label: string; sourceName?: string; sourceUrl?: string }`

- [x] **Step 1: Write the failing test**

```tsx
it("renders statCallout as a figure with its citation", () => {
  const { container, getByText } = render(
    <BlockRenderer
      blocks={[
        {
          id: "st1",
          type: "statCallout",
          value: "68%",
          label: "of Denver pickup games are cancelled for low turnout",
          sourceName: "kickr survey, 2026",
          sourceUrl: "https://getkickr.com/research",
        },
      ]}
    />,
  );
  expect(container.querySelector("figure")).toBeTruthy();
  expect(container.querySelector("figcaption")).toBeTruthy();
  expect(getByText("68%")).toBeTruthy();
  expect(container.querySelector('a[href="https://getkickr.com/research"]')).toBeTruthy();
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — unknown block type.

- [x] **Step 3: Add the type**

```ts
/** A single sourced number. Attribution is visible, not just in the markup. */
export type StatCalloutBlock = {
  id: BlockId;
  type: "statCallout";
  value: string;
  label: string;
  sourceName?: string;
  sourceUrl?: string;
};
```

Add to `Block` and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/StatCallout.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import type { StatCalloutBlock } from "@/lib/cms/blocks/types";

/**
 * One sourced number, big. A stat without a visible citation is a claim, so the
 * source renders as real anchor text when it's present.
 */
export function StatCallout({ block }: { block: StatCalloutBlock }) {
  if (!block.value.trim()) return null;

  return (
    <Section spacing="sm">
      <figure className="mx-auto max-w-3xl rounded-card border border-border bg-card p-6 text-center">
        <p className="text-4xl font-bold tracking-tight text-brand sm:text-5xl">{block.value}</p>
        <figcaption className="mt-3 leading-relaxed text-muted">
          {block.label}
          {block.sourceName && (
            <span className="mt-2 block text-sm text-secondary">
              Source:{" "}
              {block.sourceUrl ? (
                <a
                  href={block.sourceUrl}
                  className="text-brand underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  {block.sourceName}
                </a>
              ) : (
                block.sourceName
              )}
            </span>
          )}
        </figcaption>
      </figure>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

```tsx
    case "statCallout":
      return <StatCallout block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

```ts
    case "statCallout": {
      const value = text(rec.value, 40);
      const label = text(rec.label, MAX_LONG);
      if (!value || !label) return null;
      const sourceName = text(rec.sourceName, 120);
      const sourceUrl = safeHref(rec.sourceUrl);
      return {
        id: id(rec),
        type: "statCallout",
        value,
        label,
        ...(sourceName ? { sourceName } : {}),
        // A source URL with no name has nothing to hang the anchor text on.
        ...(sourceName && sourceUrl ? { sourceUrl } : {}),
      };
    }
```

- [x] **Step 7: Add the registry entry**

```ts
  statCallout: {
    label: "Stat",
    blurb: "One big number with its source.",
    defaults: (): StatCalloutBlock => ({
      id: newBlockId(),
      type: "statCallout",
      value: "",
      label: "",
      sourceName: "",
      sourceUrl: "",
    }),
    fields: [
      { key: "value", kind: "text", label: "The number", placeholder: "68%" },
      { key: "label", kind: "textarea", label: "What it means", rows: 2 },
      { key: "sourceName", kind: "text", label: "Source name (optional)" },
      { key: "sourceUrl", kind: "text", label: "Source link (optional)", placeholder: "https://…" },
    ],
    summary: (b) => preview((b as StatCalloutBlock).value, "No number yet"),
  },
```

Add `"statCallout"` to `BLOCK_MENU`.

- [x] **Step 8: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/lib/cms/blocks src/components/cms
git commit -m "SEO blocks 4: statCallout"
```

---

## Task 5: `relatedLinks` block

Internal linking with descriptive anchor text — the "More guides" grid every archetype ends with.

**Files:**
- Modify: `types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/RelatedLinks.tsx`

**Interfaces:**
- Produces: `RelatedLinksBlock = { id; type: "relatedLinks"; heading?: string; links: { label: string; href: string }[] }`

- [x] **Step 1: Write the failing test**

```tsx
it("renders relatedLinks as a labelled nav of real anchors", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "rl1",
          type: "relatedLinks",
          heading: "More guides",
          links: [
            { label: "Best indoor soccer in Denver", href: "/best-indoor-soccer-denver" },
            { label: "What indoor soccer costs", href: "/indoor-soccer-cost" },
          ],
        },
      ]}
    />,
  );
  const nav = container.querySelector("nav");
  expect(nav).toBeTruthy();
  expect(nav?.getAttribute("aria-label")).toBeTruthy();
  expect(container.querySelectorAll("nav a")).toHaveLength(2);
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — unknown block type.

- [x] **Step 3: Add the type**

```ts
/** Internal links out to related pages, with descriptive anchor text. */
export type RelatedLinksBlock = {
  id: BlockId;
  type: "relatedLinks";
  heading?: string;
  links: { label: string; href: string }[];
};
```

Add to `Block` and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/RelatedLinks.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import type { RelatedLinksBlock } from "@/lib/cms/blocks/types";

/**
 * Links out to related pages. A real <nav> with real anchor text — "read more"
 * tells a crawler nothing, so the label carries the destination's subject.
 */
export function RelatedLinks({ block }: { block: RelatedLinksBlock }) {
  if (block.links.length === 0) return null;
  const heading = block.heading?.trim() || "More guides";

  return (
    <Section>
      <nav aria-label={heading}>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {block.links.map((link, i) => (
            <li key={`${link.href}-${i}`}>
              <a href={link.href} className="block">
                <Card>
                  <span className="font-semibold text-brand">{link.label}</span>
                </Card>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

```tsx
    case "relatedLinks":
      return <RelatedLinks block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

```ts
    case "relatedLinks": {
      const links = listOf(rec.links)
        .map((link) => ({ label: text(link.label, 120), href: safeHref(link.href) }))
        .filter((link): link is { label: string; href: string } => !!link.label && !!link.href);
      if (links.length === 0) return null;
      return {
        id: id(rec),
        type: "relatedLinks",
        links,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
    }
```

- [x] **Step 7: Add the registry entry**

```ts
  relatedLinks: {
    label: "Related links",
    blurb: "Send readers to your other guides.",
    defaults: (): RelatedLinksBlock => ({
      id: newBlockId(),
      type: "relatedLinks",
      heading: "More guides",
      links: [{ label: "", href: "" }],
    }),
    fields: [
      { key: "heading", kind: "text", label: "Heading (optional)" },
      {
        key: "links",
        kind: "list",
        label: "Links",
        addLabel: "Add link",
        newItem: () => ({ label: "", href: "" }),
        itemFields: [
          {
            key: "label",
            kind: "text",
            label: "Link text",
            help: "Describe the destination — never “read more”.",
          },
          { key: "href", kind: "text", label: "Links to", placeholder: "/how-it-works" },
        ],
      },
    ],
    summary: (b) => {
      const n = (b as RelatedLinksBlock).links.length;
      return `${n} link${n === 1 ? "" : "s"}`;
    },
  },
```

Add `"relatedLinks"` to `BLOCK_MENU`.

- [x] **Step 8: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/lib/cms/blocks src/components/cms
git commit -m "SEO blocks 5: relatedLinks"
```

---

## Task 6: `prosCons` block

**Files:**
- Modify: `types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/ProsCons.tsx`

**Interfaces:**
- Produces: `ProsConsBlock = { id; type: "prosCons"; prosHeading?: string; pros: string[]; consHeading?: string; cons: string[] }`

- [x] **Step 1: Write the failing test**

```tsx
it("renders prosCons as two real lists", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "pc1",
          type: "prosCons",
          prosHeading: "Indoor",
          pros: ["Runs year-round", "Never rained off"],
          consHeading: "Outdoor",
          cons: ["Free", "Bigger pitch"],
        },
      ]}
    />,
  );
  expect(container.querySelectorAll("ul")).toHaveLength(2);
  expect(container.querySelectorAll("li")).toHaveLength(4);
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — unknown block type.

- [x] **Step 3: Add the type**

```ts
/** Two columns of bullets — the comparison archetype's core. */
export type ProsConsBlock = {
  id: BlockId;
  type: "prosCons";
  prosHeading?: string;
  pros: string[];
  consHeading?: string;
  cons: string[];
};
```

Add to `Block` and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/ProsCons.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import type { ProsConsBlock } from "@/lib/cms/blocks/types";

function Column({ heading, items }: { heading: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <h3 className="text-lg font-semibold">{heading}</h3>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        {items.map((item, i) => (
          <li key={`${item}-${i}`}>{item}</li>
        ))}
      </ul>
    </Card>
  );
}

/** Side-by-side bullets. Stacks on phones; each side stays a real list. */
export function ProsCons({ block }: { block: ProsConsBlock }) {
  if (block.pros.length === 0 && block.cons.length === 0) return null;

  return (
    <Section>
      <div className="grid gap-5 sm:grid-cols-2">
        <Column heading={block.prosHeading?.trim() || "Pros"} items={block.pros} />
        <Column heading={block.consHeading?.trim() || "Cons"} items={block.cons} />
      </div>
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

```tsx
    case "prosCons":
      return <ProsCons block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

The list items are bare strings here, so `listOf` (which expects objects) does not apply:

```ts
    case "prosCons": {
      const bullets = (value: unknown): string[] =>
        (Array.isArray(value) ? value : [])
          .slice(0, MAX_ITEMS)
          .map((v) => text(v, MAX_SHORT))
          .filter(Boolean);
      const pros = bullets(rec.pros);
      const cons = bullets(rec.cons);
      if (pros.length === 0 && cons.length === 0) return null;
      return {
        id: id(rec),
        type: "prosCons",
        pros,
        cons,
        ...(text(rec.prosHeading, 80) ? { prosHeading: text(rec.prosHeading, 80) } : {}),
        ...(text(rec.consHeading, 80) ? { consHeading: text(rec.consHeading, 80) } : {}),
      };
    }
```

- [x] **Step 7: Add the registry entry**

The existing `list` field kind stores objects, so each bullet is stored as `{ value }` — **no**: to keep the stored shape a plain `string[]` as the type declares, this block needs its list rendered from string arrays. Use two `list` fields whose `newItem` returns `{ value: "" }` **and** map them in the editor, or simplest and consistent with the type: use two `textarea` fields, one bullet per line.

Take the textarea route — fewer moving parts, and it matches how an author actually drafts a pros/cons list:

```ts
  prosCons: {
    label: "Pros and cons",
    blurb: "Two columns of bullets, for comparison posts.",
    defaults: (): ProsConsBlock => ({
      id: newBlockId(),
      type: "prosCons",
      prosHeading: "Pros",
      pros: [],
      consHeading: "Cons",
      cons: [],
    }),
    fields: [
      { key: "prosHeading", kind: "text", label: "Left heading" },
      { key: "pros", kind: "textarea", label: "Left bullets — one per line", rows: 4 },
      { key: "consHeading", kind: "text", label: "Right heading" },
      { key: "cons", kind: "textarea", label: "Right bullets — one per line", rows: 4 },
    ],
    summary: (b) => {
      const pc = b as ProsConsBlock;
      return `${pc.pros.length} vs ${pc.cons.length} points`;
    },
  },
```

- [x] **Step 8: Teach `Fields.tsx` the line-array textarea**

The `pros`/`cons` values are `string[]` but the textarea edits a string. In `Fields.tsx`'s `textarea` branch, when the current block value is an array, join with `\n` for display and split on change:

```tsx
// prosCons stores bullets as string[]; the textarea edits them one per line.
const raw = (block as Record<string, unknown>)[field.key];
const displayValue = Array.isArray(raw) ? raw.join("\n") : ((raw as string) ?? "");
const commit = (next: string) =>
  update(field.key, Array.isArray(raw) ? next.split("\n").filter((l) => l.trim()) : next);
```

Wire `displayValue` to the textarea's `value` and `commit` to its `onChange`. Add `className="font-mono"` when `field.mono` is set (used in Task 11).

- [x] **Step 9: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 10: Commit**

```bash
git add src/lib/cms/blocks src/components/cms src/app/admin/cms/fields
git commit -m "SEO blocks 6: prosCons"
```

**As built (`809f500`, `d20a0bd`, `1ee558f`, `177e79a`)** — Tasks 3–6 follow the
steps above with two consistent adjustments:

- Emptiness lives in `validate.ts::blockProblems`, not in the sanitiser (see the
  Task 2 note). Each block got a branch there plus cases in `validate.test.ts`.
- The line-array textarea keeps blank lines while typing and lets the sanitiser
  drop them on save. Filtering inside `onChange`, as Task 6 Step 8 had it, eats
  the newline the instant it's pressed. `ProsCons` filters blanks at render too,
  so the editor preview matches the published page.

---

## Task 7: Migration — page-level SEO fields

**Files:**
- Create: `supabase/pending/20260726000000_cms_seo_layer.sql`
- Modify: `src/lib/supabase/database.types.ts`

**Interfaces:**
- Produces: `cms_pages` columns `page_type`, `author_name`, `canonical_url`, `noindex`, `is_template`, `template_label`; `upsert_cms_page` gains matching parameters; `get_cms_page` / `list_all_cms_pages` return them; `list_published_cms_pages` returns `noindex`.

- [x] **Step 1: Write the migration**

Create `supabase/pending/20260726000000_cms_seo_layer.sql`:

```sql
-- Page-level SEO fields for the CMS content layer.
-- Applies to kickr-test first; prod promotion happens with the other two
-- pending CMS migrations (see the spec's Stage I).

alter table public.cms_pages
  add column if not exists page_type      text    not null default 'page',
  add column if not exists author_name    text,
  add column if not exists canonical_url  text,
  add column if not exists noindex        boolean not null default false,
  add column if not exists is_template    boolean not null default false,
  add column if not exists template_label text;

alter table public.cms_pages
  drop constraint if exists cms_pages_page_type_check;
alter table public.cms_pages
  add constraint cms_pages_page_type_check check (page_type in ('page', 'article'));
```

Then replace `upsert_cms_page` with the same body as the base migration plus the new columns, keeping the `is_portal_operator()` gate and grants **identical** to `20260725070000_cms_pages.sql`. Read that file and mirror it exactly — do not invent a new gating pattern. Do the same for `get_cms_page` and `list_all_cms_pages` (return the new columns) and `list_published_cms_pages` (add `noindex`).

- [x] **Step 2: Apply to kickr-test**

Apply via the Supabase MCP `apply_migration` against project `drcysaebqkelijbpxtln`. **Never** apply to prod (`xrduhifwueagtlwibhme`) — Stage I handles promotion.

- [x] **Step 3: Verify the columns landed**

Run a `list_tables` or `execute_sql` check against kickr-test:

```sql
select column_name, data_type, column_default
from information_schema.columns
where table_name = 'cms_pages' order by ordinal_position;
```

Expected: the six new columns present with the defaults above.

- [x] **Step 4: Regenerate types**

Run the Supabase MCP `generate_typescript_types` against kickr-test and update `src/lib/supabase/database.types.ts`. Confirm `cms_pages` Row/Insert/Update carry the new columns and the RPC signatures match.

- [x] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (nothing consumes the new fields yet).

- [x] **Step 6: Commit**

```bash
git add supabase/pending/20260726000000_cms_seo_layer.sql src/lib/supabase/database.types.ts
git commit -m "CMS SEO layer 1: page-level SEO columns on kickr-test"
```

---

## Task 8: Data layer + action wiring for the new page fields

**Files:**
- Modify: `src/lib/db/cms.ts`, `src/app/admin/cms/actions.ts`, `src/app/admin/cms/PageForm.tsx`

**Interfaces:**
- Consumes: Task 7's columns
- Produces: `CmsPage` gains `pageType: "page" | "article"`, `authorName: string | null`, `canonicalUrl: string | null`, `noindex: boolean`, `isTemplate: boolean`, `templateLabel: string | null`; `UpsertPageInput` gains the same (non-null, defaulted).

- [x] **Step 1: Extend the types in `src/lib/db/cms.ts`**

```ts
export type CmsPageType = "page" | "article";
```

Add to `CmsPage`:

```ts
  /** 'article' unlocks Article JSON-LD; 'page' is a plain standalone page. */
  pageType: CmsPageType;
  authorName: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
  isTemplate: boolean;
  templateLabel: string | null;
```

Add to `UpsertPageInput`:

```ts
  pageType: CmsPageType;
  authorName: string;
  canonicalUrl: string;
  noindex: boolean;
  isTemplate: boolean;
  templateLabel: string;
```

- [x] **Step 2: Map them in `getPage`**

In the `getPage` return object:

```ts
    pageType: (r.page_type === "article" ? "article" : "page") as CmsPageType,
    authorName: r.author_name,
    canonicalUrl: r.canonical_url,
    noindex: r.noindex,
    isTemplate: r.is_template,
    templateLabel: r.template_label,
```

- [x] **Step 3: Pass them in `upsertPage`**

```ts
    p_page_type: input.pageType,
    p_author_name: input.authorName,
    p_canonical_url: input.canonicalUrl,
    p_noindex: input.noindex,
    p_is_template: input.isTemplate,
    p_template_label: input.templateLabel,
```

- [x] **Step 4: Read them in the action**

In `savePageAction` in `src/app/admin/cms/actions.ts`, after the existing field reads:

```ts
  const pageType = formData.get("pageType") === "article" ? "article" : "page";
  const authorName = String(formData.get("authorName") ?? "");
  const canonicalUrl = String(formData.get("canonicalUrl") ?? "");
  const noindex = formData.get("noindex") === "on";
  const isTemplate = formData.get("isTemplate") === "on";
  const templateLabel = String(formData.get("templateLabel") ?? "");
```

And pass them into the `upsertPage` call.

- [x] **Step 5: Add the inputs to `PageForm.tsx`**

Inside the existing `<form>`, after the social-share-image field:

```tsx
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-muted">Page type</label>
            <select
              name="pageType"
              defaultValue={page?.pageType ?? "page"}
              className={`${inputCls} mt-1`}
            >
              <option value="page">Standalone page</option>
              <option value="article">Article — adds author and dates to search results</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted">Author (articles only)</label>
            <input name="authorName" defaultValue={page?.authorName ?? ""} className={`${inputCls} mt-1`} />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Canonical URL — only if this page duplicates another
          </label>
          <input
            name="canonicalUrl"
            defaultValue={page?.canonicalUrl ?? ""}
            placeholder="https://getkickr.com/…"
            className={`${inputCls} mt-1`}
          />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="noindex" defaultChecked={page?.noindex ?? false} />
          Hide from search engines (also removes it from the sitemap)
        </label>
```

- [x] **Step 6: Typecheck and test**

Run: `npx tsc --noEmit && npx vitest run`
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add src/lib/db/cms.ts src/app/admin/cms
git commit -m "CMS SEO layer 2: page SEO fields through the data layer and form"
```

---

## Task 9: Article JSON-LD, canonical, noindex, sitemap `lastmod`

**Files:**
- Modify: `src/app/[slug]/page.tsx`, `src/app/sitemap.ts`

**Interfaces:**
- Consumes: Task 8's `CmsPage` fields; existing `graph`, `breadcrumbListNode`, `faqPageNode`, `WEBSITE_ID`, `ORG_ID`, `absoluteUrl` from `@/lib/seo/*`

- [x] **Step 1: Honour canonical and noindex in `generateMetadata`**

In `src/app/[slug]/page.tsx`, replace the `alternates` line and add `robots`:

```ts
    alternates: { canonical: page.canonicalUrl ?? path },
    ...(page.noindex ? { robots: { index: false, follow: false } } : {}),
```

- [x] **Step 2: Add the Article node**

In the page component, after the existing `webPage` const:

```tsx
  // Article schema is a claim about authorship and dates — only make it when the
  // operator has actually marked this as an article.
  const article: JsonLdNode | null =
    page.pageType === "article"
      ? {
          "@type": "Article",
          "@id": `${absoluteUrl(path)}#article`,
          headline: page.title,
          url: absoluteUrl(path),
          dateModified: page.updatedAt,
          ...(page.publishedAt ? { datePublished: page.publishedAt } : {}),
          ...(page.metaDescription ? { description: page.metaDescription } : {}),
          ...(page.authorName ? { author: { "@type": "Person", name: page.authorName } } : {}),
          ...(page.ogImageUrl ? { image: page.ogImageUrl } : {}),
          isPartOf: { "@id": WEBSITE_ID },
          publisher: { "@id": ORG_ID },
        }
      : null;
```

Add it to the graph:

```tsx
        data={graph(
          webPage,
          breadcrumbListNode(path, crumbs),
          ...(article ? [article] : []),
          ...(faqs.length > 0 ? [faqPageNode(path, faqs)] : []),
        )}
```

- [x] **Step 3: Exclude noindex pages from the sitemap**

`listPublishedPages` must carry `noindex` — add it to `CmsPageListItem` in `src/lib/db/cms.ts` (`noindex: boolean`) and map `noindex: r.noindex` in `listPublishedPages`. Then in `src/app/sitemap.ts`, filter the CMS pages:

```ts
  // A page the operator marked noindex must not be advertised in the sitemap —
  // that is a mixed signal to a crawler.
  .filter((p) => !p.noindex)
```

and use `lastModified: new Date(p.updatedAt)` for each entry.

- [x] **Step 4: Verify the build**

Run: `npm run build`
Expected: PASS — `/[slug]` and `/sitemap.xml` compile.

- [x] **Step 5: Run the full suite**

Run: `npx vitest run && npx tsc --noEmit && npm run lint`
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add src/app/\[slug\]/page.tsx src/app/sitemap.ts src/lib/db/cms.ts
git commit -m "CMS SEO layer 3: Article JSON-LD, canonical, noindex, sitemap lastmod"
```

**As built (`ef1080b`, `ed16c11`, `6e60ba7`)** — applied to kickr-test 2026-07-26,
prod untouched. Differences worth knowing:

- The six new `upsert_cms_page` parameters carry **defaults** instead of the old
  signature being dropped outright. One function means no caller can resolve to a
  stale arity, and the already-deployed 7-argument caller keeps working until the
  app deploys — with the SEO fields falling back to their defaults in that window,
  which `cmsPages.integration.test.ts` states explicitly.
- `list_all_cms_pages` also returns `page_type` / `is_template` / `template_label`,
  so the admin list can show them without a second read.
- `database.types.ts` was hand-edited rather than regenerated (the MCP generator
  returns the whole 1400-line file, and no `SUPABASE_ACCESS_TOKEN` is configured
  for the CLI). The hand-written types were checked against
  `pg_get_function_result` / `pg_get_function_identity_arguments` on kickr-test —
  signatures and grants match.
- `PageForm` round-trips `isTemplate` / `templateLabel` through hidden fields.
  They have no UI until Stage E, and an absent form field would un-mark a template
  on every save.
- OpenGraph `type` now follows `pageType` too — a standalone page claiming
  `article` was the same overclaim the Article node avoids.
- DB suite: `npx vitest run --project server tests/db/cmsPages.integration.test.ts`
  → 14 passed against kickr-test. `npm run build` passes.

---

## Task 10: `sanitizeCustomHtml` + `scopeCss`

Server-only. This is the safety layer the raw-HTML block depends on, so it is built and tested before the block exists.

**Files:**
- Create: `src/lib/cms/customHtml.ts`, `src/lib/cms/customHtml.test.ts`

**Interfaces:**
- Produces: `sanitizeCustomHtml(html: string): string`, `scopeCss(css: string, blockId: string): string`, `CSS_PROBLEM: string | null` via `cssProblem(css: string): string | null`

- [x] **Step 1: Write the failing tests**

Create `src/lib/cms/customHtml.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { sanitizeCustomHtml, scopeCss, cssProblem } from "./customHtml";

describe("sanitizeCustomHtml", () => {
  it("keeps legitimate structural markup", () => {
    const html = '<section class="grid"><h2>Fields</h2><table><tr><td>A</td></tr></table></section>';
    const out = sanitizeCustomHtml(html);
    expect(out).toContain("<section");
    expect(out).toContain('class="grid"');
    expect(out).toContain("<table>");
  });

  it("strips scripts, handlers and javascript: urls", () => {
    const html =
      '<div onclick="steal()"><script>evil()</script><a href="javascript:evil()">x</a></div>';
    const out = sanitizeCustomHtml(html);
    expect(out).not.toContain("script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript:");
  });

  it("drops iframes and forms", () => {
    const out = sanitizeCustomHtml('<iframe src="https://x.com"></iframe><form><input/></form>');
    expect(out).not.toContain("iframe");
    expect(out).not.toContain("<form");
  });
});

describe("scopeCss", () => {
  it("wraps author css so it cannot escape the block", () => {
    const out = scopeCss("h2 { color: red }", "abc");
    expect(out).toBe('@scope ([data-cms-html="abc"]) { h2 { color: red } }');
  });

  it("returns empty for empty input", () => {
    expect(scopeCss("   ", "abc")).toBe("");
  });
});

describe("cssProblem", () => {
  it("rejects @import", () => {
    expect(cssProblem('@import url("https://evil.com/x.css");')).toMatch(/@import/i);
  });

  it("rejects javascript: urls", () => {
    expect(cssProblem("a { background: url(javascript:alert(1)) }")).toBeTruthy();
  });

  it("accepts ordinary css", () => {
    expect(cssProblem(".hero { padding: 2rem }")).toBeNull();
  });
});
```

- [x] **Step 2: Run them and confirm they fail**

Run: `npx vitest run src/lib/cms/customHtml.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Implement**

Create `src/lib/cms/customHtml.ts`:

```ts
/*
 * The raw-HTML escape hatch's safety layer.
 *
 * The only author is the operator, so this is not a defence against untrusted
 * input — it is the backstop if that account is ever compromised, and the reason
 * a stray `h2 { }` can't repaint the whole site. Legitimate markup passes
 * through untouched.
 *
 * Server-only: pulls in sanitize-html. Never import from a client component.
 */
import sanitizeHtml from "sanitize-html";

/** Deliberately wide — this block exists so the operator can build anything. */
const ALLOWED_TAGS = [
  "section", "div", "article", "aside", "header", "footer", "figure", "figcaption",
  "h2", "h3", "h4", "h5", "h6", "p", "span", "strong", "em", "small", "br", "hr",
  "ul", "ol", "li", "dl", "dt", "dd", "blockquote", "pre", "code",
  "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
  "a", "img", "picture", "source", "time", "mark", "sup", "sub",
];

export function sanitizeCustomHtml(html: string): string {
  if (typeof html !== "string" || !html.trim()) return "";
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      "*": ["class", "id", "style", "aria-label", "aria-hidden", "role"],
      a: ["href", "target", "rel", "class", "id", "style"],
      img: ["src", "alt", "width", "height", "loading", "class", "id", "style"],
      source: ["srcset", "media", "type"],
      time: ["datetime"],
      th: ["scope", "colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    // http(s) and mailto only — no javascript:, no data: payloads.
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    // h1 is the page title's alone; a stray one here breaks the outline.
    disallowedTagsMode: "discard",
  });
}

/** Author CSS that would reach beyond its own block, or fetch something. */
export function cssProblem(css: string): string | null {
  if (typeof css !== "string" || !css.trim()) return null;
  if (/@import/i.test(css)) return "CSS can't use @import — paste the styles in directly.";
  if (/expression\s*\(/i.test(css)) return "CSS can't use expression().";
  if (/url\s*\(\s*['"]?\s*javascript:/i.test(css)) return "CSS can't use javascript: URLs.";
  return null;
}

/**
 * Bind author CSS to one block instance. `@scope` is native, so no selector
 * rewriting is needed and the author's CSS is preserved verbatim — a bare
 * `h2 { }` simply cannot match anything outside this block's wrapper.
 */
export function scopeCss(css: string, blockId: string): string {
  const body = typeof css === "string" ? css.trim() : "";
  if (!body) return "";
  return `@scope ([data-cms-html="${blockId}"]) { ${body} }`;
}
```

- [x] **Step 4: Run the tests**

Run: `npx vitest run src/lib/cms/customHtml.test.ts`
Expected: PASS.

- [x] **Step 5: Verify `@scope` support**

Check the site's browser floor (`browserslist` in `package.json`, or the project's stated support policy) against `@scope` availability. If the floor is below `@scope` support, replace `scopeCss`'s body with a selector prefixer that rewrites each rule's selector to `[data-cms-html="{id}"] {selector}` — **keep the signature and the tests' contract identical**, updating only the expected string in the `scopeCss` tests.

- [x] **Step 6: Commit**

```bash
git add src/lib/cms/customHtml.ts src/lib/cms/customHtml.test.ts
git commit -m "CMS SEO layer 4: custom-HTML sanitiser + scoped CSS"
```

---

## Task 11: `customHtml` block

**Files:**
- Modify: `types.ts`, `registry.ts`, `sanitizeBlocks.ts`, `BlockRenderer.tsx`, `BlockRenderer.test.tsx`
- Create: `src/components/cms/blocks/CustomHtml.tsx`

**Interfaces:**
- Consumes: `sanitizeCustomHtml`, `scopeCss`, `cssProblem` from Task 10
- Produces: `CustomHtmlBlock = { id; type: "customHtml"; html: string; css: string }`

- [x] **Step 1: Write the failing test**

```tsx
it("renders customHtml inside its scoping wrapper", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "ch1",
          type: "customHtml",
          html: '<section class="x"><h2>Custom</h2></section>',
          css: "h2 { color: red }",
        },
      ]}
    />,
  );
  const wrapper = container.querySelector('[data-cms-html="ch1"]');
  expect(wrapper).toBeTruthy();
  expect(wrapper?.innerHTML).toContain("Custom");
  expect(container.querySelector("style")?.textContent).toContain('@scope ([data-cms-html="ch1"])');
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});
```

- [x] **Step 2: Run it and confirm it fails**

Run: `npx vitest run src/components/cms/BlockRenderer.test.tsx`
Expected: FAIL — unknown block type.

- [x] **Step 3: Add the type**

```ts
/**
 * The escape hatch: operator-authored markup and styles. The HTML is sanitised
 * and the CSS is scoped to this block on save, so "full control" never means
 * "can break the rest of the site".
 */
export type CustomHtmlBlock = { id: BlockId; type: "customHtml"; html: string; css: string };
```

Add to `Block` and `BLOCK_TYPES`.

- [x] **Step 4: Write the renderer**

Create `src/components/cms/blocks/CustomHtml.tsx`:

```tsx
import { Section } from "@/components/ui/Section";
import type { CustomHtmlBlock } from "@/lib/cms/blocks/types";

/**
 * Operator-authored markup. Both fields were sanitised and scoped on save — the
 * `css` string already arrives wrapped in its @scope rule, so nothing here can
 * reach past the wrapper below.
 */
export function CustomHtml({ block }: { block: CustomHtmlBlock }) {
  if (!block.html.trim()) return null;

  return (
    <Section>
      {block.css && <style>{block.css}</style>}
      <div data-cms-html={block.id} dangerouslySetInnerHTML={{ __html: block.html }} />
    </Section>
  );
}
```

- [x] **Step 5: Wire the renderer**

```tsx
    case "customHtml":
      return <CustomHtml block={block} />;
```

- [x] **Step 6: Add the sanitiser branch**

In `sanitizeBlocks.ts`, import the Task 10 helpers:

```ts
import { sanitizeCustomHtml, scopeCss, cssProblem } from "../customHtml";
```

and add:

```ts
    case "customHtml": {
      const blockId = id(rec);
      const html = sanitizeCustomHtml(typeof rec.html === "string" ? rec.html : "");
      if (!html.trim()) return null;
      const rawCss = typeof rec.css === "string" ? rec.css : "";
      // Bad CSS drops the styles, not the markup — losing someone's content
      // over a stylesheet typo would be the worse failure.
      const css = cssProblem(rawCss) ? "" : scopeCss(rawCss, blockId);
      return { id: blockId, type: "customHtml", html, css };
    }
```

- [x] **Step 7: Add the registry entry**

```ts
  customHtml: {
    label: "Custom HTML",
    blurb: "Your own markup and styles, for anything the blocks can't do.",
    defaults: (): CustomHtmlBlock => ({ id: newBlockId(), type: "customHtml", html: "", css: "" }),
    fields: [
      { key: "html", kind: "textarea", label: "HTML", rows: 12, mono: true },
      {
        key: "css",
        kind: "textarea",
        label: "CSS — scoped to this block, so plain selectors are safe",
        rows: 8,
        mono: true,
      },
    ],
    summary: (b) => preview(stripTags((b as CustomHtmlBlock).html), "Empty"),
  },
```

Add `"customHtml"` **last** in `BLOCK_MENU` — it is the exception, not the default reach.

- [x] **Step 8: Run tests**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 9: Commit**

```bash
git add src/lib/cms/blocks src/components/cms
git commit -m "CMS SEO layer 5: customHtml block"
```

---

## Task 12: `runSeoChecks`

A pure function with no React and no server imports, so the editor panel and the publish action run **the same** rules.

**Files:**
- Create: `src/lib/cms/seo/checks.ts`, `src/lib/cms/seo/checks.test.ts`

**Interfaces:**
- Consumes: `Block` from `@/lib/cms/blocks/types`
- Produces:
```ts
export type SeoSeverity = "error" | "warning";
export type SeoCheck = { id: string; severity: SeoSeverity; message: string };
export type SeoInput = {
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  blocks: Block[];
};
export function runSeoChecks(input: SeoInput): SeoCheck[];
```

- [x] **Step 1: Write the failing tests**

Create `src/lib/cms/seo/checks.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { runSeoChecks, type SeoInput } from "./checks";
import type { Block } from "@/lib/cms/blocks/types";

const clean: SeoInput = {
  title: "Indoor pickup soccer in Denver: where to play",
  metaDescription:
    "A guide to indoor pickup soccer in Denver — where games run, what they cost, and how to get on a roster this week.",
  ogImageUrl: "https://getkickr.com/og.png",
  blocks: [
    { id: "a", type: "quickAnswer", text: "Indoor pickup soccer in Denver runs year-round." },
    { id: "b", type: "richText", html: `<p>${"word ".repeat(320)}</p>` },
    {
      id: "c",
      type: "relatedLinks",
      heading: "More guides",
      links: [
        { label: "What it costs", href: "/cost" },
        { label: "How it works", href: "/how-it-works" },
      ],
    },
  ] as Block[],
};

const ids = (input: SeoInput) => runSeoChecks(input).map((c) => c.id);

describe("runSeoChecks", () => {
  it("is silent on a clean page", () => {
    expect(runSeoChecks(clean)).toEqual([]);
  });

  it("flags a custom-html h1 as an error", () => {
    const out = runSeoChecks({
      ...clean,
      blocks: [...clean.blocks, { id: "x", type: "customHtml", html: "<h1>Nope</h1>", css: "" }] as Block[],
    });
    const h1 = out.find((c) => c.id === "single-h1");
    expect(h1?.severity).toBe("error");
  });

  it("warns when quickAnswer is not first", () => {
    const reordered = [clean.blocks[1], clean.blocks[0], clean.blocks[2]] as Block[];
    expect(ids({ ...clean, blocks: reordered })).toContain("quick-answer-first");
  });

  it("warns on a thin page", () => {
    expect(ids({ ...clean, blocks: [clean.blocks[0]] as Block[] })).toContain("thin-content");
  });

  it("warns on a short meta description and a long title", () => {
    const out = ids({ ...clean, metaDescription: "Too short.", title: "x".repeat(80) });
    expect(out).toContain("meta-description-length");
    expect(out).toContain("title-length");
  });

  it("warns when an image has no alt text", () => {
    const out = ids({
      ...clean,
      blocks: [...clean.blocks, { id: "i", type: "customHtml", html: '<img src="https://x/y.png">', css: "" }] as Block[],
    });
    expect(out).toContain("image-alt");
  });

  it("warns when there are fewer than two internal links", () => {
    const out = ids({
      ...clean,
      blocks: [clean.blocks[0], clean.blocks[1]] as Block[],
    });
    expect(out).toContain("internal-links");
  });
});
```

- [x] **Step 2: Run them and confirm they fail**

Run: `npx vitest run src/lib/cms/seo/checks.test.ts`
Expected: FAIL — module not found.

- [x] **Step 3: Implement**

Create `src/lib/cms/seo/checks.ts`:

```ts
/*
 * The rules that decide whether a page can be read by a search engine or an AI
 * answer engine. Pure and isomorphic on purpose: the editor panel runs these to
 * warn, and the publish action runs the very same function to enforce, so the
 * two can never disagree.
 *
 * Errors block publishing. Warnings never do — they are advice, and an operator
 * who knows better should be able to ship anyway.
 */
import type { Block } from "@/lib/cms/blocks/types";

export type SeoSeverity = "error" | "warning";
export type SeoCheck = { id: string; severity: SeoSeverity; message: string };

export type SeoInput = {
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  blocks: Block[];
};

const TITLE_MIN = 30;
const TITLE_MAX = 60;
const DESC_MIN = 70;
const DESC_MAX = 160;
const MIN_WORDS = 300;
const MIN_INTERNAL_LINKS = 2;

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** Every word an extractor would actually see, across all blocks. */
function wordCount(blocks: Block[]): number {
  let words = 0;
  for (const block of blocks) {
    const parts: string[] = [];
    switch (block.type) {
      case "quickAnswer": parts.push(block.text); break;
      case "richText": parts.push(plainText(block.html)); break;
      case "customHtml": parts.push(plainText(block.html)); break;
      case "hero": parts.push(block.heading, block.subheading ?? ""); break;
      case "imageText": parts.push(block.heading ?? "", plainText(block.html)); break;
      case "ctaBanner": parts.push(block.heading, block.subheading ?? ""); break;
      case "featureGrid": parts.push(...block.items.flatMap((i) => [i.title, i.text])); break;
      case "steps": parts.push(...block.items.flatMap((i) => [i.title, i.text])); break;
      case "faq": parts.push(...block.items.flatMap((i) => [i.q, i.a])); break;
      case "dataTable": parts.push(...block.rows.flat()); break;
      case "statCallout": parts.push(block.value, block.label); break;
      case "prosCons": parts.push(...block.pros, ...block.cons); break;
      case "relatedLinks": break; // navigation, not body copy
    }
    words += parts.join(" ").split(/\s+/).filter(Boolean).length;
  }
  return words;
}

function internalLinkCount(blocks: Block[]): number {
  let count = 0;
  for (const block of blocks) {
    if (block.type === "relatedLinks") {
      count += block.links.filter((l) => l.href.startsWith("/")).length;
    } else if (block.type === "richText" || block.type === "imageText") {
      count += (block.html.match(/href="\//g) ?? []).length;
    } else if (block.type === "customHtml") {
      count += (block.html.match(/href="\//g) ?? []).length;
    }
  }
  return count;
}

export function runSeoChecks(input: SeoInput): SeoCheck[] {
  const checks: SeoCheck[] = [];
  const { title, metaDescription, ogImageUrl, blocks } = input;

  const customHtml = blocks.filter((b) => b.type === "customHtml");

  // The page title is the only h1. A block emitting one breaks the outline.
  if (customHtml.some((b) => /<h1[\s>]/i.test(b.html))) {
    checks.push({
      id: "single-h1",
      severity: "error",
      message: "A Custom HTML block contains an <h1>. The page title is the only h1 — use <h2>.",
    });
  }

  for (const block of customHtml) {
    const levels = [...block.html.matchAll(/<h([2-6])[\s>]/gi)].map((m) => Number(m[1]));
    if (levels.some((level, i) => i > 0 && level - levels[i - 1] > 1)) {
      checks.push({
        id: "heading-order",
        severity: "warning",
        message: "A Custom HTML block skips a heading level (an h2 followed by an h4).",
      });
      break;
    }
  }

  if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
    checks.push({
      id: "title-length",
      severity: "warning",
      message: `Title is ${title.length} characters — aim for ${TITLE_MIN}–${TITLE_MAX}.`,
    });
  }

  if (metaDescription.length < DESC_MIN || metaDescription.length > DESC_MAX) {
    checks.push({
      id: "meta-description-length",
      severity: "warning",
      message: `Meta description is ${metaDescription.length} characters — aim for ${DESC_MIN}–${DESC_MAX}.`,
    });
  }

  if (blocks.length > 0 && blocks[0].type !== "quickAnswer") {
    checks.push({
      id: "quick-answer-first",
      severity: "warning",
      message: "Start with a Quick answer block — it's the paragraph search engines quote.",
    });
  }

  const missingAlt = customHtml.some((b) =>
    [...b.html.matchAll(/<img\b[^>]*>/gi)].some((m) => !/\balt\s*=/.test(m[0])),
  );
  if (missingAlt) {
    checks.push({
      id: "image-alt",
      severity: "warning",
      message: "An image in a Custom HTML block has no alt text.",
    });
  }

  const words = wordCount(blocks);
  if (words < MIN_WORDS) {
    checks.push({
      id: "thin-content",
      severity: "warning",
      message: `About ${words} words — pages under ${MIN_WORDS} rarely rank.`,
    });
  }

  if (internalLinkCount(blocks) < MIN_INTERNAL_LINKS) {
    checks.push({
      id: "internal-links",
      severity: "warning",
      message: "Link to at least two other kickr pages — a Related links block is the easy way.",
    });
  }

  if (!ogImageUrl.trim()) {
    checks.push({
      id: "og-image",
      severity: "warning",
      message: "No social share image — links to this page will look bare.",
    });
  }

  return checks;
}
```

- [x] **Step 4: Run the tests**

Run: `npx vitest run src/lib/cms/seo/checks.test.ts`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/lib/cms/seo
git commit -m "CMS SEO layer 6: runSeoChecks"
```

---

## Task 13: SEO panel + server-side enforcement

**Files:**
- Create: `src/app/admin/cms/SeoPanel.tsx`
- Modify: `src/app/admin/cms/PageForm.tsx`, `src/app/admin/cms/actions.ts`

**Interfaces:**
- Consumes: `runSeoChecks`, `SeoCheck` from Task 12

- [x] **Step 1: Build the panel**

Create `src/app/admin/cms/SeoPanel.tsx`:

```tsx
"use client";

import { useMemo } from "react";
import { runSeoChecks } from "@/lib/cms/seo/checks";
import type { Block } from "@/lib/cms/blocks/types";

/**
 * Live SEO feedback while the operator writes. Advisory only — the same checks
 * run again in the save action, which is what actually enforces them.
 */
export function SeoPanel({
  title,
  metaDescription,
  ogImageUrl,
  blocks,
}: {
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  blocks: Block[];
}) {
  const checks = useMemo(
    () => runSeoChecks({ title, metaDescription, ogImageUrl, blocks }),
    [title, metaDescription, ogImageUrl, blocks],
  );

  const errors = checks.filter((c) => c.severity === "error");

  return (
    <div className="rounded-card border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Search readiness</h2>
      {checks.length === 0 ? (
        <p className="mt-2 text-sm text-brand-600">
          Ready to rank ✓ nothing blocking, nothing missing.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {checks.map((check) => (
            <li key={check.id} className="flex gap-2 text-sm">
              <span aria-hidden className={check.severity === "error" ? "text-red-700" : "text-amber-600"}>
                {check.severity === "error" ? "✕" : "!"}
              </span>
              <span className={check.severity === "error" ? "text-red-700" : "text-muted"}>
                {check.message}
              </span>
            </li>
          ))}
        </ul>
      )}
      {errors.length > 0 && (
        <p className="mt-3 text-xs text-red-700">
          Publishing is blocked until the ✕ items are fixed. Saving a draft still works.
        </p>
      )}
    </div>
  );
}
```

- [x] **Step 2: Mount it in `PageForm.tsx`**

Import `SeoPanel`, track `metaDescription` and `ogImageUrl` in state the way `title` already is (they are currently uncontrolled `defaultValue` inputs — convert them to controlled `value`/`onChange` so the panel updates live), and render above the submit row:

```tsx
        <SeoPanel
          title={title}
          metaDescription={metaDescription}
          ogImageUrl={ogImageUrl}
          blocks={usingBuilder ? blocks : []}
        />
```

- [x] **Step 3: Enforce on the server**

In `savePageAction` in `actions.ts`, after `bodyJson` is sanitised and before `upsertPage`:

```ts
  // The panel is advice; this is the gate. A client that skipped the warnings —
  // or never ran them — still can't publish a page with a broken outline.
  if (status === "published") {
    const blocking = runSeoChecks({
      title,
      metaDescription,
      ogImageUrl,
      blocks: bodyJson,
    }).filter((c) => c.severity === "error");
    if (blocking.length > 0) {
      return { error: blocking.map((c) => c.message).join(" ") };
    }
  }
```

Import `runSeoChecks` from `@/lib/cms/seo/checks`.

- [x] **Step 4: Verify end to end**

Run: `npx vitest run && npx tsc --noEmit && npm run lint && npm run build`
Expected: all PASS.

- [ ] **Step 5: Click-test in the browser** — NOT RUN, see the note below

Start the dev server via the preview tool (port 3210 per project convention), sign in as the operator, open `/admin/cms/new`, and confirm: the block menu lists the new blocks; adding a Custom HTML block containing `<h1>x</h1>` shows a red ✕ and blocks Publish while Save as draft still works; removing it clears the panel.

- [x] **Step 6: Commit**

```bash
git add src/app/admin/cms
git commit -m "CMS SEO layer 7: live SEO panel, enforced on publish"
```

**As built (`54549fc`, `d8c1a25`, `17e9688`, `1bde3d8`)**

- The CSS half of the escape hatch (`scopeCss`, `cssProblem`) lives in a pure
  `src/lib/cms/customCss.ts`; `customHtml.ts` keeps sanitize-html and re-exports
  them. **CSS is scoped at render, not on save** — the plan had it baked into the
  stored string, but the editor's live preview renders unsaved blocks, so a bare
  `h2 { }` typed in the builder would have repainted the admin UI around it.
  `scopeCss` also refuses an id that wouldn't survive being quoted into the
  selector, and `cssProblem` rejects a `</style>`.
- `sanitizeCustomHtml` sets `nonTextTags` for script/style: discarding the tag but
  keeping its text would paste code into the page as prose.
- `@scope` needs Safari 17.4+ / Chrome 118+ / Firefox 128+. Below that the custom
  CSS doesn't apply and the markup still renders — an acceptable degradation
  against Tailwind v4's own Safari 16.4 / Firefox 128 floor, so no selector
  prefixer was written.

**Step 5 (browser click-test) was NOT run.** `.env.local` points dev at **prod**
(`xrduhifwueagtlwibhme`), so clicking through the admin would write prod CMS rows
— and prod's `upsert_cms_page` is still the 7-argument version, so the save would
fail anyway. Run it against a kickr-test env, or after Stage I promotion.

> **Deployment ordering — RESOLVED 2026-07-26.** The app calls `upsert_cms_page`
> with 13 arguments, and prod was on the 7-argument version, so saving a CMS page
> in prod admin would have failed. The founder applied
> `20260726000000_cms_seo_layer.sql` to prod (`xrduhifwueagtlwibhme`) via the SQL
> editor and it is **verified live**: the six SEO columns and the `page_type`
> check constraint are present, `upsert_cms_page` is 13-arg with no stale 7-arg
> overload left behind, `get_cms_page` returns all fifteen columns,
> `list_published_cms_pages` returns `noindex`, and execute on the two write RPCs
> is granted to `authenticated`/`service_role` only — never `anon`. All three CMS
> migrations are now live on prod; the web deploy is unblocked.

---

## Self-Review

**Spec coverage (Stages A–D):** §4.1 blocks → Tasks 1–6. §4.2 `customHtml` → Tasks 10–11. §4.3 field kinds → Task 2 (`table`), Tasks 6 & 11 (`mono`). §5 page fields → Tasks 7–9. §6 panel → Tasks 12–13. §10 tests → every task. Stages E–I (templates, versions, media, drag-and-drop, promotion) are deliberately out of scope for this plan.

**Known follow-ups not in this plan:** the `image` field is still a URL input — the media library that makes alt text mandatory is Stage G, so until then the `image-alt` check only inspects Custom HTML. `MAX_ITEMS` (24) caps table rows; a longer table needs that constant raised.

**Type consistency:** `Block` union, `BLOCK_TYPES`, `BLOCK_REGISTRY`, the `sanitizeBlock` switch, and `BlockSwitch` must each gain all seven new types. `wordCount` in Task 12 switches exhaustively over every block type — if any task renames a field, that switch fails to compile, which is the intended tripwire.
