import { describe, it, expect } from "vitest";
import {
  ORG_ID,
  WEBSITE_ID,
  graph,
  serializeJsonLd,
  organizationNode,
  webSiteNode,
  breadcrumbListNode,
  faqPageNode,
  facilitiesServiceNode,
  venueNode,
  itemListNode,
  collectionPageNode,
  articleNode,
  type JsonLdNode,
} from "./schema";
import { absoluteUrl, SITE_URL } from "./site";

describe("absoluteUrl", () => {
  it("maps / to the bare origin and joins paths without a double slash", () => {
    expect(absoluteUrl("/")).toBe(SITE_URL);
    expect(absoluteUrl("/games/denver")).toBe(`${SITE_URL}/games/denver`);
  });

  it("rejects paths without a leading slash", () => {
    expect(() => absoluteUrl("games")).toThrow();
  });
});

describe("graph + serializeJsonLd", () => {
  it("wraps nodes in a schema.org @graph", () => {
    const g = graph(organizationNode(), webSiteNode());
    expect(g["@context"]).toBe("https://schema.org");
    expect(g["@graph"]).toHaveLength(2);
  });

  it("escapes < so content can never close the script tag", () => {
    const evil: JsonLdNode = {
      "@type": "Thing",
      name: '</script><script>alert(1)</script>',
    };
    const out = serializeJsonLd(graph(evil));
    expect(out).not.toContain("<");
    expect(out).toContain("\\u003c");
    // Still valid JSON that round-trips to the original string.
    const parsed = JSON.parse(out);
    expect(parsed["@graph"][0].name).toBe(
      "</script><script>alert(1)</script>",
    );
  });
});

describe("organizationNode / webSiteNode", () => {
  it("uses stable @ids and cross-references publisher", () => {
    const org = organizationNode();
    const site = webSiteNode();
    expect(org["@id"]).toBe(ORG_ID);
    expect(site["@id"]).toBe(WEBSITE_ID);
    expect(site.publisher).toEqual({ "@id": ORG_ID });
  });

  it("carries the support contact and logo", () => {
    const org = organizationNode() as unknown as {
      contactPoint: { email: string };
      logo: { url: string };
    };
    expect(org.contactPoint.email).toBe("hello@getkickr.com");
    expect(org.logo.url).toMatch(/^https:\/\/getkickr\.com\//);
  });

  it("never fabricates ratings", () => {
    expect(organizationNode()).not.toHaveProperty("aggregateRating");
  });
});

describe("breadcrumbListNode", () => {
  const crumbs = [
    { label: "Home", href: "/" },
    { label: "Games", href: "/games" },
    { label: "Denver" }, // current page: no href
  ];

  it("mirrors the visible crumbs 1:1 with 1-based positions", () => {
    const node = breadcrumbListNode("/games/denver", crumbs) as unknown as {
      itemListElement: { position: number; name: string; item?: string }[];
    };
    expect(node.itemListElement.map((e) => e.position)).toEqual([1, 2, 3]);
    expect(node.itemListElement.map((e) => e.name)).toEqual([
      "Home",
      "Games",
      "Denver",
    ]);
    expect(node.itemListElement[0].item).toBe(SITE_URL);
    expect(node.itemListElement[1].item).toBe(`${SITE_URL}/games`);
  });

  it("omits the item URL on the final (current-page) crumb", () => {
    const node = breadcrumbListNode("/games/denver", crumbs) as unknown as {
      itemListElement: Record<string, unknown>[];
    };
    expect(node.itemListElement[2]).not.toHaveProperty("item");
  });

  it("anchors its @id to the page URL", () => {
    expect(breadcrumbListNode("/games/denver", crumbs)["@id"]).toBe(
      `${SITE_URL}/games/denver#breadcrumb`,
    );
  });
});

describe("faqPageNode", () => {
  const items = [
    { q: "How much does it cost?", a: "A flat price, shown up front." },
    { q: "Do I need to be good?", a: "No — all levels welcome." },
  ];

  it("builds one Question/Answer pair per visible FAQ item", () => {
    const node = faqPageNode("/", items) as unknown as {
      "@type": string;
      mainEntity: {
        "@type": string;
        name: string;
        acceptedAnswer: { "@type": string; text: string };
      }[];
    };
    expect(node["@type"]).toBe("FAQPage");
    expect(node.mainEntity).toHaveLength(2);
    expect(node.mainEntity[0].name).toBe(items[0].q);
    expect(node.mainEntity[0].acceptedAnswer.text).toBe(items[0].a);
    expect(node.mainEntity[1]["@type"]).toBe("Question");
    expect(node.mainEntity[1].acceptedAnswer["@type"]).toBe("Answer");
  });
});

describe("facilitiesServiceNode", () => {
  it("is provided by the site organization", () => {
    const node = facilitiesServiceNode({
      path: "/facilities",
      name: "kickr for facilities",
      description: "Turn empty field hours into booked pickup games.",
    });
    expect(node["@type"]).toBe("Service");
    expect(node.provider).toEqual({ "@id": ORG_ID });
    expect(node.url).toBe(`${SITE_URL}/facilities`);
  });
});

describe("venueNode", () => {
  const input = {
    path: "/venues/marina-turf",
    name: "Marina Turf",
    description: "Indoor 5-a-side turf.",
    address: {
      streetAddress: "1 Field Way",
      addressLocality: "Denver",
      addressRegion: "CO",
      postalCode: "80202",
      addressCountry: "US",
    },
    geo: { latitude: 39.75, longitude: -104.99 },
    amenities: ["Indoor turf", "Parking"],
  };

  it("builds a SportsActivityLocation with postal address and geo", () => {
    const node = venueNode(input) as unknown as {
      "@type": string;
      address: Record<string, unknown>;
      geo: Record<string, unknown>;
    };
    expect(node["@type"]).toBe("SportsActivityLocation");
    expect(node.address["@type"]).toBe("PostalAddress");
    expect(node.address.addressLocality).toBe("Denver");
    expect(node.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 39.75,
      longitude: -104.99,
    });
  });

  it("maps amenities to LocationFeatureSpecification entries", () => {
    const node = venueNode(input) as unknown as {
      amenityFeature: { "@type": string; name: string; value: boolean }[];
    };
    expect(node.amenityFeature).toHaveLength(2);
    expect(node.amenityFeature[0]).toEqual({
      "@type": "LocationFeatureSpecification",
      name: "Indoor turf",
      value: true,
    });
  });

  it("omits geo and amenityFeature when the data does not exist", () => {
    const bare = venueNode({ ...input, geo: undefined, amenities: [] });
    expect(bare).not.toHaveProperty("geo");
    expect(bare).not.toHaveProperty("amenityFeature");
  });
});

describe("itemListNode", () => {
  it("lists children with absolute URLs and 1-based positions", () => {
    const node = itemListNode("/games", [
      { name: "Denver", path: "/games/denver" },
      { name: "Austin", path: "/games/austin" },
    ]) as unknown as { itemListElement: { position: number; url: string }[] };
    expect(node.itemListElement[0].position).toBe(1);
    expect(node.itemListElement[1].url).toBe(`${SITE_URL}/games/austin`);
  });
});

describe("collectionPageNode / articleNode", () => {
  it("stamps dateModified from the record's updated field", () => {
    const pillar = collectionPageNode({
      path: "/resources/pickup-soccer",
      name: "Pickup soccer, explained",
      description: "Everything about playing pickup with kickr.",
      updated: "2026-07-19",
    });
    expect(pillar.dateModified).toBe("2026-07-19");
    expect(pillar.isPartOf).toEqual({ "@id": WEBSITE_ID });
  });

  it("attributes articles to the organization, never a fabricated person", () => {
    const article = articleNode({
      path: "/resources/pickup-soccer/what-to-bring",
      headline: "What to bring to a pickup soccer game",
      description: "The short kit list.",
      datePublished: "2026-07-19",
      updated: "2026-07-19",
    });
    expect(article.author).toEqual({ "@id": ORG_ID });
    expect(article.publisher).toEqual({ "@id": ORG_ID });
    expect(article.datePublished).toBe("2026-07-19");
    expect(article.dateModified).toBe("2026-07-19");
  });
});
