"use client";

import { useActionState } from "react";
import { submitVenueLead, type LeadState } from "@/app/actions";
import { Button } from "@/components/ui/Button";
import { Card, IconTile } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Field";

const initialState: LeadState = { status: "idle" };

export function WaitlistForm() {
  const [state, formAction, pending] = useActionState(
    submitVenueLead,
    initialState,
  );

  if (state.status === "success") {
    return (
      <Card className="p-8 text-center">
        <IconTile className="mx-auto h-14 w-14 rounded-full text-3xl">⚽</IconTile>
        <h3 className="mt-4 text-xl font-semibold">You&apos;re on the list</h3>
        <p className="mt-2 text-muted">
          Thanks — we&apos;ll reach out about getting your facility on kickr.
        </p>
      </Card>
    );
  }

  return (
    <Card as="div" className="p-6 sm:p-8">
      <form action={formAction}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Facility name" required className="sm:col-span-2">
            <Input name="facility_name" required placeholder="Castle Rock Indoor" />
          </Field>
          <Field label="Your name">
            <Input name="contact_name" placeholder="Alex Rivera" />
          </Field>
          <Field label="City">
            <Input name="city" placeholder="Castle Rock, CO" />
          </Field>
          <Field label="Email" required>
            <Input name="email" type="email" required placeholder="you@venue.com" />
          </Field>
          <Field label="Phone">
            <Input name="phone" placeholder="(720) 555-0134" />
          </Field>
          <Field label="Anything we should know?" className="sm:col-span-2">
            <Textarea
              name="message"
              rows={3}
              placeholder="Number of fields, current booking setup, goals…"
            />
          </Field>
        </div>

        {state.status === "error" && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {state.error}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="mt-6 w-full sm:w-auto"
        >
          {pending ? "Sending…" : "Request access"}
        </Button>
      </form>
    </Card>
  );
}
