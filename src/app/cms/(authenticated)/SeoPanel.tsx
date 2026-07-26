"use client";

import { useMemo } from "react";
import { runSeoChecks } from "@/lib/cms/seo/checks";
import type { Block } from "@/lib/cms/blocks/types";

/**
 * Live SEO feedback while the operator writes. Advisory only — the same checks
 * run again in the save action, which is what actually enforces them.
 */
export function SeoPanel({
  title,
  metaDescription,
  ogImageUrl,
  blocks,
  jsonLdTypes,
  pageType,
}: {
  title: string;
  metaDescription: string;
  ogImageUrl: string;
  blocks: Block[];
  /** The operator's own JSON-LD @types — feeds the duplicate-graph warning. */
  jsonLdTypes?: string[];
  /** Gates whether Article is counted among what the route already emits. */
  pageType?: "page" | "article";
}) {
  const checks = useMemo(
    () => runSeoChecks({ title, metaDescription, ogImageUrl, blocks, jsonLdTypes, pageType }),
    [title, metaDescription, ogImageUrl, blocks, jsonLdTypes, pageType],
  );

  const errors = checks.filter((c) => c.severity === "error");

  return (
    <div className="rounded-card border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Search readiness</h2>
      {checks.length === 0 ? (
        <p className="mt-2 text-sm text-brand-600">
          Ready to rank ✓ nothing blocking, nothing missing.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {checks.map((check) => (
            <li key={check.id} className="flex gap-2 text-sm">
              <span
                aria-hidden
                className={check.severity === "error" ? "text-red-700" : "text-amber-600"}
              >
                {check.severity === "error" ? "✕" : "!"}
              </span>
              <span className={check.severity === "error" ? "text-red-700" : "text-muted"}>
                {check.message}
              </span>
            </li>
          ))}
        </ul>
      )}
      {errors.length > 0 && (
        <p className="mt-3 text-xs text-red-700">
          Publishing is blocked until the ✕ items are fixed. Saving a draft still works.
        </p>
      )}
    </div>
  );
}
