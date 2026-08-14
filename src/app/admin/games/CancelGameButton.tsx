"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cancelGameAction, type CancelGameState } from "./actions";

/*
 * Cancelling refunds every paid player in full and frees the field time, so it
 * is deliberately two steps: the row shows a quiet "Cancel game", and only then
 * a confirmation that names the game and says what will happen to the money.
 *
 * There is no delete. Removing the match row would orphan its payment ledger
 * and break reconciliation; cancelling reaches the same place honestly.
 */

const initialState: CancelGameState = {};

export function CancelGameButton({
  matchId,
  label,
  confirmedPlayers,
}: {
  matchId: string;
  /** Names the game in the confirmation, so the wrong row is hard to cancel. */
  label: string;
  /** Roster count excluding the host, i.e. how many people lose their spot. */
  confirmedPlayers: number;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(
    cancelGameAction,
    initialState,
  );

  if (state.ok) {
    return (
      <p
        role="status"
        className={
          state.needsAttention
            ? "text-sm font-medium text-red-600"
            : "text-sm text-muted"
        }
      >
        {state.message}
      </p>
    );
  }

  if (!confirming) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button
          variant="ghost"
          size="sm"
          type="button"
          className="text-red-600 hover:bg-red-600/10"
          onClick={() => setConfirming(true)}
        >
          Cancel game
        </Button>
        {state.error ? (
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col items-end gap-2">
      <input type="hidden" name="matchId" value={matchId} />
      <p className="max-w-xs text-right text-sm">
        Cancel <span className="font-semibold">{label}</span>?{" "}
        {confirmedPlayers > 0
          ? `${confirmedPlayers} player${confirmedPlayers === 1 ? "" : "s"} ` +
            "will lose their spot and anyone who paid is refunded in full."
          : "Nobody has joined yet, so there is nothing to refund."}
      </p>
      <input
        aria-label="Reason (optional)"
        name="reason"
        maxLength={200}
        placeholder="Reason (optional)"
        disabled={pending}
        className={
          "w-full max-w-xs rounded-xl border border-border bg-background/60 px-3 py-2 " +
          "text-sm outline-none transition focus:border-brand focus:ring-2 " +
          "focus:ring-brand/30 disabled:opacity-60"
        }
      />
      <div className="flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          type="button"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          Keep it
        </Button>
        <Button
          size="sm"
          type="submit"
          disabled={pending}
          className="bg-red-600 hover:bg-red-700 active:bg-red-800"
        >
          {pending ? "Cancelling…" : "Cancel and refund"}
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
