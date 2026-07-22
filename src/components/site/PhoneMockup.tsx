import {
  IconCalendarGrid,
  IconCard,
  IconChart,
  IconCheck,
  IconChevronDown,
  IconHeart,
  IconMap,
  IconNavArrow,
  IconPitch,
  IconPlus,
  IconUser,
} from "@/components/ui/icons";

// Players already in — filled avatars read warmer than the app's "open slot"
// placeholders, which is the whole point of the hero: games with people in them.
const roster = [
  { initials: "MJ", tone: "bg-brand text-white" },
  { initials: "AL", tone: "bg-accent text-white" },
  { initials: "SR", tone: "bg-brand-700 text-white" },
];

// The feed's game cards — mirrors the real app card: venue tile, favorite,
// time + distance, spec chips, and a filling roster. Every game is JOINABLE:
// spots open, momentum up — never "sold out".
const games = [
  {
    venue: "Summit Indoor Soccer",
    city: "Centennial",
    time: "7:00 PM",
    distance: "0.8 mi",
    format: "5v5",
    tag: "All levels",
    price: "$12.50",
    joined: 7,
    total: 10,
    status: "3 spots left",
    hot: false,
  },
  {
    venue: "Foothills Sports Dome",
    city: "Littleton",
    time: "8:30 PM",
    distance: "2.4 mi",
    format: "7v7",
    tag: "Co-ed",
    price: "$14.00",
    joined: 10,
    total: 14,
    status: "Filling fast",
    hot: true,
  },
];

const tabs = [
  { Icon: IconPitch, label: "Games", active: true },
  { Icon: IconMap, label: "Nearby", active: false },
  { Icon: IconCalendarGrid, label: "My Games", active: false },
  { Icon: IconChart, label: "Stats", active: false },
  { Icon: IconUser, label: "Profile", active: false },
];

/** The green "k." app tile, rebuilt small for the mock header. */
function AppTile() {
  return (
    <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-brand to-accent text-[15px] font-black leading-none text-white shadow-sm">
      k<span className="text-white/80">.</span>
    </span>
  );
}

/** Overlapping player avatars — a real roster forming. */
function Roster() {
  return (
    <div className="flex -space-x-1.5">
      {roster.map((p) => (
        <span
          key={p.initials}
          className={`flex h-6 w-6 items-center justify-center rounded-full text-[8px] font-bold ring-2 ring-card ${p.tone}`}
        >
          {p.initials}
        </span>
      ))}
    </div>
  );
}

/** A grey (attribute) or green (spec) filter/spec chip. */
function Chip({
  children,
  tone = "grey",
  icon,
}: {
  children: React.ReactNode;
  tone?: "grey" | "green";
  icon?: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${
        tone === "green"
          ? "bg-brand/12 text-brand-700"
          : "bg-foreground/[0.06] text-foreground/70"
      }`}
    >
      {icon}
      {children}
    </span>
  );
}

/** Screen 1 — the games feed (also the static, non-animated mock). */
function FeedScreen() {
  return (
    <div className="flex h-full flex-col px-3.5 pb-3 pt-11">
      {/* App header: k. logo + Games + create */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AppTile />
          <p className="text-xl font-extrabold tracking-tight">Games</p>
        </div>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand/12 text-brand">
          <IconPlus className="h-4 w-4" />
        </span>
      </div>

      {/* Filter chips */}
      <div className="mt-3 flex gap-1.5 overflow-hidden">
        <Chip icon={<IconChevronDown className="h-2.5 w-2.5" />}>Vibe</Chip>
        <Chip icon={<IconChevronDown className="h-2.5 w-2.5" />}>Type</Chip>
        <Chip tone="green">Spots available</Chip>
      </div>

      {/* Up next — subtle tinted card (the demo taps this to open the game) */}
      <div className="demo-hl mt-3 rounded-2xl border border-border/60 bg-card/50 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-brand-600">
            <span className="h-1.5 w-1.5 rounded-full bg-brand motion-safe:animate-pulse" />
            Up next
          </span>
          <span className="text-[10px] font-medium text-muted">in 2h 15m</span>
        </div>
        <p className="mt-1.5 text-[14px] font-extrabold leading-tight tracking-tight">
          Front Range Fieldhouse
        </p>
        <p className="text-[11px] text-muted">5v5 · Tonight at 7:00 PM</p>
      </div>

      {/* Game cards */}
      <div className="mt-2.5 space-y-2.5">
        {games.map((g) => (
          <div key={g.venue} className="rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-start gap-2.5">
              {/* Venue tile */}
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/12 text-brand">
                <IconPitch className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold leading-tight">
                  {g.venue}
                </p>
                <p className="text-[11px] text-muted">{g.city}</p>
              </div>
              {/* Favorite + time/distance */}
              <div className="flex flex-col items-end gap-0.5">
                <IconHeart className="h-4 w-4 text-muted/50" />
                <span className="text-[12px] font-bold text-brand-600">
                  {g.time}
                </span>
                <span className="flex items-center gap-0.5 text-[10px] text-muted">
                  <IconNavArrow className="h-2.5 w-2.5" />
                  {g.distance}
                </span>
              </div>
            </div>

            {/* Spec chips */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Chip tone="green" icon={<IconPitch className="h-2.5 w-2.5" />}>
                {g.format}
              </Chip>
              <Chip>{g.tag}</Chip>
              <Chip tone="green" icon={<IconCard className="h-2.5 w-2.5" />}>
                {g.price}
              </Chip>
            </div>

            {/* Roster + status */}
            <div className="mt-2.5 flex items-center justify-between border-t border-border/50 pt-2.5">
              <div className="flex items-center gap-1.5">
                <Roster />
                <span className="text-[10px] font-medium text-muted">
                  {g.joined}/{g.total} in
                </span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  g.hot
                    ? "bg-accent/12 text-accent"
                    : "bg-brand/12 text-brand-600"
                }`}
              >
                {g.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex-1" />

      {/* Floating glass tab bar */}
      <div className="flex items-center justify-between rounded-full border border-border/70 bg-card/80 px-3 py-2 shadow-soft backdrop-blur">
        {tabs.map((t) => (
          <span
            key={t.label}
            className={
              t.active
                ? "flex h-7 w-7 items-center justify-center rounded-full bg-brand/12 text-brand"
                : "flex h-7 w-7 items-center justify-center text-muted/60"
            }
          >
            <t.Icon className="h-[18px] w-[18px]" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Screen 2 — the game detail with the Join button the demo presses. */
function JoinScreen() {
  return (
    <div className="flex h-full flex-col px-3.5 pb-4 pt-11">
      {/* Detail top bar */}
      <div className="flex items-center justify-between text-muted">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/5">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </span>
        <span className="text-[15px] font-bold leading-none tracking-tight">···</span>
      </div>

      {/* Game header */}
      <div className="mt-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-600">
          Tonight · 7:00 PM
        </p>
        <p className="mt-0.5 text-lg font-extrabold tracking-tight">Front Range Fieldhouse</p>
        <p className="text-[11px] text-muted">5v5 · Indoor · All levels</p>
      </div>

      {/* Chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip tone="green" icon={<IconCard className="h-2.5 w-2.5" />}>
          $12.50
        </Chip>
        <Chip tone="green">3 spots left</Chip>
        <Chip>Indoor</Chip>
      </div>

      {/* Roster / almost-full card */}
      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold">Almost full</span>
          <span className="text-[11px] font-semibold text-brand-600">7 / 10</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand/12">
          <div className="h-full w-[70%] rounded-full bg-gradient-to-r from-brand to-accent" />
        </div>
        <div className="mt-2.5 flex items-center gap-1.5">
          <Roster />
          <span className="text-[10px] text-muted">+4 more in</span>
        </div>
      </div>

      <div className="flex-1" />

      {/* Join button — pressed by the demo */}
      <button className="demo-joinbtn w-full rounded-full bg-brand py-3 text-[13px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(28,168,97,0.8)]">
        Join game · $12.50
      </button>
    </div>
  );
}

/** Screen 3 — the "you're in" confirmation. */
function DoneScreen() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 pt-11 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white shadow-[0_12px_28px_-8px_rgba(28,168,97,0.8)]">
        <IconCheck className="h-8 w-8" />
      </span>
      <p className="mt-4 text-xl font-extrabold tracking-tight">You’re in!</p>
      <p className="mt-1 text-[13px] font-bold">Front Range Fieldhouse</p>
      <p className="text-[11px] text-muted">Tonight · 7:00 PM · 5v5</p>
      <span className="mt-4 rounded-full bg-brand/12 px-3 py-1 text-[11px] font-semibold text-brand-600">
        See you on the pitch
      </span>
    </div>
  );
}

// Centering is baked into the keyframes (translate(-50%,-50%)) because the tap
// animation overwrites `transform`; the cursor is invisible when idle anyway.
const cursorClass =
  "pointer-events-none absolute z-30 h-7 w-7 rounded-full bg-white/90 ring-2 ring-brand/40 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.4)]";

/**
 * A stylized iPhone showing the kickr app's Games feed. Decorative: hidden from
 * assistive tech.
 *
 * With `animated`, it plays an autonomous, looping product demo — browse the
 * feed, tap a game, hit Join, land on "you're in" — built entirely in CSS
 * (transform/opacity only) and gated behind `prefers-reduced-motion`, which
 * falls back to the static feed. Only the hero opts in; other placements stay
 * still.
 */
export function PhoneMockup({ animated = false }: { animated?: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[290px]" aria-hidden="true">
      {/* Ambient brand glow behind the device */}
      <div className="absolute -inset-8 -z-10 rounded-[3rem] bg-gradient-to-b from-brand/25 via-accent/10 to-transparent blur-2xl" />

      {/* Device frame */}
      <div className="relative aspect-[290/600] rounded-[2.6rem] bg-foreground p-2.5 shadow-[0_34px_70px_-24px_rgba(11,11,12,0.5)] ring-1 ring-black/5">
        {/* Screen */}
        <div className="relative h-full w-full overflow-hidden rounded-[2.1rem] bg-background">
          {/* Dynamic island */}
          <div className="absolute left-1/2 top-2.5 z-20 h-[22px] w-[74px] -translate-x-1/2 rounded-full bg-foreground" />

          {animated ? (
            <div className="demo-anim absolute inset-0">
              <div className="demo-feed absolute inset-0">
                <FeedScreen />
              </div>
              <div className="demo-join absolute inset-0">
                <JoinScreen />
              </div>
              <div className="demo-done absolute inset-0">
                <DoneScreen />
              </div>
              {/* Autonomous "tap" cursors */}
              <span className={`demo-cursor-1 left-[46%] top-[22%] ${cursorClass}`} />
              <span className={`demo-cursor-2 left-[50%] top-[78%] ${cursorClass}`} />
            </div>
          ) : (
            <FeedScreen />
          )}
        </div>
      </div>
    </div>
  );
}
