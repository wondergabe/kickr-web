import type { Metadata } from "next";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { HubIndex } from "@/components/content/HubIndex";
import { publishableVenues } from "@/content/venues";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  itemListNode,
  type JsonLdNode,
} from "@/lib/seo/schema";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

const baseMetadata: Metadata = {
  title: "Venues hosting pickup soccer",
  description:
    "The fields and facilities where kickr pickup soccer runs — addresses, surfaces, and formats. Venues go live as their games do.",
  alternates: { canonical: "/venues" },
  openGraph: {
    title: "Venues hosting pickup soccer · kickr",
    description:
      "The fields and facilities where kickr pickup soccer runs — addresses, surfaces, and formats.",
    url: "https://getkickr.com/venues",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/venues", baseMetadata);
}

const crumbs: Crumb[] = [{ label: "Home", href: "/" }, { label: "Venues" }];

export default function VenuesIndexPage() {
  const allVenues = publishableVenues();

  const nodes: JsonLdNode[] = [breadcrumbListNode("/venues", crumbs)];
  if (allVenues.length > 0) {
    nodes.push(
      itemListNode(
        "/venues",
        allVenues.map((v) => ({ name: v.name, path: `/venues/${v.slug}` })),
      ),
    );
  }

  return (
    <>
      <JsonLd data={graph(...nodes)} />
      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>Where we play</Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          Venues hosting pickup soccer
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">
          These are the fields and facilities where kickr games run — real
          venues with addresses, surfaces, and formats, listed as they go live.
        </QuickAnswer>
      </Section>

      <Section spacing="sm">
        {allVenues.length > 0 ? (
          <>
            <h2 className="text-2xl font-bold tracking-tight">All venues</h2>
            <HubIndex
              className="mt-6"
              items={allVenues.map((v) => ({
                href: `/venues/${v.slug}`,
                title: v.name,
                description: v.metaDescription,
                meta: v.address.addressLocality,
              }))}
            />
          </>
        ) : (
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight">
              First venues onboarding now
            </h2>
            <p className="mt-4 text-lg text-muted">
              No venue pages are live yet — a venue is listed once its games
              are real and bookable. If you run a facility, you can be one of
              the first: publish your open field hours and kickr fills them.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/facilities">List your facility</Button>
              <Button href="/games" variant="secondary">
                Browse games by city
              </Button>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
