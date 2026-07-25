import { Section } from "@/components/ui/Section";
import { CmsProse } from "@/components/cms/CmsProse";
import type { RichTextBlock } from "@/lib/cms/blocks/types";

/** A plain prose band — the WYSIWYG editor's output, measure-capped for reading. */
export function RichText({ block }: { block: RichTextBlock }) {
  return (
    <Section spacing="sm">
      <div className="mx-auto max-w-3xl">
        <CmsProse html={block.html} />
      </div>
    </Section>
  );
}
