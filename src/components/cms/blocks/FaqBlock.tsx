import { Section } from "@/components/ui/Section";
import { FAQ } from "@/components/site/FAQ";
import type { FaqBlock as FaqBlockType } from "@/lib/cms/blocks/types";

/**
 * The site's accordion, fed from the block. Answers stay in the DOM (native
 * <details>), so what the FAQPage schema claims is what the page actually says.
 */
export function FaqBlock({ block }: { block: FaqBlockType }) {
  if (block.items.length === 0) return null;

  return (
    <Section>
      <div className="mx-auto max-w-3xl">
        {block.heading && (
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{block.heading}</h2>
        )}
        <FAQ items={block.items} className={block.heading ? "mt-6" : ""} />
      </div>
    </Section>
  );
}
