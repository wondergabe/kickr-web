import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { RelatedLinks } from "@/components/content/RelatedLinks";
import { publishablePillars, spokesOfPillar } from "@/content/resources";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  collectionPageNode,
} from "@/lib/seo/schema";

/** Pillar page — comprehensive topic coverage, linking DOWN to all spokes. */
export const dynamicParams = false;

export function generateStaticParams() {
  return publishablePillars().map((p) => ({ pillar: p.slug }));
}

function getPillar(slug: string) {
  return publishablePillars().find((p) => p.slug === slug);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pillar: string }>;
}): Promise<Metadata> {
  const { pillar: slug } = await params;
  const pillar = getPillar(slug);
  if (!pillar) return {};
  const path = `/resources/${pillar.slug}`;
  return {
    title: pillar.title,
    description: pillar.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      title: `${pillar.title} · kickr`,
      description: pillar.metaDescription,
      url: `https://getkickr.com${path}`,
    },
  };
}

export default async function PillarPage({
  params,
}: {
  params: Promise<{ pillar: string }>;
}) {
  const { pillar: slug } = await params;
  const pillar = getPillar(slug);
  if (!pillar) notFound();

  const path = `/resources/${pillar.slug}`;
  const children = spokesOfPillar(pillar.slug);
  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    { label: "Guides", href: "/resources" },
    { label: pillar.title },
  ];

  return (
    <>
      <JsonLd
        data={graph(
          collectionPageNode({
            path,
            name: pillar.title,
            description: pillar.metaDescription,
            updated: pillar.updated,
          }),
          breadcrumbListNode(path, crumbs),
        )}
      />

      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>Guide</Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          {pillar.title}
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">{pillar.quickAnswer}</QuickAnswer>
        <div className="mt-8 max-w-2xl space-y-4 text-lg text-muted">
          {pillar.intro.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Section>

      <Section spacing="sm">
        <div className="max-w-2xl space-y-12">
          {pillar.sections.map((section) => (
            <div key={section.heading}>
              <h2 className="text-2xl font-bold tracking-tight">
                {section.heading}
              </h2>
              <div className="mt-4 space-y-4 text-lg text-muted">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          ))}
        </div>

        {children.length > 0 && (
          <RelatedLinks
            className="mt-14 max-w-2xl"
            title="Guides in this topic"
            links={children.map((spoke) => ({
              href: `/resources/${pillar.slug}/${spoke.slug}`,
              label: spoke.anchor,
            }))}
          />
        )}
      </Section>
    </>
  );
}
