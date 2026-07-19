"use client";

import type { RepriceState } from "./actions";

/** Dollar-prefixed price input shared by the slot and field price editors. */
export function PriceInput({
  name,
  defaultValue,
  ariaLabel,
  disabled = false,
}: {
  name: string;
  defaultValue: number;
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <span className="relative inline-flex items-center">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 text-sm text-secondary"
      >
        $
      </span>
      <input
        name={name}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        defaultValue={defaultValue}
        aria-label={ariaLabel}
        disabled={disabled}
        className="w-24 rounded-lg border border-border bg-background/60 py-1.5 pl-7 pr-2 text-sm tabular-nums text-foreground outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
      />
    </span>
  );
}

/**
 * Inline result line for the portal's small mutation forms: the action's error
 * verbatim (the DB message is the source of truth), or a quiet "Saved".
 */
export function FormFeedback({
  state,
  pending,
}: {
  state: RepriceState;
  pending: boolean;
}) {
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
