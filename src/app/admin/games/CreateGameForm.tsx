"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import type { ApprovedHost, OpenGameSlot } from "@/lib/db/games";
import { createAssignedGameAction, type CreateGameState } from "./actions";
import { recommendedRoster } from "./gameForm";

const initialState: CreateGameState = {};
const controlClass =
  "w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground " +
  "outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30 " +
  "disabled:opacity-60";

export function CreateGameForm({
  slots,
  hosts,
  requestKeys,
}: {
  slots: OpenGameSlot[];
  hosts: ApprovedHost[];
  requestKeys: Record<string, string>;
}) {
  const [state, action, pending] = useActionState(
    createAssignedGameAction,
    initialState,
  );
  const facilities = Array.from(
    new Map(
      slots.map((slot) => [
        slot.facilityId,
        { id: slot.facilityId, name: slot.facilityName },
      ]),
    ).values(),
  );
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? "");
  const initialSlot = slots.find((slot) => slot.facilityId === facilityId);
  const [slotId, setSlotId] = useState(initialSlot?.id ?? "");
  const initialRoster = recommendedRoster(initialSlot?.fieldSize ?? "");
  const [playerCap, setPlayerCap] = useState(initialRoster.playerCap);
  const [minPlayers, setMinPlayers] = useState(initialRoster.minPlayers);

  const availableSlots = slots.filter(
    (slot) => slot.facilityId === facilityId,
  );
  const selectedSlot = slots.find((slot) => slot.id === slotId);
  const unavailable = slots.length === 0 || hosts.length === 0;

  function selectSlot(slot: OpenGameSlot | undefined) {
    setSlotId(slot?.id ?? "");
    const roster = recommendedRoster(slot?.fieldSize ?? "");
    setPlayerCap(roster.playerCap);
    setMinPlayers(roster.minPlayers);
  }

  return (
    <form action={action}>
      <input
        type="hidden"
        name="idempotencyKey"
        value={requestKeys[slotId] ?? ""}
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Facility" required>
          <select
            aria-label="Facility"
            value={facilityId}
            disabled={pending || slots.length === 0}
            className={controlClass}
            onChange={(event) => {
              const nextFacilityId = event.target.value;
              setFacilityId(nextFacilityId);
              selectSlot(
                slots.find((slot) => slot.facilityId === nextFacilityId),
              );
            }}
          >
            {facilities.length === 0 ? (
              <option value="">No facilities with open slots</option>
            ) : null}
            {facilities.map((facility) => (
              <option key={facility.id} value={facility.id}>
                {facility.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Available slot" required>
          <select
            aria-label="Available slot"
            name="slotId"
            value={slotId}
            disabled={pending || availableSlots.length === 0}
            className={controlClass}
            onChange={(event) =>
              selectSlot(slots.find((slot) => slot.id === event.target.value))
            }
          >
            {availableSlots.length === 0 ? (
              <option value="">No open slots</option>
            ) : null}
            {availableSlots.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {formatSlotOption(slot)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Assign host" required>
          <select
            aria-label="Assign host"
            name="hostId"
            defaultValue={hosts[0]?.id ?? ""}
            disabled={pending || hosts.length === 0}
            className={controlClass}
          >
            {hosts.length === 0 ? (
              <option value="">No approved hosts</option>
            ) : null}
            {hosts.map((host) => (
              <option key={host.id} value={host.id}>
                {hostLabel(host)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Game vibe" required>
          <select
            aria-label="Game vibe"
            name="skillLevel"
            defaultValue="all"
            disabled={pending}
            className={controlClass}
          >
            <option value="all">All levels</option>
            <option value="beginner">Casual &amp; social</option>
            <option value="advanced">Competitive</option>
          </select>
        </Field>

        <Field label="Gender mix" required>
          <select
            aria-label="Gender mix"
            name="genderMix"
            defaultValue="coed"
            disabled={pending}
            className={controlClass}
          >
            <option value="coed">Coed</option>
            <option value="mens">Men&rsquo;s</option>
            <option value="womens">Women&rsquo;s</option>
          </select>
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Player cap" required>
            <Input
              aria-label="Player cap"
              name="playerCap"
              type="number"
              min={2}
              max={30}
              step={1}
              value={playerCap}
              disabled={pending}
              onChange={(event) => {
                const next = Number(event.target.value);
                setPlayerCap(next);
                if (Number.isFinite(next)) {
                  setMinPlayers((current) => Math.min(current, next));
                }
              }}
            />
          </Field>
          <Field label="Minimum" required>
            <Input
              aria-label="Minimum players"
              name="minPlayers"
              type="number"
              min={2}
              max={playerCap}
              step={1}
              value={minPlayers}
              disabled={pending}
              onChange={(event) => setMinPlayers(Number(event.target.value))}
            />
          </Field>
        </div>

        <Field label="Game details (optional)" className="sm:col-span-2">
          <Textarea
            aria-label="Game details (optional)"
            name="description"
            rows={3}
            maxLength={1000}
            disabled={pending}
            placeholder="Format, rules, what to bring, parking notes…"
          />
        </Field>
      </div>

      <div className="mt-6 rounded-2xl border border-border/70 bg-background/50 p-4 text-sm">
        {selectedSlot ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            <Summary
              label="Field"
              value={`${selectedSlot.fieldName} · ${selectedSlot.fieldSize}`}
            />
            <Summary
              label="Inventory cost"
              value={formatDollars(selectedSlot.basePrice)}
            />
            <Summary
              label="Player price"
              value="Calculated at publish"
            />
          </dl>
        ) : (
          <p className="text-muted">
            Add an open future slot before creating a game.
          </p>
        )}
        <p className="mt-3 text-secondary">
          The assigned host gets one complimentary confirmed spot. The final
          player price is calculated and locked by the server&rsquo;s pricing
          guardrails.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || unavailable}>
          {pending ? "Creating game…" : "Create game & assign host"}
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

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-secondary">
        {label}
      </dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}

function hostLabel(host: ApprovedHost): string {
  const name = host.displayName?.trim() || `Host ${host.id.slice(0, 8)}`;
  const rating =
    host.hostRating === null ? "" : ` · ${host.hostRating.toFixed(1)} ★`;
  return `${name}${rating} · ${host.hostedGamesCount} hosted`;
}

function formatSlotOption(slot: OpenGameSlot): string {
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: slot.facilityTimezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(slot.startTime));
  return `${date} · ${slot.fieldName} · ${slot.fieldSize}`;
}

function formatDollars(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}
