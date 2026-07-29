import { Section } from "@/components/ui/Section";
import { scopeCss } from "@/lib/cms/customCss";
import type { CustomHtmlBlock } from "@/lib/cms/blocks/types";

/**
 * Operator-authored markup. The HTML was sanitised on save — this is the same
 * string the database holds. The CSS is scoped here rather than on save, so the
 * editor's live preview obeys the same boundary the published page does: a bare
 * `h2 { }` can never reach past the wrapper below.
 *
 * `width: "full"` skips the Container so the markup spans the viewport — a
 * closing band that runs edge to edge. Done here rather than with a `100vw`
 * breakout inside the operator's CSS, which overflows by the scrollbar's width
 * on every platform that reserves one.
 */
export function CustomHtml({ block }: { block: CustomHtmlBlock }) {
  if (!block.html.trim()) return null;
  const css = scopeCss(block.css, block.id);

  return (
    <Section bleed={block.width === "full"}>
      {css && <style>{css}</style>}
      <div data-cms-html={block.id} dangerouslySetInnerHTML={{ __html: block.html }} />
    </Section>
  );
}
