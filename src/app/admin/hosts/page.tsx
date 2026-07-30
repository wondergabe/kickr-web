import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { isOperator } from "@/lib/db/claims";
import {
  listPendingHostApplications,
  type HostApplicationReview,
} from "@/lib/db/hosts";
import { createClient } from "@/lib/supabase/server";
import { HostReviewForm } from "./HostReviewForm";

export const metadata = { title: "Host applications" };

export default async function HostApplicationsPage() {
  const supabase = await createClient();
  if (!(await isOperator(supabase))) notFound();

  const applications = await listPendingHostApplications(supabase);

  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight">Host applications</h1>
      <p className="mt-2 text-muted">
        Review every applicant before granting access to create and run games.
      </p>

      {applications.length === 0 ? (
        <Card className="mt-8 max-w-xl p-8">
          <h2 className="text-lg font-semibold">No applications to review</h2>
          <p className="mt-2 text-muted">
            New host applications will appear here.
          </p>
        </Card>
      ) : (
        <ul className="mt-8 grid gap-4">
          {applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
            />
          ))}
        </ul>
      )}
    </Container>
  );
}

function ApplicationCard({
  application,
}: {
  application: HostApplicationReview;
}) {
  const location = [application.city, application.postalCode]
    .filter(Boolean)
    .join(" ");

  return (
    <Card as="li" className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            {application.displayName?.trim() || "Unnamed applicant"}
          </h2>
          <p className="text-sm text-muted">
            {[application.email, application.phone].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="text-xs text-secondary">
          {new Date(application.createdAt).toLocaleDateString()}
        </span>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <Fact label="Area" value={location || "—"} />
        <Fact
          label="Intended frequency"
          value={formatFrequency(application.intendedFrequency)}
        />
        <Fact
          label="Requirements"
          value={
            application.isAdult &&
            application.agreedConduct &&
            application.agreedLiability
              ? "18+ · Conduct agreed · Waiver accepted"
              : "Requirements incomplete"
          }
        />
        <Fact
          label="Experience"
          value={application.message?.trim() || "—"}
          full
        />
      </dl>

      <HostReviewForm applicationId={application.id} />
    </Card>
  );
}

function Fact({
  label,
  value,
  full = false,
}: {
  label: string;
  value: string;
  full?: boolean;
}) {
  return (
    <div className={full ? "sm:col-span-2" : undefined}>
      <dt className="text-secondary">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

function formatFrequency(value: string | null): string {
  switch (value) {
    case "weekly":
      return "Weekly";
    case "multiple_weekly":
      return "A few times a week";
    case "multiple_monthly":
      return "A few times a month";
    case "occasionally":
      return "Occasionally";
    default:
      return "—";
  }
}
