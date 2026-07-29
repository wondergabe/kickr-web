import { Section, Eyebrow } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { CmsImage } from "./CmsImage";
import type { HeroBlock } from "@/lib/cms/blocks/types";

/**
 * Opening band of a built page: eyebrow, heading, sub-line, one CTA, and an
 * optional image. The page's <h1> comes from its headline (or from hand-written
 * Custom HTML), so the hero heading is an <h2> — no designed block emits one.
 */
export function Hero({ block }: { block: HeroBlock }) {
  const centered = block.align === "center";
  const hasImage = !!block.imageUrl;
  const hasCta = !!block.ctaLabel && !!block.ctaHref;

  const copy = (
    <div className={centered && !hasImage ? "mx-auto max-w-2xl text-center" : ""}>
      {block.eyebrow && <Eyebrow>{block.eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
        {block.heading}
      </h2>
      {block.subheading && (
        <p className="mt-4 text-lg leading-relaxed text-muted">{block.subheading}</p>
      )}
      {hasCta && (
        <div className={`mt-8 ${centered && !hasImage ? "flex justify-center" : ""}`}>
          <Button href={block.ctaHref!} size="lg">
            {block.ctaLabel}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <Section
      spacing="lg"
      className="bg-gradient-to-b from-brand/[0.07] via-accent/[0.04] to-transparent"
    >
      {hasImage ? (
        // Single column on phones (copy first, image under it); side-by-side
        // only once there's real width to split.
        <div className="grid items-center gap-10 lg:grid-cols-2">
          {copy}
          <CmsImage src={block.imageUrl!} alt={block.heading} priority />
        </div>
      ) : (
        copy
      )}
    </Section>
  );
}
