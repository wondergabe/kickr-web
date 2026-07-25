import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { CmsProse } from "@/components/cms/CmsProse";
import { publicClient } from "@/lib/supabase/public";
import { listPublishedPagesSafe, getPageSafe } from "@/lib/db/cms";
import { isReservedSlug } from "@/lib/cms/slug";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  WEBSITE_ID,
  ORG_ID,
  type JsonLdNode,
} from "@/lib/seo/schema";
import { absoluteUrl } from "@/lib/seo/site";

/**
 * Operator-authored standalone pages at /{slug}. This top-level catch-all only
 * matches single-segment paths with no more specific route; existing routes
 * (/facilities, /games, …) and file conventions always win, and a reserved slug
 * 404s here as a belt-and-suspenders guard. Public render is published-only via
 * the anon client, so the route stays static/ISR; drafts are previewed in the
 * admin editor, not at the live URL.
 */
export const dynamicParams = true;
export const revalidate = 300;

export async function generateStaticParams() {
  const pages = await listPublishedPagesSafe(publicClient);
  return pages.map((p) => ({ slug: p.slug }));
}

async function loadPage(slug: string) {
  if (isReservedSlug(slug)) return null;
  const page = await getPageSafe(publicClient, slug);
  // Anon client only ever returns published pages; this is explicit anyway.
  return page && page.status === "published" ? page : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) return {};
  const path = `/${page.slug}`;
  return {
    title: page.title,
    description: page.metaDescription ?? undefined,
    alternates: { canonical: path },
    openGraph: {
      title: `${page.title} · kickr`,
      description: page.metaDescription ?? undefined,
      url: `https://getkickr.com${path}`,
      type: "article",
      ...(page.ogImageUrl ? { images: [{ url: page.ogImageUrl }] } : {}),
    },
  };
}

export default async function CmsStandalonePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  const path = `/${page.slug}`;
  const crumbs: Crumb[] = [{ label: "Home", href: "/" }, { label: page.title }];

  const webPage: JsonLdNode = {
    "@type": "WebPage",
    "@id": `${absoluteUrl(path)}#page`,
    name: page.title,
    url: absoluteUrl(path),
    dateModified: page.updatedAt,
    ...(page.publishedAt ? { datePublished: page.publishedAt } : {}),
    ...(page.metaDescription ? { description: page.metaDescription } : {}),
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORG_ID },
  };

  return (
    <>
      <JsonLd data={graph(webPage, breadcrumbListNode(path, crumbs))} />
      <Section spacing="md">
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={crumbs} />
          <Eyebrow>kickr</Eyebrow>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {page.title}
          </h1>
          <div className="mt-10">
            <CmsProse html={page.bodyHtml} />
          </div>
        </div>
      </Section>
    </>
  );
}
