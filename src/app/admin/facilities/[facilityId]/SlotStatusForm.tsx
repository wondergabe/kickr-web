"use client";

import { useActionState } from "react";
import { toggleSlotAction, type RepriceState } from "./actions";
import { Button } from "@/components/ui/Button";

const initialState: RepriceState = {};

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
    <form action={action} className="mt-2 flex items-center gap-2">
      <input type="hidden" name="slotId" value={slotId} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <input type="hidden" name="closed" value={closed ? "true" : "false"} />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : label}
      </Button>
      {state.error ? (
        <span role="alert" className="text-sm text-red-700">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
