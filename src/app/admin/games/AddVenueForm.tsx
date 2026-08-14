"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { createBookedVenueAction, type CreateVenueState } from "./actions";
import { TIMEZONE_CHOICES } from "./bookedGameForm";

/*
 * A venue kickr books by hand needs no fields, no availability rules, and no
 * manager account — only a name, a city, and the clock its schedule is quoted
 * in. Everything else is edited later on the facility screens.
 */

const initialState: CreateVenueState = {};
const controlClass =
  "w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground " +
  "outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30 " +
  "disabled:opacity-60";

export function AddVenueForm() {
  const [state, action, pending] = useActionState(
    createBookedVenueAction,
    initialState,
  );

  return (
    <form action={action}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Venue name" required>
          <Input
            aria-label="Venue name"
            name="name"
            maxLength={120}
            placeholder="TOCA Foothills"
            disabled={pending}
          />
        </Field>

        <Field label="City" required>
          <Input
            aria-label="City"
            name="city"
            placeholder="Lakewood"
            disabled={pending}
          />
        </Field>

        <Field label="Address (optional)">
          <Input
            aria-label="Address"
            name="address"
            placeholder="Street address"
            disabled={pending}
          />
        </Field>

        <Field label="Timezone" required>
          <select
            aria-label="Timezone"
            name="timezone"
            defaultValue="America/Denver"
            disabled={pending}
            className={controlClass}
          >
            {TIMEZONE_CHOICES.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding venue…" : "Add venue"}
        </Button>
        {state.error ? (
          <span role="alert" className="text-sm text-red-700">
            {state.error}
          </span>
        ) : null}
        {state.ok ? (
          <span role="status" className="text-sm font-medium text-brand-600">
            {state.message} ✓
          </span>
        ) : null}
      </div>
    </form>
  );
}
