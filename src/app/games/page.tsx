import type { Metadata } from "next";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Breadcrumbs, type Crumb } from "@/components/content/Breadcrumbs";
import { QuickAnswer } from "@/components/content/QuickAnswer";
import { HubIndex } from "@/components/content/HubIndex";
import { publishableCities } from "@/content/cities";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  breadcrumbListNode,
  itemListNode,
  type JsonLdNode,
} from "@/lib/seo/schema";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";

const baseMetadata: Metadata = {
  title: "Pickup soccer games by city",
  description:
    "Find reliable pickup soccer near you. kickr city guides list real bookable games and venues — going live city by city as we launch.",
  alternates: { canonical: "/games" },
  openGraph: {
    title: "Pickup soccer games by city · kickr",
    description:
      "City guides to real, bookable pickup soccer — live rosters, flat prices, automatic refunds.",
    url: "https://getkickr.com/games",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/games", baseMetadata);
}

const crumbs: Crumb[] = [{ label: "Home", href: "/" }, { label: "Games" }];

export default function GamesIndexPage() {
  const cities = publishableCities();

  const nodes: JsonLdNode[] = [breadcrumbListNode("/games", crumbs)];
  if (cities.length > 0) {
    nodes.push(
      itemListNode(
        "/games",
        cities.map((c) => ({
          name: `Pickup soccer in ${c.name}`,
          path: `/games/${c.slug}`,
        })),
      ),
    );
  }

  return (
    <>
      <JsonLd data={graph(...nodes)} />
      <Section spacing="lg">
        <Breadcrumbs items={crumbs} />
        <Eyebrow>Find a game</Eyebrow>
        <h1 className="mt-3 max-w-2xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          Pickup soccer games by city
        </h1>
        <QuickAnswer className="mt-8 max-w-2xl">
          kickr lists real, bookable pickup soccer games city by city. Every
          game shows a live roster and a minimum to run — if it doesn’t fill,
          it’s cancelled and everyone is refunded automatically.
        </QuickAnswer>
      </Section>

      <Section spacing="sm">
        {cities.length > 0 ? (
          <>
            <h2 className="text-2xl font-bold tracking-tight">Live cities</h2>
            <HubIndex
              className="mt-6"
              items={cities.map((c) => ({
                href: `/games/${c.slug}`,
                title: `Pickup soccer in ${c.name}`,
                description: c.metaDescription,
              }))}
            />
          </>
        ) : (
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight">
              Launching city by city
            </h2>
            <p className="mt-4 text-lg text-muted">
              No city guides are live yet — we publish one only when its games
              and venues are real, so you never book into a ghost town. Get the
              app to see games near you the moment your city goes live.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/#get-app">Get the app</Button>
              <Button href="/facilities" variant="secondary">
                Run a facility? List your fields
              </Button>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
