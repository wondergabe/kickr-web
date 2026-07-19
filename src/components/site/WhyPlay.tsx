import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Button } from "@/components/ui/Button";
import { PhoneMockup } from "@/components/site/PhoneMockup";
import { APP_STORE_URL } from "@/lib/appLinks";

const reasons = [
  {
    n: 1,
    title: "Easy and convenient",
    body: "Games every day you can join in just a few taps — no group chats to wrangle.",
  },
  {
    n: 2,
    title: "Zero commitment",
    body: "Play your favorite sport without the pressure of leagues or season-long sign-ups.",
  },
  {
    n: 3,
    title: "No uncertainty",
    body: "We handle the rosters, payments, and refunds — so you can relax and just play.",
  },
];

/**
 * A dark, full-bleed "why play with us" band — the app on the left, three
 * reasons and a download CTA on the right. High-contrast break from the warm
 * beige sections around it.
 */
export function WhyPlay() {
  return (
    <section className="bg-foreground py-16 text-white sm:py-24">
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Device */}
          <Reveal className="flex justify-center lg:justify-start">
            <PhoneMockup />
          </Reveal>

          {/* Reasons */}
          <div>
            <Reveal>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Why play with us?
              </h2>
            </Reveal>
            <div className="mt-8 space-y-7">
              {reasons.map((r, i) => (
                <Reveal key={r.title} delay={i * 100}>
                  <div className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                      {r.n}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold">{r.title}</h3>
                      <p className="mt-1 text-white/70">{r.body}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal delay={320}>
              <Button href={APP_STORE_URL} size="lg" className="mt-10">
                Download on iPhone
              </Button>
            </Reveal>
          </div>
        </div>
      </Container>
    </section>
  );
}
