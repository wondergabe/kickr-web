import { Section } from "@/components/ui/Section";
import type { QuickAnswerBlock } from "@/lib/cms/blocks/types";

/**
 * The direct answer to the page's question, in plain prose, sitting immediately
 * under the h1. Search engines and AI answers quote this paragraph, so it stays
 * one real <p> — never a tagline split across spans.
 */
export function QuickAnswer({ block }: { block: QuickAnswerBlock }) {
  if (!block.text.trim()) return null;

  return (
    <Section spacing="sm">
      <div className="mx-auto max-w-3xl rounded-card border border-brand/20 bg-brand/[0.06] p-5">
        <p className="text-lg leading-relaxed">{block.text}</p>
      </div>
    </Section>
  );
}
