import { Section } from "@/components/ui/Section";
import { scopeCss } from "@/lib/cms/customCss";
import type { CustomHtmlBlock } from "@/lib/cms/blocks/types";

/**
 * Operator-authored markup. The HTML was sanitised on save — this is the same
 * string the database holds. The CSS is scoped here rather than on save, so the
 * editor's live preview obeys the same boundary the published page does: a bare
 * `h2 { }` can never reach past the wrapper below.
 */
export function CustomHtml({ block }: { block: CustomHtmlBlock }) {
  if (!block.html.trim()) return null;
  const css = scopeCss(block.css, block.id);

  return (
    <Section>
      {css && <style>{css}</style>}
      <div data-cms-html={block.id} dangerouslySetInnerHTML={{ __html: block.html }} />
    </Section>
  );
}
