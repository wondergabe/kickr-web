/*
 * The starting point for a new page.
 *
 * A blank page is a decision the operator has to make from nothing, and the
 * result drifts: one page opens with a hero, the next with a wall of text, and
 * nothing shares a shape. Seeding every new page from a template row makes the
 * house structure — header, body, footer — the default rather than a thing you
 * have to remember.
 *
 * The template is a CMS page like any other (`is_template = true`, kept in
 * draft so the public catch-all never serves it), which means its copy is
 * edited in the CMS itself. Changing the scaffolding is not a deploy.
 *
 * Pure — no server imports; the editor is a client component.
 */
import { newBlockId, type Block } from "./blocks/types";

/** The row new pages are seeded from. Draft, so it is never publicly served. */
export const DEFAULT_TEMPLATE_SLUG = "page-template-standard";

/**
 * Copy a template's blocks for use in a new page.
 *
 * Ids are regenerated: block ids only have to be unique within one page, but
 * handing every new page the template's ids means two pages open in the editor
 * sharing React keys, and a later "duplicate" reads as a no-op. Cheaper to make
 * them fresh here than to debug that.
 */
export function seedBlocksFromTemplate(blocks: Block[]): Block[] {
  return blocks.map((block) => ({ ...structuredClone(block), id: newBlockId() }));
}
