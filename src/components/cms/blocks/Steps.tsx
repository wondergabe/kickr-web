import { Section } from "@/components/ui/Section";
import type { StepsBlock } from "@/lib/cms/blocks/types";

/** A numbered procedure — a real <ol>, which is what HowTo extraction reads. */
export function Steps({ block }: { block: StepsBlock }) {
  if (block.items.length === 0) return null;

  return (
    <Section>
      <div className="mx-auto max-w-3xl">
        {block.heading && (
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{block.heading}</h2>
        )}
        <ol className={`list-decimal space-y-5 pl-6 ${block.heading ? "mt-8" : ""}`}>
          {block.items.map((item, i) => (
            <li key={`${item.title}-${i}`} className="pl-1">
              <h3 className="text-lg font-semibold">{item.title}</h3>
              {item.text && <p className="mt-1 leading-relaxed text-muted">{item.text}</p>}
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
