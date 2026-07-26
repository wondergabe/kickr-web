import { Section } from "@/components/ui/Section";
import type { StatCalloutBlock } from "@/lib/cms/blocks/types";

/**
 * One sourced number, big. A stat without a visible citation is a claim, so the
 * source renders as real anchor text when it's present.
 */
export function StatCallout({ block }: { block: StatCalloutBlock }) {
  if (!block.value.trim()) return null;

  return (
    <Section spacing="sm">
      <figure className="mx-auto max-w-3xl rounded-card border border-border bg-card p-6 text-center">
        <p className="text-4xl font-bold tracking-tight text-brand sm:text-5xl">{block.value}</p>
        <figcaption className="mt-3 leading-relaxed text-muted">
          {block.label}
          {block.sourceName && (
            <span className="mt-2 block text-sm text-secondary">
              Source:{" "}
              {block.sourceUrl ? (
                <a
                  href={block.sourceUrl}
                  className="text-brand underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  {block.sourceName}
                </a>
              ) : (
                block.sourceName
              )}
            </span>
          )}
        </figcaption>
      </figure>
    </Section>
  );
}
