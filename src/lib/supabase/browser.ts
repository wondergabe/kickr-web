"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

/**
 * Browser Supabase client — carries the signed-in operator's session from
 * cookies, so a storage upload from the editor is authorized by the same
 * `is_portal_operator()` RLS policy that guards the cms-media bucket. Used only
 * by the admin CMS editor for image uploads.
 */
export function browserClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
