import type { Metadata } from "next";
import { WaitlistForm } from "@/components/WaitlistForm";
import { Badge } from "@/components/ui/Badge";
import { Card, IconTile } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";

export const metadata: Metadata = {
  title: "For facilities",
  description:
    "Turn your empty field hours into booked, paid pickup games. kickr handles discovery, rosters, payments, and refunds — you set the wholesale price.",
  openGraph: {
    title: "kickr for facilities — fill your empty field hours",
    description:
      "Turn open field time into booked, paid pickup games. You set the price; kickr handles discovery, rosters, payments, and refunds.",
    url: "https://getkickr.com/facilities",
  },
};

const benefits = [
  {
    icon: "🗓️",
    title: "Publish in minutes",
    body: "Open up field time from your phone. kickr turns each slot into a discoverable pickup game players can book.",
  },
  {
    icon: "💳",
    title: "Payments handled",
    body: "Players pay a flat retail price at booking. You’re paid on your wholesale rate — no roster-wrangling, no cash at the door.",
  },
  {
    icon: "🔄",
    title: "Rosters & refunds, automatic",
    body: "Waitlists promote themselves, games that miss their minimum auto-cancel, and refunds go out without a support ticket.",
  },
  {
    icon: "📊",
    title: "Dead-hours insights",
    body: "See which slots fill and which sit empty, so you can price and schedule the hours that were going to waste.",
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

export default function FacilitiesPage() {
  return (
    <>
      {/* Hero */}
      <Section spacing="lg">
        <div className="max-w-2xl">
          <Badge dot>For facilities</Badge>
          <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Fill your empty field hours.
          </h1>
          <p className="mt-5 text-lg text-muted">
            kickr turns your open slots into booked, paid pickup games. You set the
            wholesale price — we handle discovery, rosters, payments, and refunds.
            Request early access and we’ll set your venue up.
          </p>
        </div>
      </Section>

      {/* Benefits */}
      <Section spacing="sm">
        <div className="grid gap-5 sm:grid-cols-2">
          {benefits.map((b) => (
            <Card key={b.title}>
              <IconTile>{b.icon}</IconTile>
              <h3 className="mt-4 text-lg font-semibold">{b.title}</h3>
              <p className="mt-2 text-muted">{b.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      {/* How it works */}
      <Section>
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Open field time in, booked games out.
          </h2>
        </div>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title}>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
                {i + 1}
              </div>
              <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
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
