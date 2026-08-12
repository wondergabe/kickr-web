"use client";

import { useActionState } from "react";
import { repriceSlotAction, type RepriceState } from "./actions";
import { Button } from "@/components/ui/Button";
import { PriceInput, FormFeedback } from "./PriceInput";

const initialState: RepriceState = {};

/**
 * Inline field-cost editor for a single session. Editable for the life of the
 * session — on a claimed slot, saving re-quotes the attached game server-side.
 */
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
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="slotId" value={slotId} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <PriceInput
        name="price"
        defaultValue={currentPrice}
        ariaLabel="Field cost for this session"
        disabled={pending}
      />
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <FormFeedback state={state} pending={pending} />
    </form>
  );
}
