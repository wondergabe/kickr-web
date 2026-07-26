import { Card } from "@/components/ui/Card";
import { Section, Eyebrow } from "@/components/ui/Section";
import { Reveal } from "@/components/ui/Reveal";
import { IconCheck } from "@/components/ui/icons";

/*
 * The venue-verification guarantee. Each promise below maps to a failure mode
 * players actually report about pickup-game apps — arriving at a field the venue
 * never booked, rosters padded with filler accounts, refunds paid as store
 * credit, no ball or bibs on site, a locked building at kickoff.
 *
 * Deliberately phrased as our own commitments, never as a comparison: naming a
 * competitor turns an anecdote into a claim we'd have to defend. VenueGuarantee
 * .test.tsx enforces that.
 */
const promises = [
  {
    title: "The field is locked",
    body: "Written confirmation for your exact slot, with a named contact at the facility. No permit roulette, no group that paid more taking the field.",
  },
  {
    title: "Real players only",
    body: "Every name on the roster is a verified account with a play history. We never pad a roster to make a game look closer to full than it is.",
  },
  {
    title: "Refunds go to your card",
    body: "If we cancel, you get your money back the way you paid it — not credit you have to spend with us.",
  },
  {
    title: "Ball and bibs are there",
    body: "Provided by the venue and checked before we ever list it. You bring boots, that’s it.",
  },
  {
    title: "Doors open, lights on",
    body: "Access, lighting, and parking confirmed for your time slot — not just for the building’s usual hours.",
  },
];

/**
 * The trust band: our reliability promise stated as specific, checkable
 * commitments. Sits after the "know it's on before you leave" section, which
 * sets up the problem this answers.
 */
export function VenueGuarantee() {
  return (
    <Section>
      <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
        <Reveal className="max-w-xl lg:sticky lg:top-24">
          <Eyebrow>The kickr guarantee</Eyebrow>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Confirmed or it’s free.
          </h2>
          <p className="mt-4 text-lg text-muted">
            Every kickr game is booked and confirmed with the venue before it
            goes live — the specific slot, with a real person at the facility who
            knows you’re coming. Turn up to a game that isn’t there and you don’t
            pay, and your next one is on us.
          </p>
        </Reveal>

        <Reveal delay={120}>
          <Card className="p-6 sm:p-8">
            <h3 className="text-lg font-semibold">
              What we confirm before a game goes live
            </h3>
            <ul className="mt-6 space-y-6">
              {promises.map((p) => (
                <li key={p.title} className="flex gap-4">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-600">
                    <IconCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-1 text-muted">{p.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </Section>
  );
}
