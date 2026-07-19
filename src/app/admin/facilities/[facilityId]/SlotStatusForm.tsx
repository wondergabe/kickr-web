"use client";

import { useActionState } from "react";
import { toggleSlotAction, type RepriceState } from "./actions";
import { Button } from "@/components/ui/Button";
import { FormFeedback } from "./PriceInput";

const initialState: RepriceState = {};

/** Close an open slot (take it off the board) or reopen a closed one. */
export function SlotStatusForm({
  slotId,
  facilityId,
  closed,
  label,
}: {
  slotId: string;
  facilityId: string;
  /** true = close an open slot, false = reopen a closed slot */
  closed: boolean;
  label: string;
}) {
  const [state, action, pending] = useActionState(toggleSlotAction, initialState);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="slotId" value={slotId} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <input type="hidden" name="closed" value={closed ? "true" : "false"} />
      <Button
        type="submit"
        variant={closed ? "ghost" : "secondary"}
        size="sm"
        disabled={pending}
        className={closed ? "text-muted hover:text-red-700" : undefined}
      >
        {pending ? "Saving…" : label}
      </Button>
      <FormFeedback state={state} pending={pending} />
    </form>
  );
}
