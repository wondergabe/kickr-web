import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { RelatedLinks } from "@/components/content/RelatedLinks";
import { publishablePillars, publishableSpokes } from "@/content/resources";
import { JsonLd } from "@/lib/seo/JsonLd";
import { graph, breadcrumbListNode, articleNode } from "@/lib/seo/schema";

/**
 * Spoke article — answers ONE long-tail query, links UP to its pillar with
 * descriptive anchor text. Never links sideways to sibling spokes.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return publishableSpokes().map((s) => ({
    pillar: s.pillarSlug,
    spoke: s.slug,
  }));
}

function getSpoke(pillarSlug: string, spokeSlug: string) {
  const spoke = publishableSpokes().find(
    (s) => s.pillarSlug === pillarSlug && s.slug === spokeSlug,
  );
  const pillar = publishablePillars().find((p) => p.slug === pillarSlug);
  return spoke && pillar ? { spoke, pillar } : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pillar: string; spoke: string }>;
}): Promise<Metadata> {
  const { pillar: pillarSlug, spoke: spokeSlug } = await params;
  const found = getSpoke(pillarSlug, spokeSlug);
  if (!found) return {};
  const path = `/resources/${found.pillar.slug}/${found.spoke.slug}`;
  return {
    title: found.spoke.title,
    description: found.spoke.metaDescription,
    alternates: { canonical: path },
    openGraph: {
      title: `${found.spoke.title} · kickr`,
      description: found.spoke.metaDescription,
      url: `https://getkickr.com${path}`,
      type: "article",
    },
  };
}

export default async function SpokePage({
  params,
}: {
  params: Promise<{ pillar: string; spoke: string }>;
}) {
  const { pillar: pillarSlug, spoke: spokeSlug } = await params;
  const found = getSpoke(pillarSlug, spokeSlug);
  if (!found) notFound();

  const { spoke, pillar } = found;
  const path = `/resources/${pillar.slug}/${spoke.slug}`;
  const crumbs: Crumb[] = [
    { label: "Home", href: "/" },
    { label: "Guides", href: "/resources" },
    { label: pillar.title, href: `/resources/${pillar.slug}` },
    { label: spoke.title },
  ];

  return (
    <>
      <JsonLd
        data={graph(
          articleNode({
            path,
            headline: spoke.title,
            description: spoke.metaDescription,
            datePublished: spoke.datePublished,
            updated: spoke.updated,
          }),
          breadcrumbListNode(path, crumbs),
        )}
      />

      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>Guide</Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          {spoke.title}
        </h1>
        <p className="mt-4 text-sm text-muted">
          Updated{" "}
          <time dateTime={spoke.updated}>
            {new Date(`${spoke.updated}T00:00:00Z`).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </p>
        <QuickAnswer className="mt-8 max-w-2xl">{spoke.quickAnswer}</QuickAnswer>
      </Section>

      <Section spacing="sm">
        <div className="max-w-2xl space-y-12">
          {spoke.sections.map((section) => (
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

        <RelatedLinks
          className="mt-14 max-w-2xl"
          title="Keep reading"
          links={[
            {
              href: `/resources/${pillar.slug}`,
              label: pillar.anchor,
            },
          ]}
        />
      </Section>
    </>
  );
}
