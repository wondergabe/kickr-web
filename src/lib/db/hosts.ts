import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export interface HostApplicationReview {
  id: string;
  userId: string;
  displayName: string | null;
  email: string | null;
  message: string | null;
  phone: string | null;
  city: string | null;
  postalCode: string | null;
  intendedFrequency: string | null;
  isAdult: boolean;
  agreedConduct: boolean;
  agreedLiability: boolean;
  status: string;
  createdAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
}

/** Operator-only queue of host applications awaiting an explicit decision. */
export async function listPendingHostApplications(
  supabase: Client,
): Promise<HostApplicationReview[]> {
  const { data, error } = await supabase.rpc("portal_list_host_applications", {
    p_status: "pending",
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.application_id,
    userId: row.user_id,
    displayName: row.display_name,
    email: row.email,
    message: row.message,
    phone: row.phone,
    city: row.city,
    postalCode: row.postal_code,
    intendedFrequency: row.intended_frequency,
    isAdult: row.is_adult,
    agreedConduct: row.agreed_conduct,
    agreedLiability: row.agreed_liability,
    status: row.status,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
  }));
}

/** Approval is the only portal action that grants profiles.is_host. */
export async function reviewHostApplication(
  supabase: Client,
  applicationId: string,
  approve: boolean,
  note?: string,
): Promise<void> {
  const { error } = await supabase.rpc("portal_review_host_application", {
    p_application_id: applicationId,
    p_approve: approve,
    p_note: note ?? "",
  });
  if (error) throw new Error(error.message);
}
