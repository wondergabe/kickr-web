/*
 * The rules that decide whether a page can be read by a search engine or an AI
 * answer engine. Pure and isomorphic on purpose: the editor panel runs these to
 * warn, and the publish action runs the very same function to enforce, so the
 * two can never disagree.
 *
 * Errors block publishing. Warnings never do — they are advice, and an operator
 * who knows better should be able to ship anyway.
 */
import type { Block } from "@/lib/cms/blocks/types";
import { bodyH1Count } from "@/lib/cms/blocks/outline";

export type SeoSeverity = "error" | "warning";
export type SeoCheck = { id: string; severity: SeoSeverity; message: string };

export type SeoInput = {
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  blocks: Block[];
  jsonLdTypes?: string[];
  pageType?: "page" | "article";
};

const TITLE_MIN = 30;
const TITLE_MAX = 60;
const DESC_MIN = 70;
const DESC_MAX = 160;
const MIN_WORDS = 300;
const MIN_INTERNAL_LINKS = 2;

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** Every word an extractor would actually see, across all blocks. */
function wordCount(blocks: Block[]): number {
  let words = 0;
  for (const block of blocks) {
    const parts: string[] = [];
    switch (block.type) {
      case "quickAnswer": parts.push(block.text); break;
      case "richText": parts.push(plainText(block.html)); break;
      case "customHtml": parts.push(plainText(block.html)); break;
      case "hero": parts.push(block.heading, block.subheading ?? ""); break;
      case "imageText": parts.push(block.heading ?? "", plainText(block.html)); break;
      case "ctaBanner": parts.push(block.heading, block.subheading ?? ""); break;
      case "featureGrid": parts.push(...block.items.flatMap((i) => [i.title, i.text])); break;
      case "steps": parts.push(...block.items.flatMap((i) => [i.title, i.text])); break;
      case "faq": parts.push(...block.items.flatMap((i) => [i.q, i.a])); break;
      case "dataTable": parts.push(...block.rows.flat()); break;
      case "statCallout": parts.push(block.value, block.label); break;
      case "prosCons": parts.push(...block.pros, ...block.cons); break;
      case "relatedLinks": break; // navigation, not body copy
    }
    words += parts.join(" ").split(/\s+/).filter(Boolean).length;
  }
  return words;
}

function internalLinkCount(blocks: Block[]): number {
  let count = 0;
  for (const block of blocks) {
    if (block.type === "relatedLinks") {
      count += block.links.filter((l) => l.href.startsWith("/")).length;
    } else if (
      block.type === "richText" ||
      block.type === "imageText" ||
      block.type === "customHtml"
    ) {
      count += (block.html.match(/href="\//g) ?? []).length;
    }
  }
  return count;
}

export function runSeoChecks(input: SeoInput): SeoCheck[] {
  const checks: SeoCheck[] = [];
  const { title, metaDescription, ogImageUrl, blocks } = input;

  const customHtml = blocks.filter((b) => b.type === "customHtml");

  // Exactly one h1 per page. One in the body is legitimate — it takes the
  // heading over from the page header, which stands down for it. Two is not:
  // both the header and the checks can only hand the role to one of them.
  const h1s = bodyH1Count(blocks);
  if (h1s > 1) {
    checks.push({
      id: "single-h1",
      severity: "error",
      message: `Your HTML has ${h1s} <h1> headings. A page gets one — make the rest <h2>.`,
    });
  }

  for (const block of customHtml) {
    const levels = [...block.html.matchAll(/<h([2-6])[\s>]/gi)].map((m) => Number(m[1]));
    if (levels.some((level, i) => i > 0 && level - levels[i - 1] > 1)) {
      checks.push({
        id: "heading-order",
        severity: "warning",
        message: "A Custom HTML block skips a heading level (an h2 followed by an h4).",
      });
      break;
    }
  }

  if (title.length < TITLE_MIN || title.length > TITLE_MAX) {
    checks.push({
      id: "title-length",
      severity: "warning",
      message: `Title is ${title.length} characters — aim for ${TITLE_MIN}–${TITLE_MAX}.`,
    });
  }

  if (metaDescription.length < DESC_MIN || metaDescription.length > DESC_MAX) {
    checks.push({
      id: "meta-description-length",
      severity: "warning",
      message: `Meta description is ${metaDescription.length} characters — aim for ${DESC_MIN}–${DESC_MAX}.`,
    });
  }

  if (blocks.length > 0 && blocks[0].type !== "quickAnswer") {
    checks.push({
      id: "quick-answer-first",
      severity: "warning",
      message: "Start with a Quick answer block — it's the paragraph search engines quote.",
    });
  }

  const missingAlt = customHtml.some((b) =>
    [...b.html.matchAll(/<img\b[^>]*>/gi)].some((m) => !/\balt\s*=/.test(m[0])),
  );
  if (missingAlt) {
    checks.push({
      id: "image-alt",
      severity: "warning",
      message: "An image in a Custom HTML block has no alt text.",
    });
  }

  const words = wordCount(blocks);
  if (words < MIN_WORDS) {
    checks.push({
      id: "thin-content",
      severity: "warning",
      message: `About ${words} words — pages under ${MIN_WORDS} rarely rank.`,
    });
  }

  if (internalLinkCount(blocks) < MIN_INTERNAL_LINKS) {
    checks.push({
      id: "internal-links",
      severity: "warning",
      message: "Link to at least two other kickr pages — a Related links block is the easy way.",
    });
  }

  if (!ogImageUrl.trim()) {
    checks.push({
      id: "og-image",
      severity: "warning",
      message: "No social share image — links to this page will look bare.",
    });
  }

  // What the app itself already publishes for this page: Organization and
  // WebSite come from the root layout on every page (src/app/layout.tsx);
  // WebPage and BreadcrumbList come from the route unconditionally; Article
  // and FAQPage come from the same route (src/app/[slug]/page.tsx) but only
  // when the page actually earns them — so those two are conditioned on real
  // page state rather than always counted as emitted. Two graphs of one type
  // is legal but nearly always a paste mistake, so it is worth saying — and
  // only worth saying, which is why it is not an error.
  const hasFaqWithItems = blocks.some((b) => b.type === "faq" && b.items.length > 0);
  const ALWAYS_EMITTED = ["Organization", "WebSite", "WebPage", "BreadcrumbList"];
  const routeEmits = [
    ...ALWAYS_EMITTED,
    ...(input.pageType === "article" ? ["Article"] : []),
    ...(hasFaqWithItems ? ["FAQPage"] : []),
  ];
  const duplicated = (input.jsonLdTypes ?? []).filter((t) => routeEmits.includes(t));
  if (duplicated.length > 0) {
    checks.push({
      id: "jsonld-duplicate",
      severity: "warning",
      message: `Your JSON-LD repeats ${[...new Set(duplicated)].join(", ")}, which this page already publishes on its own.`,
    });
  }

  return checks;
}
