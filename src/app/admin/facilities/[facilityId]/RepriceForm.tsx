"use client";

import { useActionState } from "react";
import { repriceSlotAction, type RepriceState } from "./actions";
import { Button } from "@/components/ui/Button";

const initialState: RepriceState = {};

export function RepriceForm({
  slotId,
  facilityId,
  currentPrice,
}: {
  slotId: string;
  facilityId: string;
  currentPrice: number;
}) {
  const [state, action, pending] = useActionState(repriceSlotAction, initialState);

  return (
    <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
      <input type="hidden" name="slotId" value={slotId} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <input
        name="price"
        type="number"
        min="0"
        step="0.01"
        defaultValue={currentPrice}
        aria-label="New price"
        className="w-28 rounded-lg border border-black/15 px-3 py-1.5 text-sm"
      />
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Update price"}
      </Button>
      {state.error ? (
        <span role="alert" className="text-sm text-red-700">
          {state.error}
        </span>
      ) : null}
      {state.ok ? <span className="text-sm text-green-700">Saved</span> : null}
    </form>
  );
}
