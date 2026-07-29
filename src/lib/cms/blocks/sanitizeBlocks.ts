/*
 * The gate every page body passes through on save. The only author is the
 * operator, so this is not about untrusted users — it is about making a stored
 * page *structurally* incapable of breaking the site: no unknown block types, no
 * `javascript:` hrefs, no rich text outside the existing allowlist, no block
 * that renders as an empty band because a required field was left blank.
 *
 * This module cleans; `validate.ts` decides what counts as renderable, and the
 * editor shows the operator those same rules before they publish.
 *
 * Server-only (pulls in sanitize-html via sanitize.ts) — call it from the server
 * action, never from a client component.
 */
import { sanitizeCmsHtml } from "../sanitize";
import { sanitizeCustomHtml, cssProblem } from "../customHtml";
import { isBlockType, newBlockId, type Block, type FeatureItem } from "./types";
import { isRenderable, safeHref, safeImageUrl } from "./validate";

/** A page with more bands than this is a mistake, not a page. */
const MAX_BLOCKS = 60;
const MAX_ITEMS = 24;
/** Past this a table stops fitting any screen, however wide. */
const MAX_COLUMNS = 8;
/** Generous caps — long enough for real copy, short enough to bound a row. */
const MAX_SHORT = 300;
const MAX_LONG = 2000;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Plain-text field: tags stripped, collapsed, trimmed, length-capped. */
function text(value: unknown, max = MAX_SHORT): string {
  if (typeof value !== "string") return "";
  const flat = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return flat.slice(0, max);
}

/** A CTA is all-or-nothing: a label with a dead href renders as a broken button. */
function cta(rec: Record<string, unknown>): { ctaLabel: string; ctaHref: string } | null {
  const label = text(rec.ctaLabel, 80);
  const href = safeHref(rec.ctaHref);
  return label && href ? { ctaLabel: label, ctaHref: href } : null;
}

function id(rec: Record<string, unknown>): string {
  return typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 64) : newBlockId();
}

function listOf(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_ITEMS).map(asRecord).filter((r): r is Record<string, unknown> => !!r);
}

/**
 * How a Custom HTML block's markup is treated. `sanitized` is the only mode
 * whose output may be stored; `asAuthored` exists so the checks can see what
 * the operator actually typed — see parseBlocksAsAuthored.
 */
type HtmlMode = "sanitized" | "asAuthored";

/** One block in, one cleaned block out — shape only; renderability is checked after. */
function cleanBlock(input: unknown, htmlMode: HtmlMode = "sanitized"): Block | null {
  const rec = asRecord(input);
  if (!rec || !isBlockType(rec.type)) return null;
  const base = { id: id(rec) };

  switch (rec.type) {
    case "quickAnswer":
      return { ...base, type: "quickAnswer", text: text(rec.text, MAX_LONG) };

    case "dataTable": {
      // Columns are never dropped, only cleaned: removing a blank heading would
      // slide every later cell one column left, under the wrong header. Rows are
      // squared off against the column count for the same reason.
      const columns = (Array.isArray(rec.columns) ? rec.columns : [])
        .slice(0, MAX_COLUMNS)
        .map((col) => text(col, 80));
      const rows = (Array.isArray(rec.rows) ? rec.rows : [])
        .slice(0, MAX_ITEMS)
        .map((row) =>
          Array.from({ length: columns.length }, (_, i) =>
            text(Array.isArray(row) ? row[i] : "", MAX_SHORT),
          ),
        )
        .filter((row) => row.some(Boolean));
      return {
        ...base,
        type: "dataTable",
        columns,
        rows,
        ...(text(rec.caption) ? { caption: text(rec.caption) } : {}),
      };
    }

    case "steps":
      return {
        ...base,
        type: "steps",
        items: listOf(rec.items)
          .map((item) => ({ title: text(item.title, 120), text: text(item.text, MAX_LONG) }))
          .filter((item) => !!item.title),
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };

    case "statCallout": {
      const sourceName = text(rec.sourceName, 120);
      const sourceUrl = safeHref(rec.sourceUrl);
      return {
        ...base,
        type: "statCallout",
        value: text(rec.value, 40),
        label: text(rec.label, MAX_LONG),
        ...(sourceName ? { sourceName } : {}),
        // A source URL with no name has nothing to hang the anchor text on.
        ...(sourceName && sourceUrl ? { sourceUrl } : {}),
      };
    }

    case "relatedLinks":
      return {
        ...base,
        type: "relatedLinks",
        links: listOf(rec.links)
          .map((link) => ({ label: text(link.label, 120), href: safeHref(link.href) }))
          .filter((link): link is { label: string; href: string } => !!link.label && !!link.href),
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };

    case "prosCons": {
      // Bare strings, not objects, so listOf doesn't apply here.
      const bullets = (value: unknown): string[] =>
        (Array.isArray(value) ? value : [])
          .slice(0, MAX_ITEMS)
          .map((v) => text(v, MAX_SHORT))
          .filter(Boolean);
      return {
        ...base,
        type: "prosCons",
        pros: bullets(rec.pros),
        cons: bullets(rec.cons),
        ...(text(rec.prosHeading, 80) ? { prosHeading: text(rec.prosHeading, 80) } : {}),
        ...(text(rec.consHeading, 80) ? { consHeading: text(rec.consHeading, 80) } : {}),
      };
    }

    case "customHtml": {
      const css = typeof rec.css === "string" ? rec.css.trim().slice(0, MAX_LONG * 4) : "";
      return {
        ...base,
        type: "customHtml",
        html:
          htmlMode === "asAuthored"
            ? typeof rec.html === "string"
              ? rec.html
              : ""
            : sanitizeCustomHtml(typeof rec.html === "string" ? rec.html : ""),
        // Bad CSS drops the styles, not the markup — losing someone's content
        // over a stylesheet typo would be the worse failure. The renderer runs
        // the same check, so nothing stored here can style the page anyway.
        css: cssProblem(css) ? "" : css,
        // Anything but the one opt-in reads as the default rail.
        width: rec.width === "full" ? "full" : "content",
      };
    }

    case "hero":
      return {
        ...base,
        type: "hero",
        heading: text(rec.heading),
        align: rec.align === "center" ? "center" : "left",
        ...(text(rec.eyebrow, 60) ? { eyebrow: text(rec.eyebrow, 60) } : {}),
        ...(text(rec.subheading, MAX_LONG) ? { subheading: text(rec.subheading, MAX_LONG) } : {}),
        ...(cta(rec) ?? {}),
        ...(safeImageUrl(rec.imageUrl) ? { imageUrl: safeImageUrl(rec.imageUrl)! } : {}),
      };

    case "richText":
      return {
        ...base,
        type: "richText",
        html: sanitizeCmsHtml(typeof rec.html === "string" ? rec.html : ""),
      };

    case "featureGrid": {
      const items: FeatureItem[] = listOf(rec.items)
        .map((item) => ({
          title: text(item.title, 120),
          text: text(item.text, MAX_LONG),
          ...(text(item.icon, 40) ? { icon: text(item.icon, 40) } : {}),
        }))
        .filter((item) => !!item.title);
      return {
        ...base,
        type: "featureGrid",
        columns: rec.columns === 2 || rec.columns === 4 ? rec.columns : 3,
        items,
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
    }

    case "imageText":
      return {
        ...base,
        type: "imageText",
        imageUrl: safeImageUrl(rec.imageUrl) ?? "",
        imagePosition: rec.imagePosition === "right" ? "right" : "left",
        html: sanitizeCmsHtml(typeof rec.html === "string" ? rec.html : ""),
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
        ...(cta(rec) ?? {}),
      };

    case "ctaBanner": {
      const pair = cta(rec);
      return {
        ...base,
        type: "ctaBanner",
        heading: text(rec.heading),
        ctaLabel: pair?.ctaLabel ?? "",
        ctaHref: pair?.ctaHref ?? "",
        ...(text(rec.subheading, MAX_LONG) ? { subheading: text(rec.subheading, MAX_LONG) } : {}),
      };
    }

    case "faq":
      return {
        ...base,
        type: "faq",
        items: listOf(rec.items)
          .map((item) => ({ q: text(item.q, MAX_SHORT), a: text(item.a, MAX_LONG) }))
          .filter((item) => !!item.q && !!item.a),
        ...(text(rec.heading) ? { heading: text(rec.heading) } : {}),
      };
  }
}

/** Sanitize a whole page body. Accepts anything; returns only renderable blocks. */
export function sanitizeBlocks(input: unknown, htmlMode: HtmlMode = "sanitized"): Block[] {
  if (!Array.isArray(input)) return [];
  return (
    input
      .slice(0, MAX_BLOCKS)
      // Not `.map(cleanBlock)` — map passes the index as the second argument,
      // which would land in htmlMode.
      .map((block) => cleanBlock(block, htmlMode))
      .filter((block): block is Block => block !== null && isRenderable(block))
  );
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json || "[]");
  } catch {
    return [];
  }
}

/** Parse the editor's hidden JSON field, then sanitize it. Bad JSON → empty page. */
export function parseAndSanitizeBlocks(json: string): Block[] {
  return sanitizeBlocks(parse(json));
}

/**
 * The same blocks, but with Custom HTML left exactly as the operator typed it.
 *
 * FOR CHECKS ONLY — never store this. `runSeoChecks` has to see the authored
 * markup or it can't judge it: sanitizing drops whole tags the checks have
 * opinions about, so running them on sanitized blocks let the publish gate
 * silently disagree with the editor panel (which checks the authored blocks).
 * `sanitizeBlocks` remains the only door into the database.
 */
export function parseBlocksAsAuthored(json: string): Block[] {
  return sanitizeBlocks(parse(json), "asAuthored");
}
