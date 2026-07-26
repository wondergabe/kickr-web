import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { PhoneMockup } from "@/components/site/PhoneMockup";
import { AppStoreBadges } from "@/components/site/AppStoreBadges";
import { IconCheck } from "@/components/ui/icons";

const trust = ["Every venue confirmed", "Refunds to your card", "Real players, no filler"];

/** Faint soccer-ball watermark — echoes the app's game-detail header. */
function BallWatermark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      className={className}
    >
      <circle cx="100" cy="100" r="92" />
      <path d="M100 46 L146 80 L128 134 L72 134 L54 80 Z" />
      <path d="M100 46 V16 M146 80 L182 66 M128 134 L152 172 M72 134 L48 172 M54 80 L18 66" />
      <path d="M100 46 L72 134 M100 46 L128 134 M146 80 L54 80 M146 80 L128 134 M54 80 L72 134" />
    </svg>
  );
}

/** A small floating glass chip that hovers near the device. */
function FloatingChip({
  className,
  float,
  children,
}: {
  className?: string;
  float?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`absolute z-20 rounded-2xl border border-white/25 bg-white/12 px-3.5 py-2.5 text-white shadow-[0_16px_40px_-16px_rgba(0,0,0,0.5)] backdrop-blur-md ${float ?? ""} ${className ?? ""}`}
    >
      {children}
    </div>
  );
}

/**
 * The page's closing call to action — a full-bleed, immersive launch banner.
 * Deep brand-green gradient, ball watermark, a tilted device with floating
 * confirmation chips, and the "notify me / coming soon" CTA. Sits directly
 * above the footer as the page's punchy sign-off.
 */
export function LaunchBanner() {
  return (
    <section id="get-app" className="relative overflow-hidden bg-brand-700 text-white">
      {/* Layered background */}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(135deg, #0f6b3f 0%, #1ca861 46%, #0e9e86 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(60% 60% at 82% 18%, rgba(255,255,255,0.22), transparent 60%), radial-gradient(50% 50% at 6% 90%, rgba(0,0,0,0.28), transparent 60%)",
        }}
      />
      <BallWatermark className="pointer-events-none absolute -right-16 -top-24 h-[420px] w-[420px] text-white/10" />

      <Container className="relative">
        <div className="grid items-center gap-16 py-20 sm:py-28 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
          {/* Copy + CTA */}
          <div className="text-center lg:text-left">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold ring-1 ring-white/25 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
                Now on iPhone
              </span>
            </Reveal>
            <Reveal delay={80}>
              <h2 className="mt-6 text-balance text-4xl font-extrabold leading-[1.03] tracking-tight sm:text-5xl lg:text-6xl">
                Your next game is
                <br className="hidden sm:block" /> already forming.
              </h2>
            </Reveal>
            <Reveal delay={140}>
              <p className="mx-auto mt-5 max-w-lg text-lg text-white/85 lg:mx-0">
                Best friends have met, teams have formed, and group chats have
                been born on the pitch. Download kickr and find your first game
                near you.
              </p>
            </Reveal>

            <Reveal delay={200}>
              <div className="mt-9 flex flex-col items-center gap-3 lg:items-start">
                <AppStoreBadges
                  tone="light"
                  className="shadow-[0_18px_40px_-16px_rgba(0,0,0,0.55)]"
                />
                <p className="text-sm text-white/70">Free to download · iPhone</p>
              </div>
            </Reveal>

            <Reveal delay={260}>
              <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 lg:justify-start">
                {trust.map((t) => (
                  <li key={t} className="flex items-center gap-2 text-sm font-semibold text-white/90">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20">
                      <IconCheck className="h-3 w-3" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* Device with floating chips */}
          <Reveal delay={160} className="relative flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[300px]">
              {/* Glow */}
              <div className="absolute -inset-10 -z-10 rounded-full bg-white/20 blur-3xl" />

              <div className="motion-safe:float-slow lg:rotate-[4deg]">
                <PhoneMockup />
              </div>

              {/* Floating confirmation chips */}
              <FloatingChip
                float="motion-safe:float-slower"
                className="-left-4 top-10 sm:-left-8"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-brand">
                    <IconCheck className="h-4 w-4" />
                  </span>
                  <div className="text-left leading-tight">
                    <p className="text-[13px] font-bold">You’re in</p>
                    <p className="text-[11px] text-white/75">Front Range Fieldhouse</p>
                  </div>
                </div>
              </FloatingChip>

              <FloatingChip
                float="motion-safe:float-slow"
                className="-right-2 bottom-12 sm:-right-6"
              >
                <div className="text-left leading-tight">
                  <p className="text-[11px] font-semibold text-white/75">
                    Locked in
                  </p>
                  <p className="text-[15px] font-extrabold">10/10 players</p>
                </div>
              </FloatingChip>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
