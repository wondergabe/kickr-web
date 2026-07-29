/*
 * The CMS page-builder content model. A page body is an ordered array of typed
 * blocks; each block renders through one design-system component, which is what
 * keeps every operator-authored page on-brand and mobile-safe by construction.
 *
 * Pure types + structural coercion only — no server imports, so the admin
 * editor's live preview can share this module with the public renderer.
 * Deep sanitization of the rich-text fields happens on save (sanitizeBlocks.ts).
 */

/** Stable per-instance id — React keys and reorder both depend on it. */
export type BlockId = string;

export type RichTextBlock = { id: BlockId; type: "richText"; html: string };

export type HeroBlock = {
  id: BlockId;
  type: "hero";
  eyebrow?: string;
  heading: string;
  /** Plain text — the hero sub-line is never rich text. */
  subheading?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageUrl?: string;
  align: "left" | "center";
};

/** `icon` is an emoji, or a key from ICON_KEYS (see registry). */
export type FeatureItem = { icon?: string; title: string; text: string };

export type FeatureGridBlock = {
  id: BlockId;
  type: "featureGrid";
  heading?: string;
  columns: 2 | 3 | 4;
  items: FeatureItem[];
};

export type ImageTextBlock = {
  id: BlockId;
  type: "imageText";
  imageUrl: string;
  /** Desktop side for the image; mobile always stacks image-on-top. */
  imagePosition: "left" | "right";
  heading?: string;
  html: string;
  ctaLabel?: string;
  ctaHref?: string;
};

export type CtaBannerBlock = {
  id: BlockId;
  type: "ctaBanner";
  heading: string;
  subheading?: string;
  ctaLabel: string;
  ctaHref: string;
};

export type FaqBlock = {
  id: BlockId;
  type: "faq";
  heading?: string;
  items: { q: string; a: string }[];
};

/** The direct answer, in prose, that search and AI engines quote verbatim. */
export type QuickAnswerBlock = { id: BlockId; type: "quickAnswer"; text: string };

/** Rows and columns of real data. Always renders as a real <table>. */
export type DataTableBlock = {
  id: BlockId;
  type: "dataTable";
  caption?: string;
  columns: string[];
  /** Row-major; each row is squared off to `columns.length` on save. */
  rows: string[][];
};

/** A numbered procedure. Always a real <ol>. */
export type StepsBlock = {
  id: BlockId;
  type: "steps";
  heading?: string;
  items: { title: string; text: string }[];
};

/** A single sourced number. Attribution is visible, not just in the markup. */
export type StatCalloutBlock = {
  id: BlockId;
  type: "statCallout";
  value: string;
  label: string;
  sourceName?: string;
  sourceUrl?: string;
};

/** Internal links out to related pages, with descriptive anchor text. */
export type RelatedLinksBlock = {
  id: BlockId;
  type: "relatedLinks";
  heading?: string;
  links: { label: string; href: string }[];
};

/** Two columns of bullets — the comparison archetype's core. */
export type ProsConsBlock = {
  id: BlockId;
  type: "prosCons";
  prosHeading?: string;
  pros: string[];
  consHeading?: string;
  cons: string[];
};

/**
 * The escape hatch: operator-authored markup and styles. The HTML is sanitised
 * on save and the CSS is scoped to this block at render, so "full control" never
 * means "can break the rest of the site".
 *
 * `width: "full"` drops the page container for this block alone, so a closing
 * band can run edge to edge. Optional because pages authored before it exist —
 * absent reads as "content".
 */
export type CustomHtmlBlock = {
  id: BlockId;
  type: "customHtml";
  html: string;
  css: string;
  width?: "content" | "full";
};

export type Block =
  | QuickAnswerBlock
  | CustomHtmlBlock
  | DataTableBlock
  | StepsBlock
  | StatCalloutBlock
  | RelatedLinksBlock
  | ProsConsBlock
  | RichTextBlock
  | HeroBlock
  | FeatureGridBlock
  | ImageTextBlock
  | CtaBannerBlock
  | FaqBlock;

export type BlockType = Block["type"];

export const BLOCK_TYPES = [
  "quickAnswer",
  "hero",
  "richText",
  "featureGrid",
  "imageText",
  "ctaBanner",
  "faq",
  "dataTable",
  "steps",
  "statCallout",
  "relatedLinks",
  "prosCons",
  "customHtml",
] as const satisfies readonly BlockType[];

export type PageBody = Block[];

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === "string" && (BLOCK_TYPES as readonly string[]).includes(value);
}

/** Fresh id for a new block instance. Falls back where crypto is unavailable. */
export function newBlockId(): BlockId {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `b-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/**
 * Structural read-side coercion of whatever JSONB came back from the DB: keeps
 * objects with a known `type` and an `id`, drops everything else. Content was
 * already sanitized and validated on write — this only guards against a hand-
 * edited row or a block type retired in a later release.
 */
export function coerceBlocks(value: unknown): Block[] {
  if (!Array.isArray(value)) return [];
  return value.filter((b): b is Block => {
    if (typeof b !== "object" || b === null) return false;
    const rec = b as Record<string, unknown>;
    return isBlockType(rec.type) && typeof rec.id === "string" && rec.id !== "";
  });
}
