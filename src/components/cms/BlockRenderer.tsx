import { QuickAnswer } from "./blocks/QuickAnswer";
import { DataTable } from "./blocks/DataTable";
import { Steps } from "./blocks/Steps";
import { StatCallout } from "./blocks/StatCallout";
import { RelatedLinks } from "./blocks/RelatedLinks";
import { ProsCons } from "./blocks/ProsCons";
import { CustomHtml } from "./blocks/CustomHtml";
import { Hero } from "./blocks/Hero";
import { RichText } from "./blocks/RichText";
import { FeatureGrid } from "./blocks/FeatureGrid";
import { ImageText } from "./blocks/ImageText";
import { CtaBanner } from "./blocks/CtaBanner";
import { FaqBlock } from "./blocks/FaqBlock";
import type { Block } from "@/lib/cms/blocks/types";

/**
 * Turns a page's stored blocks into the page. Every branch renders design-system
 * components only — an operator composes the order, never the styling, which is
 * what keeps built pages on-brand and mobile-safe.
 *
 * Nothing here is server-only, so the admin editor's live preview renders the
 * working blocks through this exact component: the preview is the page.
 */
function BlockSwitch({ block }: { block: Block }) {
  switch (block.type) {
    case "quickAnswer":
      return <QuickAnswer block={block} />;
    case "dataTable":
      return <DataTable block={block} />;
    case "steps":
      return <Steps block={block} />;
    case "statCallout":
      return <StatCallout block={block} />;
    case "relatedLinks":
      return <RelatedLinks block={block} />;
    case "prosCons":
      return <ProsCons block={block} />;
    case "customHtml":
      return <CustomHtml block={block} />;
    case "hero":
      return <Hero block={block} />;
    case "richText":
      return <RichText block={block} />;
    case "featureGrid":
      return <FeatureGrid block={block} />;
    case "imageText":
      return <ImageText block={block} />;
    case "ctaBanner":
      return <CtaBanner block={block} />;
    case "faq":
      return <FaqBlock block={block} />;
    default:
      // A type retired in a later release, or a hand-edited row — render nothing
      // rather than crash the page.
      return null;
  }
}

export function BlockRenderer({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((block) => (
        <BlockSwitch key={block.id} block={block} />
      ))}
    </>
  );
}
