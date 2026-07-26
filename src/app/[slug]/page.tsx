import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { CmsProse } from "@/components/cms/CmsProse";
import { CmsPageHeader } from "@/components/cms/CmsPageHeader";
import { BlockRenderer } from "@/components/cms/BlockRenderer";
import { PageCode, PageScript } from "@/components/cms/PageCode";
import { publicClient } from "@/lib/supabase/public";
import { listPublishedPagesSafe, getPageSafe } from "@/lib/db/cms";
import { isReservedSlug } from "@/lib/cms/slug";
import { PAGE_SCOPE_ATTR } from "@/lib/cms/pageCss";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  faqPageNode,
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
    // A canonical is only ever set when this page deliberately duplicates
    // another URL; otherwise the page is its own canonical.
    alternates: { canonical: page.canonicalUrl ?? path },
    ...(page.noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: `${page.title} · kickr`,
      description: page.metaDescription ?? undefined,
      url: `https://getkickr.com${path}`,
      type: page.pageType === "article" ? "article" : "website",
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
  const built = page.bodyJson.length > 0;

  // Only claim an FAQPage when the page actually shows the questions — the FAQ
  // block renders its answers into the DOM, so this stays honest.
  const faqs = page.bodyJson
    .filter((block) => block.type === "faq")
    .flatMap((block) => block.items);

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

  // Article schema is a claim about authorship and dates — only make it when the
  // operator has actually marked this as an article.
  const article: JsonLdNode | null =
    page.pageType === "article"
      ? {
          "@type": "Article",
          "@id": `${absoluteUrl(path)}#article`,
          headline: page.title,
          url: absoluteUrl(path),
          dateModified: page.updatedAt,
          ...(page.publishedAt ? { datePublished: page.publishedAt } : {}),
          ...(page.metaDescription ? { description: page.metaDescription } : {}),
          ...(page.authorName ? { author: { "@type": "Person", name: page.authorName } } : {}),
          ...(page.ogImageUrl ? { image: page.ogImageUrl } : {}),
          isPartOf: { "@id": WEBSITE_ID },
          publisher: { "@id": ORG_ID },
        }
      : null;

  return (
    <>
      <JsonLd
        data={graph(
          webPage,
          breadcrumbListNode(path, crumbs),
          ...(article ? [article] : []),
          ...(faqs.length > 0 ? [faqPageNode(path, faqs)] : []),
        )}
      />
      <div {...{ [PAGE_SCOPE_ATTR]: page.slug }}>
        <PageCode slug={page.slug} css={page.pageCss} jsonLd={page.jsonLd} />
        {/* headline is the on-page <h1>; title (above) stays the search-facing name */}
        <CmsPageHeader title={page.headline || page.title} spacing={built ? "sm" : "md"}>
          <Breadcrumbs items={crumbs} />
        </CmsPageHeader>
        {built ? (
          <BlockRenderer blocks={page.bodyJson} />
        ) : (
          // Pages authored before the page builder still render their single body.
          <Container>
            <div className="mx-auto max-w-3xl pb-16 sm:pb-24">
              <CmsProse html={page.bodyHtml} />
            </div>
          </Container>
        )}
        {/*
          PageScript must be the LAST child here: it renders the operator's
          page_js as an inline <script>, which the browser executes
          synchronously while parsing this server-rendered HTML. Mounting it
          before the content (as PageCode's CSS/JSON-LD are, deliberately)
          would run operator widgets before the DOM they query exists. Per §5
          and §8 of the code-pages spec, page_js is emitted after the page
          content — do not move this above CmsPageHeader/BlockRenderer/CmsProse.
        */}
        <PageScript js={page.pageJs} />
      </div>
    </>
  );
}
