"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import type { ApprovedHost, BookableFacility } from "@/lib/db/games";
import { createBookedGameAction, type CreateGameState } from "./actions";
import {
  DURATION_CHOICES,
  FIELD_SIZES,
  estimatedPlayerPrice,
  formatLocalWindow,
} from "./bookedGameForm";
import { recommendedRoster } from "./gameForm";

/*
 * The fast path: a game at a venue kickr books itself. There is no inventory to
 * pick from, so the operator types the field time they just reserved and the
 * server creates the field, slot, game, and host reservation together.
 */

const initialState: CreateGameState = {};
const controlClass =
  "w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground " +
  "outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30 " +
  "disabled:opacity-60";

const DEFAULT_FIELD_SIZE = "5v5";

export function PublishGameForm({
  facilities,
  hosts,
  requestKey,
  minDate,
}: {
  facilities: BookableFacility[];
  hosts: ApprovedHost[];
  requestKey: string;
  minDate: string;
}) {
  const [state, action, pending] = useActionState(
    createBookedGameAction,
    initialState,
  );

  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? "");
  const [fieldSize, setFieldSize] = useState(
    facilities[0]?.lastFieldSize ?? DEFAULT_FIELD_SIZE,
  );
  const [fieldCost, setFieldCost] = useState(
    facilities[0]?.lastFieldCost?.toString() ?? "",
  );
  const [localDate, setLocalDate] = useState("");
  const [localStart, setLocalStart] = useState("19:30");
  const [durationMinutes, setDurationMinutes] = useState(60);

  const initialRoster = recommendedRoster(
    facilities[0]?.lastFieldSize ?? DEFAULT_FIELD_SIZE,
  );
  const [playerCap, setPlayerCap] = useState(initialRoster.playerCap);
  const [minPlayers, setMinPlayers] = useState(initialRoster.minPlayers);

  const selectedFacility = facilities.find(
    (facility) => facility.id === facilityId,
  );
  const unavailable = facilities.length === 0 || hosts.length === 0;
  const window = formatLocalWindow(localDate, localStart, durationMinutes);
  const perPlayer = estimatedPlayerPrice(Number(fieldCost), minPlayers);

  function selectFormat(nextSize: string) {
    setFieldSize(nextSize);
    const roster = recommendedRoster(nextSize);
    setPlayerCap(roster.playerCap);
    setMinPlayers(roster.minPlayers);
  }

  function selectFacility(nextId: string) {
    setFacilityId(nextId);
    const facility = facilities.find((candidate) => candidate.id === nextId);
    if (!facility) return;
    selectFormat(facility.lastFieldSize ?? DEFAULT_FIELD_SIZE);
    setFieldCost(facility.lastFieldCost?.toString() ?? "");
  }

  return (
    <form action={action}>
      <input type="hidden" name="idempotencyKey" value={requestKey} />
      <input type="hidden" name="facilityId" value={facilityId} />
      <input type="hidden" name="fieldSize" value={fieldSize} />
      <input type="hidden" name="durationMinutes" value={durationMinutes} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Venue" required className="sm:col-span-2">
          <select
            aria-label="Venue"
            value={facilityId}
            disabled={pending || facilities.length === 0}
            className={controlClass}
            onChange={(event) => selectFacility(event.target.value)}
          >
            {facilities.length === 0 ? (
              <option value="">No kickr-booked venues yet</option>
            ) : null}
            {facilities.map((facility) => (
              <option key={facility.id} value={facility.id}>
                {facilityLabel(facility)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Date" required>
          <Input
            aria-label="Date"
            name="localDate"
            type="date"
            min={minDate}
            value={localDate}
            disabled={pending}
            onChange={(event) => setLocalDate(event.target.value)}
          />
        </Field>

        <Field label="Kickoff" required>
          <Input
            aria-label="Kickoff"
            name="localStart"
            type="time"
            step={300}
            value={localStart}
            disabled={pending}
            onChange={(event) => setLocalStart(event.target.value)}
          />
        </Field>

        <Field label="Length" required>
          <select
            aria-label="Length"
            value={durationMinutes}
            disabled={pending}
            className={controlClass}
            onChange={(event) => setDurationMinutes(Number(event.target.value))}
          >
            {DURATION_CHOICES.map((choice) => (
              <option key={choice.minutes} value={choice.minutes}>
                {choice.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Format" required>
          <select
            aria-label="Format"
            value={fieldSize}
            disabled={pending}
            className={controlClass}
            onChange={(event) => selectFormat(event.target.value)}
          >
            {FIELD_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Field cost (what kickr pays)" required>
          <Input
            aria-label="Field cost"
            name="fieldCost"
            type="number"
            min={0}
            max={10000}
            step="0.01"
            inputMode="decimal"
            placeholder="210"
            value={fieldCost}
            disabled={pending}
            onChange={(event) => setFieldCost(event.target.value)}
          />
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
        <dl className="grid gap-3 sm:grid-cols-3">
          <Summary
            label="Venue time"
            value={window ?? "Pick a date and kickoff"}
          />
          <Summary
            label="Field cost"
            value={fieldCost ? formatDollars(Number(fieldCost)) : "—"}
          />
          <Summary
            label="Player price (estimate)"
            value={perPlayer === null ? "—" : `about ${formatDollars(perPlayer)}`}
          />
        </dl>
        <p className="mt-3 text-secondary">
          Times are {selectedFacility?.name ?? "the venue"}&rsquo;s local clock.
          The host&rsquo;s spot is complimentary, so {Math.max(0, minPlayers - 1)}{" "}
          paid players cover the field. The server calculates and locks the real
          player price at publish.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || unavailable}>
          {pending ? "Publishing…" : "Publish game"}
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

function facilityLabel(facility: BookableFacility): string {
  const where = facility.city ? ` · ${facility.city}` : "";
  const upcoming =
    facility.upcomingGameCount > 0
      ? ` · ${facility.upcomingGameCount} upcoming`
      : "";
  return `${facility.name}${where}${upcoming}`;
}

function hostLabel(host: ApprovedHost): string {
  const name = host.displayName?.trim() || `Host ${host.id.slice(0, 8)}`;
  const rating =
    host.hostRating === null ? "" : ` · ${host.hostRating.toFixed(1)} ★`;
  return `${name}${rating} · ${host.hostedGamesCount} hosted`;
}

function formatDollars(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}
