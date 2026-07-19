"use client";

import { useActionState } from "react";
import { updateFieldPriceAction, type RepriceState } from "./actions";
import { Button } from "@/components/ui/Button";
import { PriceInput, FormFeedback } from "./PriceInput";

const initialState: RepriceState = {};

/** Inline editor for a field's default hourly price. */
export function FieldPriceForm({
  fieldId,
  facilityId,
  currentPrice,
}: {
  fieldId: string;
  facilityId: string;
  currentPrice: number;
}) {
  const [state, action, pending] = useActionState(
    updateFieldPriceAction,
    initialState,
  );

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="fieldId" value={fieldId} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <PriceInput
        name="price"
        defaultValue={currentPrice}
        ariaLabel="Default price"
        disabled={pending}
      />
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
      <FormFeedback state={state} pending={pending} />
    </form>
  );
}
