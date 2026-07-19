import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isPortalAdmin } from "@/lib/db/portal";
import { listManagedFacilities } from "@/lib/db/facilities";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const supabase = await createClient();
  const allowed = await isPortalAdmin(supabase);

  // The proxy already guarantees a signed-in user here; this checks whether that
  // user is actually a facility manager or the operator (spec A7). Non-admins get
  // a clean "no access" state, never an error and never someone else's data.
  if (!allowed) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="text-2xl font-semibold tracking-tight">No admin access</h1>
        <p className="mt-3 text-base opacity-70">
          Your account isn&rsquo;t set up to manage a facility. If you think this is
          a mistake, contact your kickr admin.
        </p>
      </section>
    );
  }

  const facilities = await listManagedFacilities(supabase);

  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">Your facilities</h1>
      {facilities.length === 0 ? (
        <p className="mt-3 text-base opacity-70">
          No facilities are assigned to your account yet.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-black/10">
          {facilities.map((facility) => (
            <li key={facility.id} className="py-4">
              <Link
                href={`/admin/facilities/${facility.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {facility.name}
              </Link>
              {facility.city ? (
                <span className="opacity-60"> — {facility.city}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
