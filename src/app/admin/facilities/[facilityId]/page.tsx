import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  listManagedFacilities,
  listFacilityFields,
  listUpcomingSlots,
  getFacilityDashboard,
  type Slot,
} from "@/lib/db/facilities";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { IconPin } from "../../icons";
import { StatusBadge } from "../../StatusBadge";
import { RepriceForm } from "./RepriceForm";
import { FieldPriceForm } from "./FieldPriceForm";
import { SlotStatusForm } from "./SlotStatusForm";
import { dayKey, formatDayHeading, formatMoney, formatTimeRange } from "./format";

export const metadata = { title: "Facility" };

export default async function FacilityDetailPage({
  params,
}: {
  params: Promise<{ facilityId: string }>;
}) {
  const { facilityId } = await params;
  const supabase = await createClient();

  // Only surface a facility the signed-in user actually manages (A8/A9).
  const facility = (await listManagedFacilities(supabase)).find(
    (f) => f.id === facilityId,
  );

  if (!facility) {
    return (
      <Container className="py-16 sm:py-24">
        <Card className="mx-auto max-w-xl p-8 text-center sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight">
            Facility not found
          </h1>
          <p className="mt-3 text-muted">
            This facility doesn&rsquo;t exist, or it isn&rsquo;t one you manage.
          </p>
          <Link
            href="/admin"
            className="mt-6 inline-block font-medium text-brand-600 underline-offset-4 hover:underline"
          >
            Back to your facilities
          </Link>
        </Card>
      </Container>
    );
  }

  const [dashboard, fields, slots] = await Promise.all([
    getFacilityDashboard(supabase, facilityId),
    listFacilityFields(supabase, facilityId),
    listUpcomingSlots(supabase, facilityId),
  ]);

  const stats = dashboard
    ? [
        { label: "Open slots ahead", value: String(dashboard.upcomingOpenSlots) },
        { label: "Games booked", value: String(dashboard.claimedMatchesUpcoming) },
        { label: "Players (7d)", value: String(dashboard.confirmedPlayers7d) },
        {
          label: "Fill rate (7d)",
          value: `${Math.round(dashboard.fillRate7d * 100)}%`,
          bar: Math.max(0, Math.min(1, dashboard.fillRate7d)),
        },
      ]
    : [];

  const fieldNames = new Map(fields.map((f) => [f.id, f.name]));
  const days = groupSlotsByDay(slots, facility.timezone);

  return (
    <Container className="py-10 sm:py-14">
      <Link
        href="/admin"
        className="text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        ← Your facilities
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{facility.name}</h1>
        <StatusBadge status={facility.status} className="mt-1" />
      </div>
      {facility.city || facility.address ? (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
          <IconPin className="h-4 w-4" />
          {[facility.address, facility.city].filter(Boolean).join(", ")}
        </p>
      ) : null}

      {stats.length > 0 ? (
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card as="div" key={stat.label} className="p-5">
              <dd className="text-3xl font-bold tabular-nums tracking-tight">
                {stat.value}
              </dd>
              <dt className="mt-1 text-xs font-medium uppercase tracking-wide text-secondary">
                {stat.label}
              </dt>
              {stat.bar !== undefined ? (
                <div
                  aria-hidden="true"
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/8"
                >
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${stat.bar * 100}%` }}
                  />
                </div>
              ) : null}
            </Card>
          ))}
        </dl>
      ) : null}

      <SectionHeading
        title="Fields"
        subtitle="Default hourly price per field — new slots inherit it."
      />
      {fields.length === 0 ? (
        <Card className="mt-4 p-6 text-muted">No fields yet.</Card>
      ) : (
        <Card className="mt-4 divide-y divide-border/70 p-0">
          {fields.map((field) => (
            <div
              key={field.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4"
            >
              <div className="min-w-40">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{field.name}</span>
                  {!field.is_active ? <StatusBadge status="inactive" /> : null}
                </div>
                <p className="mt-0.5 text-sm text-muted">
                  {field.size}
                  {field.surface ? ` · ${field.surface}` : ""}
                </p>
              </div>
              <FieldPriceForm
                fieldId={field.id}
                facilityId={facilityId}
                currentPrice={field.default_price}
              />
            </div>
          ))}
        </Card>
      )}

      <SectionHeading
        title="Upcoming slots"
        subtitle={`Times shown in the facility's timezone (${facility.timezone}).`}
      />
      {days.length === 0 ? (
        <Card className="mt-4 p-6 text-muted">
          No upcoming slots. Slots are generated from each field&rsquo;s
          schedule.
        </Card>
      ) : (
        <div className="mt-4 space-y-8">
          {days.map(({ key, heading, daySlots }) => (
            <section key={key} aria-label={heading}>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-secondary">
                {heading}
              </h3>
              <Card className="mt-2 divide-y divide-border/70 p-0">
                {daySlots.map((slot) => (
                  <SlotRow
                    key={slot.id}
                    slot={slot}
                    facilityId={facilityId}
                    timezone={facility.timezone}
                    fieldName={
                      slot.field_id ? fieldNames.get(slot.field_id) : undefined
                    }
                  />
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}

function SectionHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mt-12">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
    </div>
  );
}

function SlotRow({
  slot,
  facilityId,
  timezone,
  fieldName,
}: {
  slot: Slot;
  facilityId: string;
  timezone: string;
  fieldName?: string;
}) {
  const open = slot.status === "open";
  const closed = slot.status === "closed";
  const booked = !open && !closed;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
      <div className="min-w-44">
        <div className="flex items-center gap-2">
          <span className="font-semibold tabular-nums">
            {formatTimeRange(slot.start_time, slot.end_time, timezone)}
          </span>
          <StatusBadge status={booked ? "booked" : slot.status} />
        </div>
        <p className="mt-0.5 text-sm text-muted">
          {fieldName ?? "Any field"} · {slot.field_size}
        </p>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* Field cost stays editable once a game is on the session: saving
            re-quotes the game against the corrected cost. The DB refuses only
            after a player has actually paid, and that error surfaces inline. */}
        <RepriceForm
          slotId={slot.id}
          facilityId={facilityId}
          currentPrice={slot.base_price}
        />
        {open ? (
          <SlotStatusForm
            slotId={slot.id}
            facilityId={facilityId}
            closed={true}
            label="Close"
          />
        ) : null}
        {closed ? (
          <SlotStatusForm
            slotId={slot.id}
            facilityId={facilityId}
            closed={false}
            label="Reopen"
          />
        ) : null}
        {booked ? (
          <span className="text-sm text-secondary">
            Has a game — saving re-prices it
          </span>
        ) : null}
      </div>
    </div>
  );
}

function groupSlotsByDay(slots: Slot[], timezone: string) {
  const days: { key: string; heading: string; daySlots: Slot[] }[] = [];
  for (const slot of slots) {
    const key = dayKey(slot.start_time, timezone);
    const last = days[days.length - 1];
    if (last && last.key === key) {
      last.daySlots.push(slot);
    } else {
      days.push({
        key,
        heading: formatDayHeading(slot.start_time, timezone),
        daySlots: [slot],
      });
    }
  }
  return days;
}
