"use client";

import { useActionState } from "react";
import { saveFaqAction, deleteFaqAction, type SeoActionState } from "./actions";
import { Button } from "@/components/ui/Button";
import type { FaqGroup, SeoFaq } from "@/lib/db/seo";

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

function FaqRow({ group, faq }: { group: FaqGroup; faq: SeoFaq }) {
  const [saveState, saveAction, savePending] = useActionState(saveFaqAction, initialState);
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteFaqAction,
    initialState,
  );

  return (
    <li className="rounded-card border border-border bg-card p-4">
      <form action={saveAction} className="space-y-2">
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="id" value={faq.id} />
        <input
          name="question"
          defaultValue={faq.question}
          aria-label="Question"
          className={inputCls}
        />
        <textarea
          name="answer"
          defaultValue={faq.answer}
          aria-label="Answer"
          rows={2}
          className={inputCls}
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-muted">
            Order
            <input
              name="sortOrder"
              type="number"
              defaultValue={faq.sortOrder}
              className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
            />
          </label>
          <Button type="submit" variant="secondary" size="sm" disabled={savePending}>
            {savePending ? "Saving…" : "Save"}
          </Button>
          <Feedback state={saveState} pending={savePending} />
        </div>
      </form>
      <form action={deleteAction} className="mt-2">
        <input type="hidden" name="group" value={group} />
        <input type="hidden" name="id" value={faq.id} />
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          disabled={deletePending}
          className="text-muted hover:text-red-700"
        >
          {deletePending ? "Deleting…" : "Delete"}
        </Button>
        <span className="ml-2">
          <Feedback state={deleteState} pending={deletePending} />
        </span>
      </form>
    </li>
  );
}

/**
 * Keyed by `nextSortOrder` in the parent: once a new FAQ lands (via the save
 * action's revalidatePath refetch), the parent's computed nextSortOrder rises,
 * which remounts this component fresh — clearing its fields and its
 * useActionState result without any manual reset plumbing.
 */
function AddFaqForm({ group, nextSortOrder }: { group: FaqGroup; nextSortOrder: number }) {
  const [state, action, pending] = useActionState(saveFaqAction, initialState);

  return (
    <form action={action} className="rounded-card border border-dashed border-border p-4">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="sortOrder" value={nextSortOrder} />
      <p className="text-sm font-semibold">Add a new question</p>
      <div className="mt-2 space-y-2">
        <input name="question" placeholder="Question" required className={inputCls} />
        <textarea name="answer" placeholder="Answer" required rows={2} className={inputCls} />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Adding…" : "Add"}
        </Button>
        <Feedback state={state} pending={pending} />
      </div>
    </form>
  );
}

export function FaqEditor({ group, faqs }: { group: FaqGroup; faqs: SeoFaq[] }) {
  const nextSortOrder =
    faqs.length > 0 ? Math.max(...faqs.map((f) => f.sortOrder)) + 1 : 0;

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {faqs.map((faq) => (
          <FaqRow key={faq.id} group={group} faq={faq} />
        ))}
      </ul>
      <AddFaqForm key={nextSortOrder} group={group} nextSortOrder={nextSortOrder} />
    </div>
  );
}
