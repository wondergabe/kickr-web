import { createClient } from "@/lib/supabase/server";
import {
  listManagedFacilities,
  listFacilityFields,
  listUpcomingSlots,
  getFacilityDashboard,
} from "@/lib/db/facilities";
import { RepriceForm } from "./RepriceForm";
import { FieldPriceForm } from "./FieldPriceForm";
import { SlotStatusForm } from "./SlotStatusForm";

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
      <section className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="text-2xl font-semibold tracking-tight">Facility not found</h1>
        <p className="mt-3 text-base opacity-70">
          This facility doesn&rsquo;t exist, or it isn&rsquo;t one you manage.
        </p>
      </section>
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
        },
      ]
    : [];

  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">{facility.name}</h1>
      {facility.city ? <p className="mt-1 opacity-60">{facility.city}</p> : null}

      {stats.length > 0 ? (
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-black/10 p-4"
            >
              <dd className="text-2xl font-semibold tabular-nums">
                {stat.value}
              </dd>
              <dt className="mt-1 text-xs uppercase tracking-wide opacity-60">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      ) : null}

      <h2 className="mt-10 text-lg font-semibold">Fields</h2>
      {fields.length === 0 ? (
        <p className="mt-2 opacity-70">No fields yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-black/10">
          {fields.map((field) => (
            <li key={field.id} className="py-3">
              <div>
                <span className="font-medium">{field.name}</span>
                <span className="opacity-60">
                  {" · "}
                  {field.size}
                  {field.surface ? `, ${field.surface}` : ""}
                </span>
              </div>
              <FieldPriceForm
                fieldId={field.id}
                facilityId={facilityId}
                currentPrice={field.default_price}
              />
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Upcoming slots</h2>
      {slots.length === 0 ? (
        <p className="mt-2 opacity-70">No upcoming slots.</p>
      ) : (
        <ul className="mt-3 divide-y divide-black/10">
          {slots.map((slot) => (
            <li key={slot.id} className="py-3">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-medium">
                  {new Date(slot.start_time).toLocaleString()}
                </span>
                <span className="opacity-60">
                  {slot.status} · ${slot.base_price}
                </span>
              </div>
              {slot.status === "open" ? (
                <div className="mt-1 space-y-2">
                  <RepriceForm
                    slotId={slot.id}
                    facilityId={facilityId}
                    currentPrice={slot.base_price}
                  />
                  <SlotStatusForm
                    slotId={slot.id}
                    facilityId={facilityId}
                    closed={true}
                    label="Close slot"
                  />
                </div>
              ) : slot.status === "closed" ? (
                <SlotStatusForm
                  slotId={slot.id}
                  facilityId={facilityId}
                  closed={false}
                  label="Reopen slot"
                />
              ) : (
                <p className="mt-1 text-sm opacity-50">
                  This slot has a game and can&rsquo;t be edited here.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
