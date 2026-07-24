"use client";

import { useActionState } from "react";
import { savePageMetaAction, type SeoActionState } from "./actions";
import { Button } from "@/components/ui/Button";
import type { PageMetaOverride } from "@/lib/db/seo";

const initialState: SeoActionState = {};

const inputCls =
  "w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export type EditablePage = { path: string; label: string; defaultDescription: string };

function PageMetaRow({
  page,
  override,
}: {
  page: EditablePage;
  override: PageMetaOverride | null;
}) {
  const [state, action, pending] = useActionState(savePageMetaAction, initialState);

  return (
    <li className="rounded-card border border-border bg-card p-4">
      <form action={action} className="space-y-2">
        <input type="hidden" name="path" value={page.path} />
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-semibold">{page.label}</p>
          <code className="text-xs text-secondary">{page.path}</code>
        </div>
        <label className="block text-xs text-muted">
          Title override
          <input
            name="title"
            defaultValue={override?.title ?? ""}
            placeholder="Uses the code default when blank"
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Description override (≤160 characters)
          <textarea
            name="description"
            defaultValue={override?.description ?? ""}
            placeholder={page.defaultDescription}
            rows={2}
            maxLength={160}
            className={`${inputCls} mt-1`}
          />
        </label>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" size="sm" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          <span className="text-xs text-muted">Clear both fields to revert to the default.</span>
          {!pending && state.error && (
            <span role="alert" className="text-sm text-red-700">
              {state.error}
            </span>
          )}
          {!pending && state.ok && (
            <span role="status" className="text-sm font-medium text-brand-600">
              Saved ✓
            </span>
          )}
        </div>
      </form>
    </li>
  );
}

export function PageMetaForm({
  pages,
  overrides,
}: {
  pages: EditablePage[];
  overrides: Record<string, PageMetaOverride | null>;
}) {
  return (
    <ul className="space-y-3">
      {pages.map((page) => (
        <PageMetaRow key={page.path} page={page} override={overrides[page.path] ?? null} />
      ))}
    </ul>
  );
}
