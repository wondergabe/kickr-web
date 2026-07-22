import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { isOperator, listUnverifiedFacilities } from "./data";
import { FacilityVerifyForm } from "./FacilityVerifyForm";

export const metadata = { title: "Verify facilities" };

export default async function VerifyFacilitiesPage() {
  const supabase = await createClient();

  // Only the operator verifies facilities; managers never see this queue. (RLS
  // also enforces this server-side — a manager's listUnverifiedFacilities
  // comes back empty.)
  if (!(await isOperator(supabase))) {
    notFound();
  }

  const facilities = await listUnverifiedFacilities(supabase);

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">Verify facilities</h1>
      <p className="mt-2 text-muted">
        Fill in each facility&rsquo;s directory details, then mark it verified
        once it&rsquo;s ready.
      </p>

      {facilities.length === 0 ? (
        <Card className="mt-8 max-w-xl p-8">
          <h2 className="text-lg font-semibold">No unverified facilities</h2>
          <p className="mt-2 text-muted">
            New directory drafts will appear here for review.
          </p>
        </Card>
      ) : (
        <ul className="mt-8 grid gap-4">
          {facilities.map((facility) => (
            <Card as="li" key={facility.id} className="p-6">
              <FacilityVerifyForm facility={facility} />
            </Card>
          ))}
        </ul>
      )}
    </Container>
  );
}
