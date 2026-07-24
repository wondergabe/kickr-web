import type { Metadata } from "next";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { HubIndex } from "@/components/content/HubIndex";
import { publicClient } from "@/lib/supabase/public";
import { listPillarsSafe, listSpokesSafe, isDisplayablePillar } from "@/lib/db/seo";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  itemListNode,
  type JsonLdNode,
} from "@/lib/seo/schema";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

// Editable in /admin/seo → revalidated on save; this is a time-based backstop.
export const revalidate = 300;

const baseMetadata: Metadata = {
  title: "Guides",
  description:
    "kickr's guides to pickup soccer — how games work, what to bring, how many players you need, and how to keep a run alive.",
  alternates: { canonical: "/resources" },
  openGraph: {
    title: "Guides · kickr",
    description:
      "Plain-English guides to pickup soccer — how games work and how to make them run.",
    url: "https://getkickr.com/resources",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/resources", baseMetadata);
}

const crumbs: Crumb[] = [{ label: "Home", href: "/" }, { label: "Guides" }];

export default async function ResourcesIndexPage() {
  const [pillars, spokes] = await Promise.all([
    listPillarsSafe(publicClient),
    listSpokesSafe(publicClient),
  ]);
  const livePillars = pillars.filter(isDisplayablePillar);
  const spokeCount = (pillarSlug: string) =>
    spokes.filter((s) => s.pillarSlug === pillarSlug).length;

  const nodes: JsonLdNode[] = [breadcrumbListNode("/resources", crumbs)];
  if (livePillars.length > 0) {
    nodes.push(
      itemListNode(
        "/resources",
        livePillars.map((p) => ({
          name: p.title,
          path: `/resources/${p.slug}`,
        })),
      ),
    );
  }

  return (
    <>
      <JsonLd data={graph(...nodes)} />
      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>Guides</Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          Pickup soccer, in plain English
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">
          Short, practical guides to pickup soccer — how games work, what to
          bring, and how kickr keeps a run from falling apart. Each topic page
          links to every guide inside it.
        </QuickAnswer>
      </Section>

      <Section spacing="sm">
        <h2 className="text-2xl font-bold tracking-tight">Topics</h2>
        <HubIndex
          className="mt-6"
          columns={2}
          items={livePillars.map((p) => ({
            href: `/resources/${p.slug}`,
            title: p.title,
            description: p.metaDescription,
            meta: `${spokeCount(p.slug) + 1} guides`,
          }))}
        />
      </Section>
    </>
  );
}
