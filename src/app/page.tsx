import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, IconTile } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";

const playerValues = [
  {
    icon: "📅",
    title: "Games that actually run",
    body: "Every game shows a live roster and a minimum-to-play bar, so you know it’s on before you drive over.",
  },
  {
    icon: "⚡",
    title: "Book and play",
    body: "Find a nearby game, reserve your spot, pay in a tap with Apple Pay. Cancel with a fair, automatic refund.",
  },
  {
    icon: "🤝",
    title: "No skill gatekeeping",
    body: "We match on reliability and logistics — never on skill level. Everyone gets a game, all levels welcome.",
  },
];

const steps = [
  {
    title: "Find a game near you",
    body: "Browse pickup games by time and place. See who’s in and how many more it needs to run.",
  },
  {
    title: "Reserve your spot",
    body: "Claim a place and pay in a tap. Your spot is held the moment the game hits its minimum.",
  },
  {
    title: "Show up and play",
    body: "Rosters, waitlists, and refunds are handled for you. Just bring your boots.",
  },
];

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-90"
          style={{
            background:
              "radial-gradient(60% 60% at 50% 0%, rgba(28,168,97,0.14), transparent 70%), radial-gradient(50% 50% at 85% 20%, rgba(20,184,166,0.12), transparent 70%)",
          }}
        />
        <Section spacing="lg" className="text-center">
          <Badge dot>Pickup soccer, sorted</Badge>
          <h1 className="mx-auto mt-6 max-w-3xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
            Find your next{" "}
            <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">
              pickup game
            </span>
            .
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            kickr connects you with real, reliable pickup soccer near you — games
            that actually run, with fair pay and automatic refunds.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Badge>📱 iOS app — coming soon</Badge>
            <Button href="/facilities" variant="secondary" size="lg">
              Run a facility? →
            </Button>
          </div>
        </Section>
      </section>

      {/* Player value props */}
      <Section spacing="sm">
        <div className="grid gap-5 sm:grid-cols-3">
          {playerValues.map((v) => (
            <Card key={v.title}>
              <IconTile>{v.icon}</IconTile>
              <h3 className="mt-4 text-lg font-semibold">{v.title}</h3>
              <p className="mt-2 text-muted">{v.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      {/* How it works */}
      <Section>
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            From “is this game on?” to on the pitch.
          </h2>
        </div>
        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
                {i + 1}
              </div>
              <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* Secondary facilities path */}
      <Section spacing="sm">
        <div className="rounded-card bg-gradient-to-br from-brand to-brand-700 p-8 text-white shadow-soft sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Run a field or facility?
              </h2>
              <p className="mt-3 text-white/85">
                Turn your empty field hours into booked, paid pickup games. You set
                the price — kickr handles discovery, rosters, payments, and refunds.
              </p>
            </div>
            <Button
              href="/facilities"
              variant="secondary"
              size="lg"
              className="shrink-0"
            >
              See how it works
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
