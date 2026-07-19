import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Section, Eyebrow } from "@/components/ui/Section";
import { FAQ } from "@/components/site/FAQ";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { DataTable } from "@/components/content/DataTable";
import { publishableCities } from "@/content/cities";
import { venuesInCity } from "@/content/venues";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  faqPageNode,
  itemListNode,
} from "@/lib/seo/schema";

/**
 * City landing page — ships ONLY for cities that pass the publishability gate
 * (real venues, local prose, city FAQs). Everything else 404s.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return publishableCities().map((c) => ({ city: c.slug }));
}

function getCity(slug: string) {
  return publishableCities().find((c) => c.slug === slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city: slug } = await params;
  const city = getCity(slug);
  if (!city) return {};
  const path = `/games/${city.slug}`;
  return {
    title: `Pickup soccer in ${city.name}`,
    description: city.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      title: `Pickup soccer in ${city.name} · kickr`,
      description: city.metaDescription,
      url: `https://getkickr.com${path}`,
    },
  };
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city: slug } = await params;
  const city = getCity(slug);
  if (!city) notFound();

  const path = `/games/${city.slug}`;
  const cityVenues = venuesInCity(city.slug);
  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    { label: "Games", href: "/games" },
    { label: city.name },
  ];

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbListNode(path, crumbs),
          faqPageNode(path, city.faqs),
          itemListNode(
            path,
            cityVenues.map((v) => ({ name: v.name, path: `/venues/${v.slug}` })),
          ),
        )}
      />

      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>
          {city.name}, {city.stateCode}
        </Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          Pickup soccer in {city.name}
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">{city.quickAnswer}</QuickAnswer>
        <div className="mt-8 max-w-2xl space-y-4 text-lg text-muted">
          {city.intro.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Section>

      <Section spacing="sm">
        <h2 className="text-2xl font-bold tracking-tight">
          Where kickr games run in {city.name}
        </h2>
        <DataTable
          className="mt-6"
          caption={`Venues hosting kickr pickup soccer in ${city.name}, ${city.stateCode}`}
          captionSrOnly
          columns={[
            { key: "venue", header: "Venue", rowHeader: true },
            { key: "area", header: "Area" },
            { key: "formats", header: "Formats" },
          ]}
          rows={cityVenues.map((v) => ({
            venue: (
              <Link href={`/venues/${v.slug}`} className="text-brand hover:text-brand-600">
                {v.name}
              </Link>
            ),
            area: v.address.addressLocality,
            formats: v.formats.length > 0 ? v.formats.join(", ") : "Coming soon",
          }))}
        />
      </Section>

      <Section spacing="sm">
        <h2 className="text-2xl font-bold tracking-tight">
          {city.name} pickup soccer FAQ
        </h2>
        <FAQ className="mt-6 max-w-3xl" items={city.faqs} />
      </Section>
    </>
  );
}
