import type { Metadata } from "next";
import { WaitlistForm } from "@/components/WaitlistForm";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, IconTile } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { FAQ } from "@/components/site/FAQ";
import {
  IconCalendarCheck,
  IconCard,
  IconChart,
  IconRefresh,
} from "@/components/ui/icons";
import { facilityFaqs as staticFacilityFaqs } from "@/content/faqs";
import { JsonLd } from "@/lib/seo/JsonLd";
import {
  graph,
  faqPageNode,
  breadcrumbListNode,
  facilitiesServiceNode,
} from "@/lib/seo/schema";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";
import { publicClient } from "@/lib/supabase/public";
import { listFaqs } from "@/lib/db/seo";

// Editable in /seo → revalidated on save; this is a time-based backstop.
export const revalidate = 300;

const baseMetadata: Metadata = {
  title: "For facilities",
  description:
    "Partner with kickr to bring reliable pickup soccer to your fields. You pick the hours, we bring the players and run the logistics, and you’re paid for every game we run.",
  alternates: { canonical: "/facilities" },
  openGraph: {
    title: "kickr for facilities — fill your fields with pickup soccer",
    description:
      "Partner with kickr to fill your open field hours with reliable pickup games. We bring the players and run the logistics; you’re paid for every game we run.",
    url: "https://getkickr.com/facilities",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/facilities", baseMetadata);
}

/** DB-backed FAQs (mapped to the {q,a} shape FAQ/faqPageNode expect), falling
 *  back to the static snapshot on any DB hiccup. */
async function loadFacilityFaqs() {
  try {
    const rows = await listFaqs(publicClient, "facilities");
    if (rows.length === 0) return staticFacilityFaqs;
    return rows.map((r) => ({ q: r.question, a: r.answer }));
  } catch {
    return staticFacilityFaqs;
  }
}

const benefits = [
  {
    Icon: IconCalendarCheck,
    title: "You set the hours",
    body: "Open only the hours you want to fill, at the times that suit you. Until a game is confirmed the hour is still yours to book — we don’t tie up field time we haven’t filled.",
  },
  {
    Icon: IconCard,
    title: "Paid for every game we run",
    body: "You’re paid for each confirmed game, on a regular schedule after it’s played. No deposits, no setup fee, no subscription, no software to buy.",
  },
  {
    Icon: IconRefresh,
    title: "We run the logistics",
    body: "Discovery, rosters, waitlists, reminders, and refunds are all handled. You just keep the lights on.",
  },
  {
    Icon: IconChart,
    title: "See what’s working",
    body: "See which hours draw the most players, so you can shape your schedule around real demand.",
  },
];

const partnership = [
  {
    step: "You open the hours",
    body: "Tell us the field time you’d like to fill. You choose the slots, formats, and times — nothing goes live without you.",
  },
  {
    step: "We bring the games",
    body: "kickr surfaces your open hours to players nearby and fills them with real, reliable pickup games.",
  },
  {
    step: "You’re paid for every game",
    body: "You’re paid for each confirmed game on a regular schedule after it’s played. No cash at the door, no chasing anyone.",
  },
];

const steps = [
  {
    title: "Tell us about your facility",
    body: "Tell us about your venue below and we’ll set it up — fields, hours, and formats.",
  },
  {
    title: "Open your first hours",
    body: "Release the field time you’d like to fill. Each slot becomes a bookable pickup game.",
  },
  {
    title: "We fill them with games",
    body: "Players discover, book, and play. You keep your fields active and get paid for every game that runs.",
  },
];

export default async function FacilitiesPage() {
  const facilityFaqs = await loadFacilityFaqs();

  return (
    <>
      <JsonLd
        data={graph(
          facilitiesServiceNode({
            path: "/facilities",
            name: "kickr for facilities",
            description:
              "Turn your empty field hours into booked, paid pickup games. kickr handles discovery, rosters, payments, and refunds — you set your price.",
          }),
          faqPageNode("/facilities", facilityFaqs),
          breadcrumbListNode("/facilities", [
            { label: "Home", href: "/" },
            { label: "For facilities" },
          ]),
        )}
      />
      {/* Hero */}
      <Section spacing="lg">
        <Reveal className="max-w-2xl">
          <Badge dot>For facilities</Badge>
          <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Fill your fields with reliable pickup soccer.
          </h1>
          <p className="mt-5 text-lg text-muted">
            kickr partners with indoor soccer facilities to turn open field time
            into real, confirmed pickup games. You pick the hours. We bring the
            players, run the game, and pay you for it — and we don’t put a game on
            the schedule unless we think we can fill it.
          </p>
          <div className="mt-8">
            <Button href="#request-access" size="lg">
              Start with one hour
            </Button>
          </div>
        </Reveal>
      </Section>

      {/* Benefits */}
      <Section spacing="sm">
        <div className="grid gap-5 sm:grid-cols-2">
          {benefits.map((b, i) => (
            <Reveal key={b.title} delay={i * 80}>
              <Card interactive className="h-full">
                <IconTile>
                  <b.Icon />
                </IconTile>
                <h2 className="mt-4 text-lg font-semibold">{b.title}</h2>
                <p className="mt-2 text-muted">{b.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Simple and on your terms */}
      <Section>
        <Reveal className="max-w-2xl">
          <Eyebrow>How the partnership works</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            We bring the games. You stay in control.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {partnership.map((m, i) => (
            <Reveal key={m.step} delay={i * 90}>
              <Card className="h-full">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/12 text-base font-bold text-brand">
                  {i + 1}
                </div>
                <h3 className="mt-4 text-lg font-semibold">{m.step}</h3>
                <p className="mt-2 text-muted">{m.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* How it works */}
      <Section spacing="sm">
        <Reveal className="max-w-2xl">
          <Eyebrow>Getting set up</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Open field time in, booked games out.
          </h2>
        </Reveal>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {steps.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 90}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-base font-bold text-white shadow-soft">
                {i + 1}
              </div>
              <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </Section>

      {/* FAQ */}
      <Section spacing="sm">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal className="max-w-sm">
            <Eyebrow>Facility FAQ</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              The details that matter.
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <FAQ items={facilityFaqs} />
          </Reveal>
        </div>
      </Section>

      {/* Waitlist */}
      <Section id="request-access">
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <div>
            <Eyebrow>Partner with kickr</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Bring kickr to your facility.
            </h2>
            <p className="mt-4 text-lg text-muted">
              Start with a single hour. Tell us about your venue and the times
              you’d like to fill, and we’ll reach out.
            </p>
            <ul className="mt-6 space-y-3 text-foreground">
              {[
                "We bring the players — you open the hours",
                "Paid for every game we run, after it’s played",
                "Nothing owed if an hour doesn’t fill — it goes back to you",
                "Rosters, waitlists, reminders, and refunds handled",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span className="mt-1 text-brand">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <WaitlistForm />
        </div>
      </Section>
    </>
  );
}
