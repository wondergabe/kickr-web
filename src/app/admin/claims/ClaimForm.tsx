"use client";

import { useActionState } from "react";
import { submitClaimAction, type ClaimState } from "./actions";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";

const initialState: ClaimState = {};

/**
 * The claim request form for one facility. Submitting creates a *pending* claim —
 * it grants no access. An operator reviews it before the manager link is created.
 */
export function ClaimForm({
  facilityId,
  facilityName,
  defaultEmail,
}: {
  facilityId: string;
  facilityName: string;
  defaultEmail?: string;
}) {
  const [state, action, pending] = useActionState(submitClaimAction, initialState);

  if (state.ok) {
    return (
      <div
        role="status"
        className="rounded-xl border border-brand/30 bg-brand/5 px-5 py-4"
      >
        <p className="font-semibold text-brand-700">Claim submitted</p>
        <p className="mt-1 text-sm text-muted">
          We&rsquo;ll verify you manage {facilityName} and email you once
          it&rsquo;s approved. This usually takes a business day.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="facilityId" value={facilityId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" required>
          <Input name="claimantName" required autoComplete="name" />
        </Field>
        <Field label="Your role at the venue" required>
          <Input
            name="claimantRole"
            required
            placeholder="Owner, manager, front desk…"
          />
        </Field>
        <Field label="Work email">
          <Input
            name="contactEmail"
            type="email"
            autoComplete="email"
            defaultValue={defaultEmail}
            placeholder="you@venue.com"
          />
        </Field>
        <Field label="Work phone">
          <Input name="contactPhone" type="tel" autoComplete="tel" />
        </Field>
      </div>
      <Field label="Anything that helps us verify you (optional)">
        <Textarea
          name="message"
          rows={3}
          placeholder="e.g. the venue's main line, your title, how long you've managed it"
        />
      </Field>

      {state.error ? (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Submitting…" : "Submit claim"}
        </Button>
        <span className="text-sm text-secondary">
          We verify every claim before granting access.
        </span>
      </div>
    </form>
  );
}
