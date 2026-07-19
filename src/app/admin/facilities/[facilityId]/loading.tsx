import { Container } from "@/components/ui/Container";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "../../Skeleton";

export default function FacilityLoading() {
  return (
    <Container className="py-10 sm:py-14" aria-busy="true">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-4 h-9 w-72 max-w-full" />
      <Skeleton className="mt-3 h-4 w-52" />

      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card as="div" key={i} className="p-5">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="mt-2 h-3 w-24" />
          </Card>
        ))}
      </div>

      {Array.from({ length: 2 }, (_, i) => (
        <div key={i}>
          <Skeleton className="mt-12 h-6 w-40" />
          <Card className="mt-4 divide-y divide-border/70 p-0">
            {Array.from({ length: 3 }, (_, j) => (
              <div key={j} className="flex items-center justify-between px-6 py-4">
                <div>
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="mt-2 h-4 w-28" />
                </div>
                <Skeleton className="h-8 w-40" />
              </div>
            ))}
          </Card>
        </div>
      ))}
    </Container>
  );
}
