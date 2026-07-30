import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type FacilityLeadStatus = "new" | "contacted";

export interface FacilityLead {
  id: string;
  facilityName: string;
  contactName: string | null;
  email: string;
  phone: string | null;
  city: string | null;
  message: string | null;
  status: FacilityLeadStatus;
  source: string | null;
  createdAt: string;
  duplicateSubmissionCount: number;
  matchingFacilityId: string | null;
  matchingFacilityName: string | null;
}

type Client = SupabaseClient<Database>;

interface FacilityLeadRpcRow {
  id: string;
  facility_name: string;
  contact_name: string | null;
  email: string;
  phone: string | null;
  city: string | null;
  message: string | null;
  status: string;
  source: string | null;
  created_at: string;
  duplicate_submission_count: number;
  matching_facility_id: string | null;
  matching_facility_name: string | null;
}

// These two RPCs are introduced by the facility-lead approval migration. Keep
// this narrow compatibility type until generated database types include them.
type FacilityLeadRpcClient = {
  rpc(
    functionName:
      | "portal_list_facility_leads"
      | "portal_review_facility_lead",
    args?: Record<string, unknown>,
  ): Promise<{ data: unknown; error: { message: string } | null }>;
};

function leadRpc(supabase: Client): FacilityLeadRpcClient {
  return supabase as unknown as FacilityLeadRpcClient;
}

/** Operator-only: public facility submissions awaiting a decision. */
export async function listPendingFacilityLeads(
  supabase: Client,
): Promise<FacilityLead[]> {
  const { data, error } = await leadRpc(supabase).rpc(
    "portal_list_facility_leads",
  );
  if (error) throw new Error(error.message);

  return ((data as FacilityLeadRpcRow[] | null) ?? []).map((row) => ({
    id: row.id,
    facilityName: row.facility_name,
    contactName: row.contact_name,
    email: row.email,
    phone: row.phone,
    city: row.city,
    message: row.message,
    status: row.status as FacilityLeadStatus,
    source: row.source,
    createdAt: row.created_at,
    duplicateSubmissionCount: row.duplicate_submission_count,
    matchingFacilityId: row.matching_facility_id,
    matchingFacilityName: row.matching_facility_name,
  }));
}

/**
 * Operator-only: approve and create/link a draft facility, or decline.
 * Returns the linked facility id for approval and null for rejection.
 */
export async function reviewFacilityLead(
  supabase: Client,
  leadId: string,
  approve: boolean,
  note?: string,
): Promise<string | null> {
  const { data, error } = await leadRpc(supabase).rpc(
    "portal_review_facility_lead",
    {
      p_lead_id: leadId,
      p_approve: approve,
      ...(note === undefined ? {} : { p_note: note }),
    },
  );
  if (error) throw new Error(error.message);
  if (data === null) return null;
  if (typeof data !== "string") {
    throw new Error("The approval did not return a valid facility id.");
  }
  return data;
}
