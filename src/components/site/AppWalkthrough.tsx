import { Section, Eyebrow } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { IconPitch, IconNavArrow } from "@/components/ui/icons";

/** A small phone frame for the walkthrough — one representative app screen. */
function MiniPhone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[210px]" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-b from-brand/20 via-accent/8 to-transparent blur-2xl" />
      <div className="relative aspect-[210/440] rounded-[2.1rem] bg-foreground p-2 shadow-[0_28px_56px_-24px_rgba(11,11,12,0.5)] ring-1 ring-black/5">
        <div className="relative h-full w-full overflow-hidden rounded-[1.7rem] bg-background">
          <div className="absolute left-1/2 top-2 z-20 h-[16px] w-[54px] -translate-x-1/2 rounded-full bg-foreground" />
          <div className="flex h-full flex-col px-3 pb-3 pt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* — Screen 1: the games feed — */
const feed = [
  { venue: "Front Range Fieldhouse", time: "7:00 PM", meta: "5v5 · 0.8 mi", count: "7/10" },
  { venue: "Summit Indoor Soccer", time: "8:30 PM", meta: "7v7 · 2.4 mi", count: "9/14" },
  { venue: "Foothills Sports Dome", time: "9:15 PM", meta: "5v5 · 3.1 mi", count: "4/10" },
];

function ScreenFind() {
  return (
    <MiniPhone>
      <p className="text-[10px] font-medium text-muted">Games near you</p>
      <p className="text-[15px] font-extrabold tracking-tight">Today</p>
      <div className="mt-2.5 space-y-2">
        {feed.map((g) => (
          <div key={g.venue} className="rounded-xl bg-card p-2.5 shadow-soft">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand/12 text-brand">
                <IconPitch className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-bold leading-tight">
                  {g.venue}
                </p>
                <p className="text-[9px] text-muted">{g.meta}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-brand-600">{g.time}</p>
                <p className="flex items-center justify-end gap-0.5 text-[9px] text-muted">
                  <IconNavArrow className="h-2 w-2" />
                  {g.count}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </MiniPhone>
  );
}

/* — Screen 2: who's playing — */
const roster = [
  { n: "Sid R.", t: "bg-brand text-white", host: true },
  { n: "Andy K.", t: "bg-accent text-white" },
  { n: "Maya D.", t: "bg-brand-700 text-white" },
  { n: "Cam M.", t: "bg-foreground text-white" },
  { n: "Chris Z.", t: "bg-brand text-white" },
  { n: "Elliot R.", t: "bg-accent text-white" },
  { n: "Dass L.", t: "bg-brand-700 text-white" },
  { n: "Jacob B.", t: "bg-foreground text-white" },
];

function ScreenJoin() {
  return (
    <MiniPhone>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-extrabold tracking-tight">
          Who&apos;s playing
        </p>
        <span className="text-[9px] font-medium text-muted">8/14 in</span>
      </div>
      <div className="mt-2.5 grid flex-1 grid-cols-2 content-start gap-x-2 gap-y-2">
        {roster.map((p) => (
          <div key={p.n} className="flex items-center gap-1.5">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[8px] font-bold ${p.t}`}
            >
              {p.n.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[9px] font-semibold leading-none">
                {p.n}
              </p>
              {p.host && (
                <p className="text-[7px] font-bold uppercase tracking-wide text-brand-600">
                  Host
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
      <button className="mt-2 w-full rounded-full bg-brand py-2 text-[11px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(28,168,97,0.7)]">
        Join game
      </button>
    </MiniPhone>
  );
}

/* — Screen 3: your host — */
function ScreenPlay() {
  return (
    <MiniPhone>
      <p className="text-[10px] font-medium text-muted">Your host</p>
      <div className="mt-2 flex flex-col items-center rounded-2xl bg-card p-3 shadow-soft">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand to-accent text-lg font-black text-white">
          AR
        </span>
        <p className="mt-2 text-[12px] font-extrabold">Anthony R.</p>
        <p className="text-[9px] text-muted">Hosted 24 games · 4.9 ★</p>
        <p className="mt-2 text-center text-[9px] leading-snug text-muted">
          Grew up playing and loves the beautiful game. Makes sure every match
          kicks off on time.
        </p>
      </div>
      <div className="mt-2 rounded-xl bg-brand/8 p-2.5">
        <p className="text-[9px] font-semibold text-brand-700">
          You&apos;re confirmed for Front Range Fieldhouse
        </p>
        <p className="text-[8px] text-muted">Tonight · 7:00 PM · bring your boots</p>
      </div>
      <div className="flex-1" />
      <button className="w-full rounded-full bg-brand py-2 text-[11px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(28,168,97,0.7)]">
        Message the group
      </button>
    </MiniPhone>
  );
}

const steps = [
  {
    n: 1,
    title: "Browse games nearby",
    body: "Open the app, pick your city and sport, and see every game running near you today.",
    Screen: ScreenFind,
  },
  {
    n: 2,
    title: "Join the game",
    body: "Check who’s already in, grab your spot in a tap, and invite friends to fill it out.",
    Screen: ScreenJoin,
  },
  {
    n: 3,
    title: "Show up and play",
    body: "Meet your host — they keep the game running. Rosters and refunds are handled, so you just play.",
    Screen: ScreenPlay,
  },
];

/**
 * "How it works" — a three-step walkthrough of the app basics, each paired with
 * a real screen: find a game, join it, then show up and play.
 */
export function AppWalkthrough() {
  return (
    <Section spacing="md">
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          From “is this game on?” to on the pitch.
        </h2>
        <p className="mt-4 text-lg text-muted">
          Play soccer when and where you want to. No hassle, no commitment —
          find a game, join it, and show up.
        </p>
      </Reveal>

      <div className="mt-14 grid gap-12 sm:grid-cols-3 sm:gap-8">
        {steps.map((step, i) => (
          <Reveal key={step.title} delay={i * 110} className="text-center">
            <div className="mx-auto flex items-center justify-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white shadow-soft">
                {step.n}
              </span>
              <h3 className="text-lg font-bold tracking-tight">{step.title}</h3>
            </div>
            <p className="mx-auto mt-2 max-w-xs text-muted">{step.body}</p>
            <div className="mt-8">
              <step.Screen />
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
