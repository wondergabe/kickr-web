import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import type { CtaBannerBlock } from "@/lib/cms/blocks/types";

/** The "do the thing" band: one heading, one line, one button. Always centered. */
export function CtaBanner({ block }: { block: CtaBannerBlock }) {
  return (
    <Section spacing="sm">
      <div className="rounded-card border border-brand/15 bg-brand/[0.07] px-6 py-12 text-center sm:px-10">
        <h2 className="mx-auto max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">
          {block.heading}
        </h2>
        {block.subheading && (
          <p className="mx-auto mt-3 max-w-xl leading-relaxed text-muted">{block.subheading}</p>
        )}
        <div className="mt-7">
          <Button href={block.ctaHref} size="lg">
            {block.ctaLabel}
          </Button>
        </div>
      </div>
    </Section>
  );
}
