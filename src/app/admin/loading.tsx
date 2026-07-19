import { Container } from "@/components/ui/Container";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "./Skeleton";

export default function AdminLoading() {
  return (
    <Container className="py-10 sm:py-14" aria-busy="true">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="mt-3 h-5 w-80 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Card as="div" key={i} className="p-6">
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <Skeleton className="mt-4 h-6 w-40" />
            <Skeleton className="mt-2 h-4 w-24" />
          </Card>
        ))}
      </div>
    </Container>
  );
}
