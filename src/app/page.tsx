import type { Metadata } from "next";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, IconTile } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { FAQ } from "@/components/site/FAQ";
import { PhoneMockup } from "@/components/site/PhoneMockup";
import { AppWalkthrough } from "@/components/site/AppWalkthrough";
import { WhyPlay } from "@/components/site/WhyPlay";
import { VenueGuarantee } from "@/components/site/VenueGuarantee";
import { LaunchBanner } from "@/components/site/LaunchBanner";
import { APP_STORE_URL } from "@/lib/appLinks";
import {
  IconBolt,
  IconCalendarCheck,
  IconUsers,
} from "@/components/ui/icons";
import { playerFaqs as staticPlayerFaqs } from "@/content/faqs";
import { JsonLd } from "@/lib/seo/JsonLd";
import { graph, faqPageNode, breadcrumbListNode } from "@/lib/seo/schema";
import { applyPageMetaOverride } from "@/lib/seo/pageMeta";
import { publicClient } from "@/lib/supabase/public";
import { listFaqs } from "@/lib/db/seo";

// Editable in /seo → revalidated on save; this is a time-based backstop.
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return applyPageMetaOverride("/", { alternates: { canonical: "/" } });
}

/** DB-backed FAQs (mapped to the {q,a} shape FAQ/faqPageNode expect), falling
 *  back to the static snapshot on any DB hiccup. */
async function loadPlayerFaqs() {
  try {
    const rows = await listFaqs(publicClient, "home");
    if (rows.length === 0) return staticPlayerFaqs;
    return rows.map((r) => ({ q: r.question, a: r.answer }));
  } catch {
    return staticPlayerFaqs;
  }
}

const playerValues = [
  {
    Icon: IconCalendarCheck,
    title: "Games that actually run",
    body: "Every game shows a live roster and a minimum-to-play bar, so you know it’s on before you drive over.",
  },
  {
    Icon: IconBolt,
    title: "Book and play",
    body: "Find a nearby game, reserve your spot, pay in a tap with Apple Pay. Cancel in time and the refund is automatic.",
  },
  {
    Icon: IconUsers,
    title: "Know the level before you book",
    body: "Every game shows the level it’s actually being played at, so you can pick the right one. All levels play — you just never have to guess which room you’re walking into.",
  },
];

export default async function Home() {
  const playerFaqs = await loadPlayerFaqs();

  return (
    <>
      <JsonLd
        data={graph(
          faqPageNode("/", playerFaqs),
          breadcrumbListNode("/", [{ label: "Home" }]),
        )}
      />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              "radial-gradient(60% 55% at 50% -5%, rgba(28,168,97,0.16), transparent 70%), radial-gradient(45% 45% at 85% 15%, rgba(14,158,134,0.14), transparent 70%), radial-gradient(40% 40% at 12% 25%, rgba(28,168,97,0.08), transparent 70%)",
          }}
        />
        <Section spacing="lg">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-8">
            {/* Copy */}
            <div className="text-center lg:text-left">
              <Reveal>
                <Badge dot>Pickup soccer, confirmed</Badge>
              </Reveal>
              <Reveal delay={60}>
                <h1 className="mx-auto mt-6 max-w-xl text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:mx-0">
                  Pickup soccer that{" "}
                  <span className="bg-gradient-to-r from-brand to-accent bg-clip-text text-transparent">
                    actually happens
                  </span>
                </h1>
              </Reveal>
              <Reveal delay={120}>
                <p className="mx-auto mt-5 max-w-md text-lg text-muted lg:mx-0">
                  Find a game near you, reserve your spot, and show up knowing
                  it’s on. Every venue confirmed, every roster real, refunds
                  automatic.
                </p>
              </Reveal>
              <Reveal delay={180}>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                  <Button href={APP_STORE_URL} size="lg">
                    Download on iPhone
                  </Button>
                  <Button href="/facilities" variant="secondary" size="lg">
                    Run a facility? →
                  </Button>
                </div>
              </Reveal>
            </div>

            {/* Device */}
            <Reveal delay={160} className="flex justify-center lg:justify-end">
              <PhoneMockup animated />
            </Reveal>
          </div>
        </Section>
      </section>

      {/* Player value props */}
      <Section spacing="sm">
        <div className="grid gap-5 sm:grid-cols-3">
          {playerValues.map((v, i) => (
            <Reveal key={v.title} delay={i * 90}>
              <Card interactive className="h-full">
                <IconTile>
                  <v.Icon />
                </IconTile>
                <h2 className="mt-4 text-lg font-semibold">{v.title}</h2>
                <p className="mt-2 text-muted">{v.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Reliability — the "lock it in" idea */}
      <Section>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <Reveal className="max-w-xl">
            <Eyebrow>No more no-shows</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Know it’s on before you leave the house.
            </h2>
            <p className="mt-4 text-lg text-muted">
              Flaky group chats and half-empty fields are the reason pickup
              falls apart. Every kickr game has a live roster and a minimum to
              play — once it fills, it’s locked. If it doesn’t, it’s off and
              you’re refunded. No guessing, no wasted trips.
            </p>
          </Reveal>

          {/* Product visual: a game filling up */}
          <Reveal delay={120}>
            <Card className="p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted">Tonight · 7:00 PM</p>
                  <p className="mt-0.5 font-semibold">Front Range Fieldhouse · 5-a-side</p>
                </div>
                <Badge live>Filling up</Badge>
              </div>
              <div className="mt-5 h-3 overflow-hidden rounded-full bg-brand/12">
                <div className="relative h-full w-[70%] overflow-hidden rounded-full bg-gradient-to-r from-brand to-accent shine-sweep" />
              </div>
              <p className="mt-3 text-sm text-muted">
                7 of 10 in —{" "}
                <span className="font-semibold text-foreground">
                  3 more to lock it in
                </span>
              </p>
              <div className="mt-5 flex items-center gap-3">
                <div className="flex -space-x-2">
                  {["A", "M", "J", "R", "K"].map((initial, i) => (
                    <span
                      key={i}
                      className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-card bg-brand/15 text-xs font-semibold text-brand-600"
                    >
                      {initial}
                    </span>
                  ))}
                </div>
                <span className="text-sm text-muted">+2 on the waitlist</span>
              </div>
            </Card>
          </Reveal>
        </div>
      </Section>

      {/* The reliability promise, stated as checkable commitments */}
      <VenueGuarantee />

      {/* How it works — app walkthrough */}
      <AppWalkthrough />

      {/* Why play with us */}
      <WhyPlay />

      {/* FAQ */}
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal className="max-w-sm">
            <Eyebrow>Good to know</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Questions, answered.
            </h2>
            <p className="mt-4 text-muted">
              Still curious? Email{" "}
              <a
                href="mailto:hello@getkickr.com"
                className="font-medium text-brand hover:text-brand-600"
              >
                hello@getkickr.com
              </a>
              .
            </p>
          </Reveal>
          <Reveal delay={120}>
            <FAQ items={playerFaqs} />
          </Reveal>
        </div>
      </Section>

      {/* Big launch CTA banner */}
      <LaunchBanner />
    </>
  );
}
