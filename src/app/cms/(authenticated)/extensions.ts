import { Node, mergeAttributes } from "@tiptap/core";

/**
 * Curated, mobile-safe blocks for the CMS editor. Each renders a semantic
 * element with a fixed `cms-*` marker class — the sanitizer allows exactly these
 * classes and CmsProse styles them responsively, so a page can never ship markup
 * that breaks on mobile. No custom NodeViews: standard schema + parse/render, so
 * the built-in `toggleWrap` / `insertContent` commands drive them.
 */

/** Highlighted aside — `<aside class="cms-callout">` wrapping normal blocks. */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML() {
    return [{ tag: "aside.cms-callout" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["aside", mergeAttributes(HTMLAttributes, { class: "cms-callout" }), 0];
  },
});

/** Call-to-action link styled as a button — `<a class="cms-button" href>text</a>`. */
export const CtaButton = Node.create({
  name: "ctaButton",
  group: "block",
  content: "text*",
  marks: "",
  defining: true,
  addAttributes() {
    return {
      href: {
        default: "#",
        parseHTML: (el) => el.getAttribute("href") || "#",
        renderHTML: (attrs) => ({ href: attrs.href }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "a.cms-button" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["a", mergeAttributes(HTMLAttributes, { class: "cms-button" }), 0];
  },
});
