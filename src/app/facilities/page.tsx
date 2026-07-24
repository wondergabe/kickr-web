import type { Metadata } from "next";
import { WaitlistForm } from "@/components/WaitlistForm";
import { Badge } from "@/components/ui/Badge";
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

// Editable in /admin/seo → revalidated on save; this is a time-based backstop.
export const revalidate = 300;

const baseMetadata: Metadata = {
  title: "For facilities",
  description:
    "Turn your empty field hours into booked, paid pickup games. kickr handles discovery, rosters, payments, and refunds — you set your price.",
  alternates: { canonical: "/facilities" },
  openGraph: {
    title: "kickr for facilities — fill your empty field hours",
    description:
      "Turn open field time into booked, paid pickup games. You set the price; kickr handles discovery, rosters, payments, and refunds.",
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
    title: "Publish in minutes",
    body: "Open up field time from your phone. kickr turns each slot into a discoverable pickup game players can book.",
  },
  {
    Icon: IconCard,
    title: "Payments handled",
    body: "Players pay when they book. You’re paid for every game that runs — no roster-wrangling, no cash at the door.",
  },
  {
    Icon: IconRefresh,
    title: "Rosters & refunds, automatic",
    body: "Waitlists promote themselves, games that miss their minimum auto-cancel, and refunds go out without a support ticket.",
  },
  {
    Icon: IconChart,
    title: "Dead-hours insights",
    body: "See which slots fill and which sit empty, so you can price and schedule the hours that were going to waste.",
  },
];

const money = [
  {
    step: "You set the details",
    body: "Publish the field time you want to fill, at the times and prices that work for you. Nothing goes live without you.",
  },
  {
    step: "We fill the slots",
    body: "Discovery, rosters, and waitlists are handled — your open hours become booked pickup games.",
  },
  {
    step: "You get paid",
    body: "Steady payouts on a regular schedule. No cash at the door, no chasing players, no reconciliation.",
  },
];

const steps = [
  {
    title: "Tell us about your facility",
    body: "Request access below. We’ll set your venue up and map your fields, hours, and pricing.",
  },
  {
    title: "Publish your open slots",
    body: "Release the field time you want to fill. Each slot becomes a bookable pickup game.",
  },
  {
    title: "Watch empty hours fill",
    body: "Players discover, book, and pay. You keep your fields busy and get paid on your terms.",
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
            Fill your empty field hours.
          </h1>
          <p className="mt-5 text-lg text-muted">
            kickr turns your open slots into booked, paid pickup games. You set your
            price — we handle discovery, rosters, payments, and refunds.
            Request early access and we’ll set your venue up.
          </p>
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
          <Eyebrow>Simple and on your terms</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            You stay in control.
          </h2>
        </Reveal>
        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {money.map((m, i) => (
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
            <Eyebrow>Early access</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Get your facility on kickr.
            </h2>
            <p className="mt-4 text-lg text-muted">
              We’re onboarding facilities now. Tell us about your venue and we’ll
              reach out to get you set up.
            </p>
            <ul className="mt-6 space-y-3 text-foreground">
              {[
                "Publish open field time in minutes",
                "Automatic rosters, waitlists, and refunds",
                "Dead-hours insights so you price smart",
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
