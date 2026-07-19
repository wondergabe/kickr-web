import { createClient } from "@/lib/supabase/server";
import {
  listManagedFacilities,
  listFacilityFields,
  listUpcomingSlots,
} from "@/lib/db/facilities";
import { RepriceForm } from "./RepriceForm";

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

  const [fields, slots] = await Promise.all([
    listFacilityFields(supabase, facilityId),
    listUpcomingSlots(supabase, facilityId),
  ]);

  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">{facility.name}</h1>
      {facility.city ? <p className="mt-1 opacity-60">{facility.city}</p> : null}

      <h2 className="mt-10 text-lg font-semibold">Fields</h2>
      {fields.length === 0 ? (
        <p className="mt-2 opacity-70">No fields yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-black/10">
          {fields.map((field) => (
            <li key={field.id} className="py-3">
              <span className="font-medium">{field.name}</span>
              <span className="opacity-60">
                {" · "}
                {field.size}
                {field.surface ? `, ${field.surface}` : ""} · default $
                {field.default_price}
              </span>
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
                <RepriceForm
                  slotId={slot.id}
                  facilityId={facilityId}
                  currentPrice={slot.base_price}
                />
              ) : (
                <p className="mt-1 text-sm opacity-50">
                  Only open, unreserved slots can be repriced.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
