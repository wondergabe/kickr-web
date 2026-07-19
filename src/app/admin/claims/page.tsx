import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { isOperator, listPendingClaims } from "./data";
import { ClaimReviewForm } from "./ClaimReviewForm";

export const metadata = { title: "Facility claims" };

export default async function ClaimsQueuePage() {
  const supabase = await createClient();

  // Only the operator reviews claims; managers never see this queue. (RLS also
  // enforces this server-side — a manager's listPendingClaims comes back empty.)
  if (!(await isOperator(supabase))) {
    notFound();
  }

  const claims = await listPendingClaims(supabase);

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">Facility claims</h1>
      <p className="mt-2 text-muted">
        Verify each claimant manages the venue before approving. Approving
        creates their manager link and grants access.
      </p>

      {claims.length === 0 ? (
        <Card className="mt-8 max-w-xl p-8">
          <h2 className="text-lg font-semibold">No claims to review</h2>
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
                  <h2 className="text-lg font-semibold tracking-tight">
                    {claim.facilityName}
                  </h2>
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
