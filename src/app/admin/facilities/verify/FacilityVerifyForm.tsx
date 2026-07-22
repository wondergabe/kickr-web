"use client";

import { useActionState } from "react";
import {
  updateFacilityMetadataAction,
  verifyFacilityAction,
  type VerifyState,
} from "./actions";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import type { Facility } from "./data";

const initialState: VerifyState = {};

/** Renders a facility's offerings (JSON array from the DB) as one-per-line text. */
function offeringsToText(offerings: Facility["offerings"]): string {
  if (!Array.isArray(offerings)) return "";
  return offerings.filter((o): o is string => typeof o === "string").join("\n");
}

/**
 * One unverified facility's editable directory metadata plus a verify action.
 * Two independent forms/action-states — saving details never requires also
 * flipping verified, and vice versa (mirrors ClaimReviewForm's split).
 */
export function FacilityVerifyForm({ facility }: { facility: Facility }) {
  const [metaState, metaAction, metaPending] = useActionState(
    updateFacilityMetadataAction,
    initialState,
  );
  const [verifyState, verifyAction, verifyPending] = useActionState(
    verifyFacilityAction,
    initialState,
  );

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {facility.name || "Unnamed facility"}
          </h2>
          {facility.city ? (
            <p className="text-sm text-muted">{facility.city}</p>
          ) : null}
        </div>
        <span className="text-xs text-secondary">
          Added {new Date(facility.created_at).toLocaleDateString()}
        </span>
      </div>

      <form
        action={metaAction}
        className="mt-4 grid gap-4 border-t border-border/70 pt-4"
      >
        <input type="hidden" name="facilityId" value={facility.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required>
            <Input name="name" required defaultValue={facility.name ?? ""} />
          </Field>
          <Field label="Address">
            <Input name="address" defaultValue={facility.address ?? ""} />
          </Field>
          <Field label="City">
            <Input name="city" defaultValue={facility.city ?? ""} />
          </Field>
          <Field label="Zip">
            <Input name="zip" defaultValue={facility.zip ?? ""} />
          </Field>
          <Field label="Facility type">
            <Input
              name="facilityType"
              defaultValue={facility.facility_type ?? ""}
              placeholder="Indoor turf, gym, field house…"
            />
          </Field>
          <Field label="Tier">
            <Input name="tier" type="number" defaultValue={facility.tier ?? ""} />
          </Field>
        </div>
        <Field label="Offerings (one per line)">
          <Textarea
            name="offerings"
            rows={3}
            defaultValue={offeringsToText(facility.offerings)}
            placeholder={"Pickup\nLeagues\nTournaments"}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={metaPending}>
            {metaPending ? "Saving…" : "Save"}
          </Button>
          {metaState.error ? (
            <span role="alert" className="text-sm text-red-700">
              {metaState.error}
            </span>
          ) : null}
          {metaState.ok ? (
            <span role="status" className="text-sm font-medium text-brand-600">
              Saved ✓
            </span>
          ) : null}
        </div>
      </form>

      <form
        action={verifyAction}
        className="mt-4 flex flex-wrap items-center gap-3 border-t border-border/70 pt-4"
      >
        <input type="hidden" name="facilityId" value={facility.id} />
        <input type="hidden" name="verified" value="true" />
        <Button
          type="submit"
          variant="secondary"
          size="sm"
          disabled={verifyPending}
        >
          {verifyPending ? "Saving…" : "Mark verified"}
        </Button>
        {verifyState.error ? (
          <span role="alert" className="text-sm text-red-700">
            {verifyState.error}
          </span>
        ) : null}
        {verifyState.ok ? (
          <span role="status" className="text-sm font-medium text-brand-600">
            Verified ✓
          </span>
        ) : null}
      </form>
    </div>
  );
}
