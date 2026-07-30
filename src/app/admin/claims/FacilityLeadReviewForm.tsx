"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import {
  reviewFacilityLeadAction,
  type ClaimState,
} from "./actions";

const initialState: ClaimState = {};

export function FacilityLeadReviewForm({
  leadId,
  matchesExistingFacility,
}: {
  leadId: string;
  matchesExistingFacility: boolean;
}) {
  const [state, action, pending] = useActionState(
    reviewFacilityLeadAction,
    initialState,
  );

  return (
    <form action={action} className="mt-4 border-t border-border/70 pt-4">
      <input type="hidden" name="leadId" value={leadId} />
      <label className="block text-sm font-medium">
        Private operator note
        <textarea
          name="note"
          rows={2}
          maxLength={1000}
          placeholder="Optional verification details — never shown publicly"
          className="mt-1.5 w-full resize-y rounded-lg border border-border bg-background/60 px-3 py-2 text-sm font-normal outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          name="decision"
          value="approve"
          size="sm"
          disabled={pending}
        >
          {pending
            ? "Saving…"
            : matchesExistingFacility
              ? "Approve & link facility"
              : "Approve & create facility"}
        </Button>
        <Button
          type="submit"
          name="decision"
          value="reject"
          variant="ghost"
          size="sm"
          disabled={pending}
          className="text-muted hover:text-red-700"
        >
          Decline request
        </Button>
        {state.error ? (
          <span role="alert" className="text-sm text-red-700">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-sm font-medium text-brand-600">
            {state.message ?? "Done ✓"}
          </span>
        ) : null}
      </div>
    </form>
  );
}
