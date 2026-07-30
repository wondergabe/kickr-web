import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import {
  isOperator,
  listPendingClaims,
  listPendingFacilityLeads,
} from "./data";
import { ClaimReviewForm } from "./ClaimReviewForm";
import { FacilityLeadReviewForm } from "./FacilityLeadReviewForm";

// This is inherited from /admin/layout too. Keeping it here prevents a future
// layout refactor from accidentally making applicant PII indexable.
export const metadata: Metadata = {
  title: "Facility approvals",
  robots: { index: false, follow: false },
};

export default async function ClaimsQueuePage() {
  const supabase = await createClient();

  // Only the operator reviews claims; managers never see this queue. (RLS also
  // enforces this server-side — a manager's listPendingClaims comes back empty.)
  if (!(await isOperator(supabase))) {
    notFound();
  }

  const [facilityLeads, claims] = await Promise.all([
    listPendingFacilityLeads(supabase),
    listPendingClaims(supabase),
  ]);

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">Facility approvals</h1>
      <p className="mt-2 text-muted">
        Private operator queue. Review requests to add a facility, then review
        people asking to manage an existing facility.
      </p>

      <section aria-labelledby="facility-requests-heading" className="mt-10">
        <h2
          id="facility-requests-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          New facility requests
        </h2>
        <p className="mt-1 text-sm text-muted">
          Approval creates a draft facility. It does not give the applicant
          portal access.
        </p>

        {facilityLeads.length === 0 ? (
          <Card className="mt-5 max-w-xl p-8">
            <h3 className="text-lg font-semibold">No requests to review</h3>
            <p className="mt-2 text-muted">
              New submissions from the public facility form will appear here.
            </p>
          </Card>
        ) : (
          <ul className="mt-5 grid gap-4">
            {facilityLeads.map((lead) => (
              <Card as="li" key={lead.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">
                      {lead.facilityName}
                    </h3>
                    {lead.city ? (
                      <p className="text-sm text-muted">{lead.city}</p>
                    ) : null}
                  </div>
                  <span className="text-xs text-secondary">
                    {new Date(lead.createdAt).toLocaleDateString()}
                  </span>
                </div>

                {lead.duplicateSubmissionCount > 1 ? (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    {lead.duplicateSubmissionCount} matching submissions found.
                    Approving this one will close the duplicates.
                  </p>
                ) : null}
                {lead.matchingFacilityId ? (
                  <p className="mt-3 rounded-lg bg-brand/10 px-3 py-2 text-sm text-foreground">
                    Existing facility match:{" "}
                    <span className="font-semibold">
                      {lead.matchingFacilityName}
                    </span>
                    . Approval will link this request instead of creating a
                    duplicate.
                  </p>
                ) : null}

                <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <Row label="Contact">{lead.contactName || "—"}</Row>
                  <Row label="Email">{lead.email}</Row>
                  <Row label="Phone">{lead.phone || "—"}</Row>
                  <Row label="Source">{lead.source || "—"}</Row>
                  {lead.message ? (
                    <Row label="Request details" full>
                      {lead.message}
                    </Row>
                  ) : null}
                </dl>

                <FacilityLeadReviewForm
                  leadId={lead.id}
                  matchesExistingFacility={Boolean(lead.matchingFacilityId)}
                />
              </Card>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="manager-claims-heading" className="mt-14">
        <h2
          id="manager-claims-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Manager access claims
        </h2>
        <p className="mt-1 text-sm text-muted">
          Verify that each claimant manages the venue. Approval grants them
          facility portal access.
        </p>

        {claims.length === 0 ? (
          <Card className="mt-8 max-w-xl p-8">
            <h3 className="text-lg font-semibold">No claims to review</h3>
            <p className="mt-2 text-muted">
              New facility claims will appear here for approval.
            </p>
          </Card>
        ) : (
          <ul className="mt-8 grid gap-4">
            {claims.map((claim) => (
              <Card as="li" key={claim.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">
                      {claim.facilityName}
                    </h3>
                    {claim.facilityCity ? (
                      <p className="text-sm text-muted">{claim.facilityCity}</p>
                    ) : null}
                  </div>
                  <span className="text-xs text-secondary">
                    {new Date(claim.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <Row label="Claimant">
                    {claim.claimantName} · {claim.claimantRole}
                  </Row>
                  <Row label="Contact">
                    {[claim.contactEmail, claim.contactPhone]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </Row>
                  {claim.message ? (
                    <Row label="Notes" full>
                      {claim.message}
                    </Row>
                  ) : null}
                </dl>

                <ClaimReviewForm claimId={claim.id} />
              </Card>
            ))}
          </ul>
        )}
      </section>
    </Container>
  );
}

function Row({
  label,
  children,
  full = false,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <dt className="text-secondary">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
