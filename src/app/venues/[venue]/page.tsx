import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Section, Eyebrow } from "@/components/ui/Section";
import { FAQ } from "@/components/site/FAQ";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { DataTable } from "@/components/content/DataTable";
import { publishableVenues } from "@/content/venues";
import { publishableCities } from "@/content/cities";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  faqPageNode,
  venueNode,
  type JsonLdNode,
} from "@/lib/seo/schema";

/**
 * Venue detail page — ships ONLY for venues that pass the publishability gate
 * (real address, real amenities, real prose). Everything else 404s.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return publishableVenues().map((v) => ({ venue: v.slug }));
}

function getVenue(slug: string) {
  return publishableVenues().find((v) => v.slug === slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ venue: string }>;
}): Promise<Metadata> {
  const { venue: slug } = await params;
  const venue = getVenue(slug);
  if (!venue) return {};
  const path = `/venues/${venue.slug}`;
  return {
    title: `${venue.name} — pickup soccer venue`,
    description: venue.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      title: `${venue.name} · kickr`,
      description: venue.metaDescription,
      url: `https://getkickr.com${path}`,
    },
  };
}

export default async function VenuePage({
  params,
}: {
  params: Promise<{ venue: string }>;
}) {
  const { venue: slug } = await params;
  const venue = getVenue(slug);
  if (!venue) notFound();

  const path = `/venues/${venue.slug}`;
  const city = publishableCities().find((c) => c.slug === venue.citySlug);
  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    { label: "Venues", href: "/venues" },
    { label: venue.name },
  ];

  const nodes: JsonLdNode[] = [
    venueNode({
      path,
      name: venue.name,
      description: venue.metaDescription,
      address: venue.address,
      geo: venue.geo,
      amenities: venue.amenities,
    }),
    breadcrumbListNode(path, crumbs),
  ];
  if (venue.faqs && venue.faqs.length > 0) {
    nodes.push(faqPageNode(path, venue.faqs));
  }

  const detailRows = [
    {
      detail: "Address",
      value: (
        <address className="not-italic">
          {venue.address.streetAddress}, {venue.address.addressLocality},{" "}
          {venue.address.addressRegion} {venue.address.postalCode}
        </address>
      ),
    },
    { detail: "Amenities", value: venue.amenities.join(", ") },
    {
      detail: "Formats",
      value: venue.formats.length > 0 ? venue.formats.join(", ") : "Coming soon",
    },
  ];

  return (
    <>
      <JsonLd data={graph(...nodes)} />

      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>
          {venue.address.addressLocality}, {venue.address.addressRegion}
        </Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          {venue.name}
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">{venue.quickAnswer}</QuickAnswer>
        <div className="mt-8 max-w-2xl space-y-4 text-lg text-muted">
          {venue.description.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Section>

      <Section spacing="sm">
        <h2 className="text-2xl font-bold tracking-tight">Venue details</h2>
        <DataTable
          className="mt-6 max-w-3xl"
          caption={`Key details for ${venue.name}`}
          captionSrOnly
          columns={[
            { key: "detail", header: "Detail", rowHeader: true },
            { key: "value", header: "Information" },
          ]}
          rows={detailRows}
        />
        {city && (
          <p className="mt-6 text-lg">
            <Link
              href={`/games/${city.slug}`}
              className="font-medium text-brand hover:text-brand-600"
            >
              See all pickup soccer games in {city.name} →
            </Link>
          </p>
        )}
      </Section>

      {venue.faqs && venue.faqs.length > 0 && (
        <Section spacing="sm">
          <h2 className="text-2xl font-bold tracking-tight">
            {venue.name} FAQ
          </h2>
          <FAQ className="mt-6 max-w-3xl" items={venue.faqs} />
        </Section>
      )}
    </>
  );
}
