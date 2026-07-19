import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, IconTile } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { FAQ } from "@/components/site/FAQ";
import { DataTable, type Column } from "@/components/content/DataTable";
import { AppStoreBadges } from "@/components/site/AppStoreBadges";
import { hostFaqs } from "@/content/faqs";
import { APP_STORE_URL } from "@/lib/appLinks";
import {
  IconCalendarCheck,
  IconUsers,
  IconCard,
  IconRefresh,
} from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Host a game",
  description:
    "Host pickup soccer without the admin. Pick a field, set the time, and publish — kickr handles discovery, rosters, payments, and refunds. Download on iPhone.",
  openGraph: {
    title: "Host a pickup game with kickr",
    description:
      "Pick a field, set the time, and publish. kickr handles discovery, rosters, payments, and refunds — you just bring the ball.",
    url: "https://getkickr.com/host",
  },
};

const perks = [
  {
    Icon: IconCalendarCheck,
    title: "You set the game",
    body: "Pick the field, time, and format. Choose the skill level and how many players you need — it’s your game.",
  },
  {
    Icon: IconUsers,
    title: "kickr fills the roster",
    body: "Your game surfaces to players nearby who are looking to play. Waitlists promote themselves as spots free up.",
  },
  {
    Icon: IconCard,
    title: "No money to handle",
    body: "Players pay in the app when they join. No cash at the door, no chasing anyone, no reconciliation.",
  },
  {
    Icon: IconRefresh,
    title: "Zero admin",
    body: "Reminders, no-shows, and refunds are automatic. If the game misses its minimum, it cancels and everyone’s refunded.",
  },
];

const steps = [
  {
    title: "Set up your game",
    body: "Download kickr, then pick a field, time, and format. Set the skill level and how many players it needs to run.",
  },
  {
    title: "Players find and join",
    body: "Your game goes live for players near you. Rosters and waitlists manage themselves, and players pay in-app.",
  },
  {
    title: "Show up and play",
    body: "kickr sends reminders and handles no-shows and refunds. You just bring the ball and kick off.",
  },
];

// Who-does-what split — a semantic table, not a bullet list, so it stays
// extractable. "You" = the host; "kickr" = the app.
const splitColumns: Column[] = [
  { key: "task", header: "Task", rowHeader: true },
  { key: "who", header: "Handled by" },
];

const You = () => (
  <span className="font-semibold text-foreground">You</span>
);
const Kickr = () => (
  <span className="font-semibold text-brand-600">kickr</span>
);

const splitRows = [
  { task: "Pick the field, time & format", who: <You /> },
  { task: "Set the skill level & vibe", who: <You /> },
  { task: "Show up and kick off", who: <You /> },
  { task: "Finding players nearby", who: <Kickr /> },
  { task: "Collecting payments", who: <Kickr /> },
  { task: "Rosters & waitlists", who: <Kickr /> },
  { task: "Reminders, no-shows & refunds", who: <Kickr /> },
];

export default function HostPage() {
  return (
    <>
      {/* Hero */}
      <Section spacing="lg">
        <Reveal className="max-w-2xl">
          <Badge dot>Host a game</Badge>
          <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
            Host a game. Get everyone on the pitch.
          </h1>
          <p className="mt-5 text-lg text-muted">
            Hosting a pickup game on kickr takes a couple of taps: pick a field,
            set the time, and publish. kickr handles discovery, rosters,
            payments, and refunds — you just bring the ball.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button href={APP_STORE_URL} size="lg">
              Download on iPhone
            </Button>
            <Button href="/" variant="secondary" size="lg">
              Just want to play? →
            </Button>
          </div>
        </Reveal>
      </Section>

      {/* Why host */}
      <Section spacing="sm">
        <div className="grid gap-5 sm:grid-cols-2">
          {perks.map((p, i) => (
            <Reveal key={p.title} delay={i * 80}>
              <Card interactive className="h-full">
                <IconTile>
                  <p.Icon />
                </IconTile>
                <h2 className="mt-4 text-lg font-semibold">{p.title}</h2>
                <p className="mt-2 text-muted">{p.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Who does what */}
      <Section>
        <Reveal className="max-w-2xl">
          <Eyebrow>Who does what</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            You bring the game together. kickr runs the logistics.
          </h2>
          <p className="mt-4 text-lg text-muted">
            Hosting is about getting people on the pitch — not paperwork. Here’s
            how the work splits up.
          </p>
        </Reveal>
        <Reveal delay={120} className="mt-8">
          <DataTable
            columns={splitColumns}
            rows={splitRows}
            caption="How hosting a kickr game splits between the host and the app."
            captionSrOnly
          />
        </Reveal>
      </Section>

      {/* How to host */}
      <Section spacing="sm">
        <Reveal className="max-w-2xl">
          <Eyebrow>How to host</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            From an idea to kickoff, in three steps.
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
            <Eyebrow>Host FAQ</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Everything a first-time host asks.
            </h2>
          </Reveal>
          <Reveal delay={120}>
            <FAQ items={hostFaqs} />
          </Reveal>
        </div>
      </Section>

      {/* Download CTA */}
      <Section spacing="md">
        <Reveal>
          <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-brand to-accent px-6 py-14 text-center text-white shadow-soft sm:px-14 sm:py-16">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full opacity-20"
              aria-hidden="true"
              style={{
                background:
                  "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.55), transparent 62%)",
              }}
            />
            <div className="relative mx-auto max-w-xl">
              <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                Get a game on the calendar.
              </h2>
              <p className="mx-auto mt-3 max-w-md text-lg text-white/85">
                Download kickr, create your first game, and let players near you
                fill it out.
              </p>
              <div className="mt-8 flex flex-col items-center gap-3">
                <AppStoreBadges tone="light" />
                <p className="text-sm text-white/70">Free to download · iPhone</p>
              </div>
            </div>
          </div>
        </Reveal>
      </Section>
    </>
  );
}
