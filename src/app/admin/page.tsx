import { createClient } from "@/lib/supabase/server";
import { isPortalAdmin } from "@/lib/db/portal";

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

  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">kickr admin</h1>
      <p className="mt-3 text-base opacity-70">
        You&rsquo;re signed in with facility access. Facility management lands here.
      </p>
    </section>
  );
}
