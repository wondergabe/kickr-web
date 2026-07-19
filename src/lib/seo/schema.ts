import type { Crumb } from "@/components/content/Breadcrumbs";

/** Structurally identical to the `QA` type the `<FAQ>` accordion renders —
 *  kept local so the schema layer has no dependency on UI components. */
export type FaqItem = { q: string; a: string };
import {
  SITE_URL,
  SITE_NAME,
  CONTACT_EMAIL,
  LOGO_URL,
  absoluteUrl,
} from "./site";

/**
 * Typed JSON-LD builders — one per page class. Every page renders exactly one
 * `@graph` (via `<JsonLd>`), assembled from these nodes.
 *
 * Honesty contract: a node must only describe content that is visibly rendered
 * on the page it ships with. Never add ratings/reviews here — omit rating
 * markup entirely until real data exists.
 */

export type JsonLdNode = { "@type": string; "@id"?: string } & Record<
  string,
  unknown
>;

export type JsonLdGraph = {
  "@context": "https://schema.org";
  "@graph": JsonLdNode[];
};

/** Stable node ids — referenced across pages so engines can join the graph. */
export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/** Wrap nodes into the single `@graph` a page ships. */
export function graph(...nodes: JsonLdNode[]): JsonLdGraph {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/**
 * Serialize for a `<script type="application/ld+json">` tag. Every `<` is
 * escaped to its `u003c` unicode form so page-supplied strings can never close
 * the script tag (the XSS scrub documented in Next's JSON-LD guide).
 */
export function serializeJsonLd(data: JsonLdGraph): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Site-wide Organization — rendered once, from the root layout. */
export function organizationNode(): JsonLdNode {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: {
      "@type": "ImageObject",
      url: LOGO_URL,
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: CONTACT_EMAIL,
    },
  };
}

/** Site-wide WebSite — rendered once, from the root layout. */
export function webSiteNode(): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    publisher: { "@id": ORG_ID },
  };
}

/**
 * BreadcrumbList from the SAME `Crumb[]` the visible `<Breadcrumbs>` renders —
 * pass one array to both so they can never drift. The final crumb (current
 * page) carries no `item` URL, matching a Crumb without `href`.
 */
export function breadcrumbListNode(path: string, crumbs: Crumb[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    "@id": `${absoluteUrl(path)}#breadcrumb`,
    itemListElement: crumbs.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.label,
      ...(crumb.href ? { item: absoluteUrl(crumb.href) } : {}),
    })),
  };
}

/** FAQPage from the SAME `QA[]` the visible `<FAQ>` accordion renders. */
export function faqPageNode(path: string, items: FaqItem[]): JsonLdNode {
  return {
    "@type": "FAQPage",
    "@id": `${absoluteUrl(path)}#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

/** The /facilities B2B offering, described as a Service by the Organization. */
export function facilitiesServiceNode(input: {
  path: string;
  name: string;
  description: string;
}): JsonLdNode {
  return {
    "@type": "Service",
    "@id": `${absoluteUrl(input.path)}#service`,
    name: input.name,
    description: input.description,
    serviceType: "Sports facility booking platform",
    provider: { "@id": ORG_ID },
    url: absoluteUrl(input.path),
    audience: {
      "@type": "BusinessAudience",
      name: "Soccer field and sports facility operators",
    },
  };
}

export type VenueSchemaInput = {
  path: string;
  name: string;
  description: string;
  address: {
    streetAddress: string;
    addressLocality: string;
    addressRegion: string;
    postalCode: string;
    addressCountry: string;
  };
  geo?: { latitude: number; longitude: number };
  amenities: string[];
};

/** A venue detail page — SportsActivityLocation with address/geo/amenities. */
export function venueNode(input: VenueSchemaInput): JsonLdNode {
  return {
    "@type": "SportsActivityLocation",
    "@id": `${absoluteUrl(input.path)}#venue`,
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    address: { "@type": "PostalAddress", ...input.address },
    ...(input.geo
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: input.geo.latitude,
            longitude: input.geo.longitude,
          },
        }
      : {}),
    ...(input.amenities.length > 0
      ? {
          amenityFeature: input.amenities.map((name) => ({
            "@type": "LocationFeatureSpecification",
            name,
            value: true,
          })),
        }
      : {}),
  };
}

/**
 * An index page's ItemList — hub roots and city pages list their children with
 * this. `items` must mirror the links visibly rendered on the page.
 */
export function itemListNode(
  path: string,
  items: { name: string; path: string }[],
): JsonLdNode {
  return {
    "@type": "ItemList",
    "@id": `${absoluteUrl(path)}#list`,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      url: absoluteUrl(item.path),
    })),
  };
}

/** A pillar page — CollectionPage tying its spokes together. */
export function collectionPageNode(input: {
  path: string;
  name: string;
  description: string;
  updated: string;
}): JsonLdNode {
  return {
    "@type": "CollectionPage",
    "@id": `${absoluteUrl(input.path)}#page`,
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    dateModified: input.updated,
    isPartOf: { "@id": WEBSITE_ID },
  };
}

/** A spoke article — authored by the organization, never a fabricated person. */
export function articleNode(input: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  updated: string;
}): JsonLdNode {
  return {
    "@type": "Article",
    "@id": `${absoluteUrl(input.path)}#article`,
    headline: input.headline,
    description: input.description,
    url: absoluteUrl(input.path),
    datePublished: input.datePublished,
    dateModified: input.updated,
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    isPartOf: { "@id": WEBSITE_ID },
  };
}
