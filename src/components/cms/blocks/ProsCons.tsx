import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import type { ProsConsBlock } from "@/lib/cms/blocks/types";

function Column({ heading, items }: { heading: string; items: string[] }) {
  // Blank lines are dropped here as well as on save, so the editor's live
  // preview never shows a bullet the published page won't have.
  const bullets = items.filter((item) => item.trim());
  if (bullets.length === 0) return null;
  return (
    <Card>
      <h3 className="text-lg font-semibold">{heading}</h3>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        {bullets.map((item, i) => (
          <li key={`${item}-${i}`}>{item}</li>
        ))}
      </ul>
    </Card>
  );
}

/** Side-by-side bullets. Stacks on phones; each side stays a real list. */
export function ProsCons({ block }: { block: ProsConsBlock }) {
  if (![...block.pros, ...block.cons].some((item) => item.trim())) return null;

  return (
    <Section>
      <div className="grid gap-5 sm:grid-cols-2">
        <Column heading={block.prosHeading?.trim() || "Pros"} items={block.pros} />
        <Column heading={block.consHeading?.trim() || "Cons"} items={block.cons} />
      </div>
    </Section>
  );
}
