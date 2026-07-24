import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/**
 * Cookie-free Supabase client for PUBLIC marketing-page reads only (SEO page
 * meta, FAQs, resources guides). Deliberately NOT the cookie-based helper in
 * `./server.ts`: that one calls `cookies()`, which Next treats as a dynamic API
 * and forces the whole route out of static rendering / ISR. This client holds
 * no request state, so pages using it can still be statically generated and
 * revalidated on a timer (`export const revalidate`) or on demand
 * (`revalidatePath` from an admin save) instead of rendering fresh every hit.
 *
 * Never use this for anything requiring a signed-in session — it has none.
 */
export const publicClient = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
