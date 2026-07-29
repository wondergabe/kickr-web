"use client";

import { parseJsonLd } from "@/lib/cms/jsonLd";
// Pure re-export path (no sanitize-html), safe for a client component.
import { cssProblem } from "@/lib/cms/customCss";
import { inputCls } from "./controls";

export type CodeField = "html" | "css" | "js" | "jsonLd";

const PANES: { field: CodeField; label: string; hint: string }[] = [
  {
    field: "html",
    label: "HTML",
    hint: "Write your own <h1> and the page header steps aside. Leave it out and Headline supplies it.",
  },
  { field: "css", label: "CSS", hint: "Scoped to this page. A bare h2 {} can't reach the site header." },
  { field: "js", label: "JavaScript", hint: "Runs on the published page and in the preview." },
  { field: "jsonLd", label: "JSON-LD", hint: "FAQ schema and the like. Must be valid JSON." },
];

/**
 * Four plain textareas. Deliberately not a syntax-highlighting editor: that
 * would be the largest dependency in the project, for a surface with one user.
 */
export function CodePanes({
  html,
  css,
  js,
  jsonLd,
  onChange,
}: {
  html: string;
  css: string;
  js: string;
  jsonLd: string;
  onChange: (field: CodeField, value: string) => void;
}) {
  const values: Record<CodeField, string> = { html, css, js, jsonLd };
  const jsonProblem = parseJsonLd(jsonLd);
  // Not a save-time gate — the value is stored either way, per scopePageCss's
  // contract of dropping rather than blocking. This is a warning only: CSS
  // that fails this still renders fine in CodePreview (which interpolates it
  // raw), so without this the operator would have no way to learn that the
  // published page will render unstyled.
  const cssIssue = cssProblem(css);

  return (
    <div className="flex flex-col gap-4">
      {PANES.map(({ field, label, hint }) => (
        <div key={field} className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted" htmlFor={`pane-${field}`}>
            {label}
          </label>
          <textarea
            id={`pane-${field}`}
            aria-label={label}
            className={`${inputCls} min-h-48 font-mono text-xs`}
            spellCheck={false}
            value={values[field]}
            onChange={(e) => onChange(field, e.target.value)}
          />
          <p className="text-xs text-secondary">{hint}</p>
          {field === "jsonLd" && !jsonProblem.ok && (
            <p role="alert" className="text-xs text-red-700">
              {jsonProblem.error}
            </p>
          )}
          {field === "css" && cssIssue && (
            <p role="alert" className="text-xs text-red-700">
              {cssIssue}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * The code page as it will render, in a sandboxed iframe.
 *
 * `sandbox="allow-scripts"` WITHOUT `allow-same-origin` is the whole point: the
 * author's JavaScript runs, so a widget can actually be tested before
 * publishing, but it cannot reach the CMS document around it. Granting both
 * together is equivalent to no sandbox at all.
 *
 * An iframe rather than a div because a width-capped div still matches `sm:`
 * on a desktop screen — it would show the desktop layout and call it mobile.
 */
export function CodePreview({
  slug,
  html,
  css,
  js,
}: {
  slug: string;
  html: string;
  css: string;
  js: string;
}) {
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<style>${css}</style></head>
<body><div data-cms-page="${slug}">${html}</div>
<script>${js}<\/script></body></html>`;

  return (
    <iframe
      title="Page preview"
      sandbox="allow-scripts"
      srcDoc={doc}
      className="h-[720px] w-full rounded-card border border-border bg-white"
    />
  );
}
