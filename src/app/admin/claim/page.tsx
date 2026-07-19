import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isPortalAdmin } from "@/lib/db/portal";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { IconPin } from "../icons";
import {
  getMyClaim,
  listClaimableFacilities,
  type FacilityClaim,
} from "../claims/data";
import { ClaimForm } from "../claims/ClaimForm";

export const metadata = { title: "Claim your facility" };

export default async function ClaimPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; facilityId?: string }>;
}) {
  const { q, facilityId } = await searchParams;
  const supabase = await createClient();

  // An operator or existing manager doesn't need to claim anything.
  if (await isPortalAdmin(supabase)) {
    return (
      <Container className="py-16 sm:py-24">
        <Card className="mx-auto max-w-xl p-8 text-center sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight">
            You already have access
          </h1>
          <p className="mt-3 text-muted">
            Your account already manages at least one facility.
          </p>
          <Link
            href="/admin"
            className="mt-6 inline-block font-medium text-brand-600 hover:underline"
          >
            Go to your facilities
          </Link>
        </Card>
      </Container>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const existingClaim = await getMyClaim(supabase);

  // A claim already in flight: show its status instead of the search.
  if (existingClaim && existingClaim.status !== "rejected") {
    return (
      <Container className="py-10 sm:py-14">
        <ClaimStatusCard claim={existingClaim} />
      </Container>
    );
  }

  const facilities = await listClaimableFacilities(supabase, q);
  const selected = facilityId
    ? facilities.find((f) => f.id === facilityId)
    : undefined;

  return (
    <Container className="py-10 sm:py-14">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight">Claim your facility</h1>
        <p className="mt-2 text-muted">
          Find the venue you manage and request access. We verify every claim
          before you can manage pricing or slots.
        </p>
        {existingClaim?.status === "rejected" ? (
          <p className="mt-4 rounded-lg bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800">
            Your previous claim wasn&rsquo;t approved
            {existingClaim.reviewNote ? `: ${existingClaim.reviewNote}` : "."} You
            can submit a new one.
          </p>
        ) : null}
      </div>

      {selected ? (
        <div className="mt-8 max-w-2xl">
          <Link
            href="/admin/claim"
            className="text-sm font-medium text-muted hover:text-foreground"
          >
            ← Choose a different venue
          </Link>
          <Card className="mt-3 p-6 sm:p-8">
            <p className="text-sm text-secondary">Claiming</p>
            <h2 className="text-xl font-semibold tracking-tight">
              {selected.name}
            </h2>
            {selected.city ? (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <IconPin className="h-4 w-4" />
                {selected.city}
              </p>
            ) : null}
            <div className="mt-6">
              <ClaimForm
                facilityId={selected.id}
                facilityName={selected.name}
                defaultEmail={user?.email}
              />
            </div>
          </Card>
        </div>
      ) : (
        <div className="mt-8 max-w-2xl">
          <form method="get" className="flex gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by venue name or city"
              aria-label="Search facilities"
              className="w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30"
            />
            <button
              type="submit"
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
            >
              Search
            </button>
          </form>

          <div className="mt-6">
            {facilities.length === 0 ? (
              <Card className="p-6 text-muted">
                {q
                  ? `No venues match “${q}”. Try a different name, or contact your kickr admin to get your venue listed.`
                  : "Search for your venue by name or city to get started."}
              </Card>
            ) : (
              <ul className="grid gap-3">
                {facilities.map((facility) => (
                  <Card as="li" key={facility.id} className="p-0">
                    <Link
                      href={`/admin/claim?facilityId=${facility.id}`}
                      aria-disabled={facility.alreadyClaimed}
                      className={
                        facility.alreadyClaimed
                          ? "flex items-center justify-between gap-4 rounded-card p-5 opacity-60"
                          : "flex items-center justify-between gap-4 rounded-card p-5 hover:bg-foreground/[0.03]"
                      }
                    >
                      <div>
                        <p className="font-semibold">{facility.name}</p>
                        {facility.city || facility.address ? (
                          <p className="mt-0.5 text-sm text-muted">
                            {[facility.address, facility.city]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-sm font-medium text-brand-600">
                        {facility.alreadyClaimed ? "Already yours" : "Claim →"}
                      </span>
                    </Link>
                  </Card>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Container>
  );
}

function ClaimStatusCard({ claim }: { claim: FacilityClaim }) {
  return (
    <Card className="mx-auto max-w-xl p-8 sm:p-10">
      <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Pending review
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        Claim submitted for {claim.facilityName}
      </h1>
      <p className="mt-3 text-muted">
        We&rsquo;re verifying that you manage this venue. You&rsquo;ll get an
        email once it&rsquo;s approved — usually within a business day. No access
        is granted until then.
      </p>
      <dl className="mt-6 grid gap-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-secondary">Venue</dt>
          <dd className="font-medium">{claim.facilityName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-secondary">Submitted as</dt>
          <dd className="font-medium">
            {claim.claimantName} · {claim.claimantRole}
          </dd>
        </div>
      </dl>
      <Link
        href="/"
        className="mt-8 inline-block text-sm font-medium text-muted hover:text-foreground"
      >
        ← Back to getkickr.com
      </Link>
    </Card>
  );
}
