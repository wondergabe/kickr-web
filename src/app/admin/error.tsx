"use client";

import { Container } from "@/components/ui/Container";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

/**
 * Segment error boundary for the portal. Data-layer failures (network, RLS,
 * RPC) surface here with a retry instead of a blank screen. The thrown message
 * is intentionally not rendered — it can carry DB internals.
 */
export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container className="py-16 sm:py-24">
      <Card className="mx-auto max-w-xl p-8 text-center sm:p-10">
        <h1 className="text-2xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="mt-3 text-muted">
          We couldn&rsquo;t load this page. It&rsquo;s usually temporary — try
          again, and if it keeps happening, contact your kickr admin.
        </p>
        <Button onClick={reset} className="mt-6">
          Try again
        </Button>
      </Card>
    </Container>
  );
}
