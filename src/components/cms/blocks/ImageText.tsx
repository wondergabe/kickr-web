import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { CmsProse } from "@/components/cms/CmsProse";
import { CmsImage } from "./CmsImage";
import type { ImageTextBlock } from "@/lib/cms/blocks/types";

/**
 * Image beside a slab of rich text. `imagePosition` only takes effect from `lg:`
 * up — on a phone the image is always on top, because a text column squeezed
 * next to a photo at 390px is unreadable no matter which side it's on.
 */
export function ImageText({ block }: { block: ImageTextBlock }) {
  const imageRight = block.imagePosition === "right";
  const hasCta = !!block.ctaLabel && !!block.ctaHref;

  return (
    <Section>
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div className={imageRight ? "lg:order-2" : "lg:order-1"}>
          <CmsImage src={block.imageUrl} alt={block.heading ?? ""} />
        </div>
        <div className={imageRight ? "lg:order-1" : "lg:order-2"}>
          {block.heading && (
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{block.heading}</h2>
          )}
          <div className={block.heading ? "mt-4" : ""}>
            <CmsProse html={block.html} />
          </div>
          {hasCta && (
            <div className="mt-6">
              <Button href={block.ctaHref!}>{block.ctaLabel}</Button>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
