"use client";

import { useActionState } from "react";
import {
  savePillarAction,
  deletePillarAction,
  saveSpokeAction,
  deleteSpokeAction,
  type SeoActionState,
} from "./actions";
import { sectionsToText, paragraphsToText } from "./sectionsText";
import { Button } from "@/components/ui/Button";
import type { SeoPillar, SeoSpoke } from "@/lib/db/seo";

const initialState: SeoActionState = {};

function Feedback({ state, pending }: { state: SeoActionState; pending: boolean }) {
  if (pending) return null;
  if (state.error) {
    return (
      <span role="alert" className="text-sm text-red-700">
        {state.error}
      </span>
    );
  }
  if (state.ok) {
    return (
      <span role="status" className="text-sm font-medium text-brand-600">
        Saved ✓
      </span>
    );
  }
  return null;
}

const inputCls =
  "w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";
const monoCls = `${inputCls} font-mono text-xs leading-relaxed`;

function PillarForm({
  pillar,
  isNew = false,
}: {
  pillar?: SeoPillar;
  isNew?: boolean;
}) {
  const [state, action, pending] = useActionState(savePillarAction, initialState);
  const [delState, delAction, delPending] = useActionState(deletePillarAction, initialState);

  return (
    <div className="rounded-card border border-border bg-card p-5">
      <form action={action} className="space-y-2">
        <label className="block text-xs text-muted">
          Slug (lowercase-kebab-case, URL: /resources/&#123;slug&#125;)
          <input
            name="slug"
            defaultValue={pillar?.slug ?? ""}
            required
            readOnly={!isNew}
            className={`${inputCls} mt-1 ${!isNew ? "bg-background/30 text-muted" : ""}`}
          />
        </label>
        <label className="block text-xs text-muted">
          Title
          <input
            name="title"
            defaultValue={pillar?.title ?? ""}
            required
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Meta description (≤160 characters)
          <textarea
            name="metaDescription"
            defaultValue={pillar?.metaDescription ?? ""}
            required
            maxLength={160}
            rows={2}
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Quick answer (shown right under the h1)
          <textarea
            name="quickAnswer"
            defaultValue={pillar?.quickAnswer ?? ""}
            required
            rows={2}
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Anchor text (used by spokes linking up to this pillar)
          <input
            name="anchor"
            defaultValue={pillar?.anchor ?? ""}
            placeholder="e.g. the full guide to pickup soccer"
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Intro (one or more paragraphs, separated by a blank line)
          <textarea
            name="intro"
            defaultValue={paragraphsToText(pillar?.intro ?? [])}
            rows={4}
            className={`${monoCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Sections — start each with <code>## Heading</code>, paragraphs
          separated by a blank line
          <textarea
            name="sections"
            defaultValue={sectionsToText(pillar?.sections ?? [])}
            rows={10}
            className={`${monoCls} mt-1`}
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          Sort order
          <input
            name="sortOrder"
            type="number"
            defaultValue={pillar?.sortOrder ?? 0}
            className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
          />
        </label>
        <div className="flex items-center gap-2 pt-1">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Saving…" : isNew ? "Create guide" : "Save"}
          </Button>
          <Feedback state={state} pending={pending} />
        </div>
      </form>
      {!isNew && pillar && (
        <form action={delAction} className="mt-3 border-t border-border/70 pt-3">
          <input type="hidden" name="slug" value={pillar.slug} />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={delPending}
            className="text-muted hover:text-red-700"
          >
            {delPending ? "Deleting…" : "Delete guide (and all its spokes)"}
          </Button>
          <span className="ml-2">
            <Feedback state={delState} pending={delPending} />
          </span>
        </form>
      )}
    </div>
  );
}

function SpokeForm({
  pillarSlug,
  spoke,
  isNew = false,
}: {
  pillarSlug: string;
  spoke?: SeoSpoke;
  isNew?: boolean;
}) {
  const [state, action, pending] = useActionState(saveSpokeAction, initialState);
  const [delState, delAction, delPending] = useActionState(deleteSpokeAction, initialState);

  return (
    <div className="rounded-card border border-border/70 bg-background/40 p-4">
      <form action={action} className="space-y-2">
        <input type="hidden" name="pillarSlug" value={pillarSlug} />
        <label className="block text-xs text-muted">
          Slug (URL: /resources/{pillarSlug}/&#123;slug&#125;)
          <input
            name="slug"
            defaultValue={spoke?.slug ?? ""}
            required
            readOnly={!isNew}
            className={`${inputCls} mt-1 ${!isNew ? "bg-background/30 text-muted" : ""}`}
          />
        </label>
        <label className="block text-xs text-muted">
          Title
          <input
            name="title"
            defaultValue={spoke?.title ?? ""}
            required
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Meta description (≤160 characters)
          <textarea
            name="metaDescription"
            defaultValue={spoke?.metaDescription ?? ""}
            required
            maxLength={160}
            rows={2}
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Quick answer
          <textarea
            name="quickAnswer"
            defaultValue={spoke?.quickAnswer ?? ""}
            required
            rows={2}
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Anchor text (used by the pillar linking down to this spoke)
          <input
            name="anchor"
            defaultValue={spoke?.anchor ?? ""}
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-xs text-muted">
          Sections — start each with <code>## Heading</code>, paragraphs
          separated by a blank line
          <textarea
            name="sections"
            defaultValue={sectionsToText(spoke?.sections ?? [])}
            rows={8}
            className={`${monoCls} mt-1`}
          />
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          Sort order
          <input
            name="sortOrder"
            type="number"
            defaultValue={spoke?.sortOrder ?? 0}
            className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
          />
        </label>
        <div className="flex items-center gap-2 pt-1">
          <Button type="submit" variant="secondary" size="sm" disabled={pending}>
            {pending ? "Saving…" : isNew ? "Add spoke" : "Save"}
          </Button>
          <Feedback state={state} pending={pending} />
        </div>
      </form>
      {!isNew && spoke && (
        <form action={delAction} className="mt-2 border-t border-border/60 pt-2">
          <input type="hidden" name="pillarSlug" value={pillarSlug} />
          <input type="hidden" name="slug" value={spoke.slug} />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={delPending}
            className="text-muted hover:text-red-700"
          >
            {delPending ? "Deleting…" : "Delete spoke"}
          </Button>
          <span className="ml-2">
            <Feedback state={delState} pending={delPending} />
          </span>
        </form>
      )}
    </div>
  );
}

function PillarSection({ pillar, spokes }: { pillar: SeoPillar; spokes: SeoSpoke[] }) {
  return (
    <li className="space-y-3">
      <PillarForm pillar={pillar} />
      <div className="ml-4 space-y-3 border-l border-border/70 pl-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          Spokes under {pillar.slug}
        </p>
        {spokes.map((spoke) => (
          <SpokeForm key={spoke.slug} pillarSlug={pillar.slug} spoke={spoke} />
        ))}
        <SpokeForm key={`new-${spokes.length}`} pillarSlug={pillar.slug} isNew />
      </div>
    </li>
  );
}

export function ResourcesEditor({
  pillars,
  spokes,
}: {
  pillars: SeoPillar[];
  spokes: SeoSpoke[];
}) {
  return (
    <div className="space-y-6">
      <ul className="space-y-6">
        {pillars.map((pillar) => (
          <PillarSection
            key={pillar.slug}
            pillar={pillar}
            spokes={spokes.filter((s) => s.pillarSlug === pillar.slug)}
          />
        ))}
      </ul>
      <div>
        <p className="text-sm font-semibold">Add a new guide (pillar)</p>
        <div className="mt-2">
          <PillarForm key={`new-${pillars.length}`} isNew />
        </div>
      </div>
    </div>
  );
}
