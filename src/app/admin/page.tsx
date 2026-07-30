import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { isPortalAdmin } from "@/lib/db/portal";
import { listManagedFacilities } from "@/lib/db/facilities";
import { Card, IconTile } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { IconPitch, IconPin } from "./icons";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "./StatusBadge";
import { getMyClaim, isOperator } from "./claims/data";

export const metadata = { title: "Your facilities" };

export default async function AdminPage() {
  const supabase = await createClient();
  const [allowed, operator] = await Promise.all([
    isPortalAdmin(supabase),
    isOperator(supabase),
  ]);

  // The proxy already guarantees a signed-in user here; this checks whether that
  // user is actually a facility manager or the operator (spec A7). A non-admin
  // isn't an error — it's someone who signed up but hasn't been granted a venue
  // yet, so we route them to claim one (or show their claim's status).
  if (!allowed) {
    const claim = await getMyClaim(supabase);
    const pending = claim && claim.status !== "rejected";

    return (
      <Container className="py-16 sm:py-24">
        <Card className="mx-auto max-w-xl p-8 text-center sm:p-10">
          <IconTile className="mx-auto">
            <IconPitch />
          </IconTile>
          {pending ? (
            <>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                Claim under review
              </h1>
              <p className="mt-3 text-base text-muted">
                Your claim for{" "}
                <span className="font-medium text-foreground">
                  {claim!.facilityName}
                </span>{" "}
                is being verified. You&rsquo;ll get an email once it&rsquo;s
                approved — no access is granted until then.
              </p>
              <Button href="/admin/claim" variant="secondary" className="mt-6">
                View claim status
              </Button>
            </>
          ) : (
            <>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight">
                Claim your facility
              </h1>
              <p className="mt-3 text-base text-muted">
                Your account is all set. To manage a venue, find it and request
                access — we verify every claim before granting it.
              </p>
              <Button href="/admin/claim" className="mt-6">
                Claim your facility
              </Button>
            </>
          )}
        </Card>
      </Container>
    );
  }

  const facilities = await listManagedFacilities(supabase);

  return (
    <Container className="py-10 sm:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your facilities</h1>
          <p className="mt-2 text-base text-muted">
            Pick a venue to manage pricing and the slot board.
          </p>
        </div>
        {operator ? (
          <div className="flex flex-wrap gap-2">
            <Button href="/admin/claims" variant="secondary">
              Review facility approvals
            </Button>
            <Button href="/admin/games">Create &amp; assign game</Button>
          </div>
        ) : null}
      </div>

      {facilities.length === 0 ? (
        <Card className="mt-8 max-w-xl p-8">
          <h2 className="text-lg font-semibold">Nothing here yet</h2>
          <p className="mt-2 text-muted">
            No facilities are assigned to your account yet. Once a venue is
            linked to you, it shows up here.
          </p>
        </Card>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {facilities.map((facility) => (
            <Card as="li" interactive key={facility.id} className="p-0">
              <Link
                href={`/admin/facilities/${facility.id}`}
                className="block h-full rounded-card p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <IconTile>
                    <IconPitch />
                  </IconTile>
                  <StatusBadge status={facility.status} />
                </div>
                <h2 className="mt-4 text-lg font-semibold tracking-tight">
                  {facility.name}
                </h2>
                {facility.city ? (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <IconPin className="h-4 w-4" />
                    {facility.city}
                  </p>
                ) : null}
              </Link>
            </Card>
          ))}
        </ul>
      )}
    </Container>
  );
}
