"use server";

import { createClient } from "@/lib/supabase/server";

export type LeadState = {
  status: "idle" | "success" | "error";
  error?: string;
};

/**
 * Handles the "list your facility" waitlist submission. Inserts via the anon-callable
 * SECURITY DEFINER RPC `submit_venue_lead`, which validates + normalizes server-side —
 * the public site never touches the service-role key or a raw table INSERT.
 */
export async function submitVenueLead(
  _prev: LeadState,
  formData: FormData,
): Promise<LeadState> {
  const payload = {
    facility_name: String(formData.get("facility_name") ?? "").trim(),
    contact_name: String(formData.get("contact_name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    message: String(formData.get("message") ?? "").trim(),
    source: "getkickr.com",
  };

  if (!payload.facility_name || !payload.email) {
    return { status: "error", error: "Facility name and email are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_venue_lead", { p: payload });

  if (error) {
    return {
      status: "error",
      error:
        error.message.includes("valid email")
          ? "Please enter a valid email address."
          : "Something went wrong. Please try again.",
    };
  }

  return { status: "success" };
}
