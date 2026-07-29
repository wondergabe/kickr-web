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
import { parsePagePath, cmsPagePath, categoryLabel } from "@/lib/cms/path";
import { bodyOwnsH1 } from "@/lib/cms/blocks/outline";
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
 * Operator-authored standalone pages at /{slug} and /{category}/{slug}. This
 * root catch-all matches one or two segments; three or more 404, as do reserved
 * first segments. Existing routes (/facilities, /games, …) and file conventions
 * are more specific and always win. Public render is published-only via the anon
 * client, so the route stays static/ISR; drafts are previewed in the admin
 * editor, not at the live URL.
 */
export const dynamicParams = true;
export const revalidate = 300;

export async function generateStaticParams() {
  const pages = await listPublishedPagesSafe(publicClient);
  return pages.map((p) => ({
    slug: p.category ? [p.category, p.slug] : [p.slug],
  }));
}

/**
 * Resolve a request's segments to a published page, or null.
 *
 * `parsePagePath` runs first and is deliberately cheap: this is now a ROOT
 * catch-all, so every unmatched URL on the site lands here, and without a
 * pre-filter every bot scan would cost a Supabase round trip.
 *
 * The stored category is then compared to the URL's. A page has exactly one
 * canonical URL — serving `/blog/x` and `/x` for the same row would put the
 * same content on two paths and split its ranking.
 */
async function loadPage(segments: string[]) {
  const parsed = parsePagePath(segments);
  if (!parsed) return null;

  const page = await getPageSafe(publicClient, parsed.slug);
  // Anon client only ever returns published pages; this is explicit anyway.
  if (!page || page.status !== "published") return null;
  if ((page.category || null) !== parsed.category) return null;

  return page;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) return {};
  const path = cmsPagePath(page.category, page.slug);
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
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) notFound();

  const path = cmsPagePath(page.category, page.slug);

  // The middle crumb carries no href on purpose: a category has no index page,
  // and linking the trail to a URL that 404s is worse than a plain label.
  const crumbs: Crumb[] = page.category
    ? [
        { label: "Home", href: "/" },
        { label: categoryLabel(page.category) },
        { label: page.title },
      ]
    : [{ label: "Home", href: "/" }, { label: page.title }];

  // `breadcrumbListNode` only adds `item` when a crumb has an `href`, and
  // Google requires `item` on every ListItem except the last. The category
  // crumb above deliberately has none, so feeding `crumbs` straight through
  // would emit an invalid middle entry on every categorised page and can
  // invalidate the whole BreadcrumbList. Build a separate array for the
  // JSON-LD graph only: drop the hrefless category crumb and give the
  // trailing "page itself" entry its own URL so every remaining entry is
  // `item`-complete. The visible three-crumb trail (`crumbs`, above) is
  // untouched, and for an uncategorised page this is the very same array.
  const jsonLdCrumbs: Crumb[] = page.category
    ? [{ label: "Home", href: "/" }, { label: page.title, href: path }]
    : crumbs;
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
          breadcrumbListNode(path, jsonLdCrumbs),
          ...(article ? [article] : []),
          ...(faqs.length > 0 ? [faqPageNode(path, faqs)] : []),
        )}
      />
      <div {...{ [PAGE_SCOPE_ATTR]: page.slug }}>
        <PageCode slug={page.slug} css={page.pageCss} jsonLd={page.jsonLd} />
        {/*
          headline is the on-page <h1>; title (above) stays the search-facing
          name. A page whose own markup opens with an <h1> keeps it — the header
          drops to breadcrumbs so the document still has exactly one.
        */}
        <CmsPageHeader
          title={page.headline || page.title}
          spacing={built ? "sm" : "md"}
          showTitle={!bodyOwnsH1(page.bodyJson)}
        >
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
