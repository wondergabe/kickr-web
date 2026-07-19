"use client";

import { useActionState } from "react";
import { reviewClaimAction, type ClaimState } from "./actions";
import { Button } from "@/components/ui/Button";

const initialState: ClaimState = {};

/**
 * Approve/reject controls for one pending claim. Approve creates the
 * facility_managers link (the actual grant); reject records an optional note.
 */
export function ClaimReviewForm({ claimId }: { claimId: string }) {
  const [state, action, pending] = useActionState(reviewClaimAction, initialState);

  return (
    <form action={action} className="mt-4 border-t border-border/70 pt-4">
      <input type="hidden" name="claimId" value={claimId} />
      <input
        name="note"
        aria-label="Note (shown to the applicant if rejected)"
        placeholder="Optional note (shared if rejected)"
        className="w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          name="decision"
          value="approve"
          size="sm"
          disabled={pending}
        >
          {pending ? "Saving…" : "Approve & grant access"}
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
          Reject
        </Button>
        {state.error ? (
          <span role="alert" className="text-sm text-red-700">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-sm font-medium text-brand-600">
            Done ✓
          </span>
        ) : null}
      </div>
    </form>
  );
}
