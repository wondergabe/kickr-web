"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { savePageAction, deletePageAction, type CmsFormState } from "./actions";
import { BlockEditor } from "./BlockEditor";
import { Editor } from "./Editor";
import { Button } from "@/components/ui/Button";
import { slugProblem, slugify } from "@/lib/cms/slug";
import type { Block } from "@/lib/cms/blocks/types";
import type { CmsPage } from "@/lib/db/cms";

const initial: CmsFormState = {};
const inputCls =
  "w-full rounded-lg border border-border bg-background/60 px-3 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30";

export function PageForm({ page }: { page?: CmsPage }) {
  const isNew = !page;
  const router = useRouter();

  const [state, action, pending] = useActionState(savePageAction, initial);
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [title, setTitle] = useState(page?.title ?? "");
  const [bodyHtml, setBodyHtml] = useState(page?.bodyHtml ?? "");
  const [blocks, setBlocks] = useState<Block[]>(page?.bodyJson ?? []);
  const [status, setStatus] = useState(page?.status ?? "draft");

  // New pages are built from blocks. A page written before the builder keeps its
  // single-body editor until the operator chooses to convert it — silently
  // re-housing someone's existing page is not ours to do.
  const [usingBuilder, setUsingBuilder] = useState(isNew || (page?.bodyJson.length ?? 0) > 0);

  const convertToBlocks = useCallback(() => {
    const html = bodyHtml.trim();
    setBlocks(html ? [{ id: crypto.randomUUID(), type: "richText", html }] : []);
    setUsingBuilder(true);
  }, [bodyHtml]);

  // A newly-created page: move to its real edit URL so refresh/links work.
  useEffect(() => {
    if (isNew && state.ok && state.slug) {
      router.replace(`/admin/cms/${state.slug}`);
    }
  }, [isNew, state, router]);

  const problem = slug ? slugProblem(slug) : null;
  const publicHref = `/${slug}`;

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-4">
        <input type="hidden" name="bodyHtml" value={usingBuilder ? "" : bodyHtml} />
        <input type="hidden" name="bodyJson" value={JSON.stringify(usingBuilder ? blocks : [])} />
        <input type="hidden" name="status" value={status} />

        <div>
          <label className="block text-xs font-medium text-muted">Title</label>
          <input
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className={`${inputCls} mt-1`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Slug — the page lives at <code>{publicHref}</code>
          </label>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <input
              name="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              readOnly={!isNew}
              required
              className={`${inputCls} ${!isNew ? "bg-background/30 text-muted" : ""} max-w-xs`}
            />
            {isNew && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSlug(slugify(title))}
              >
                From title
              </Button>
            )}
            {!isNew && page?.status === "published" && (
              <a
                href={publicHref}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-brand hover:text-brand-600"
              >
                View live →
              </a>
            )}
          </div>
          {problem && <p className="mt-1 text-sm text-red-700">{problem}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Meta description (≤160 chars, for search results)
          </label>
          <textarea
            name="metaDescription"
            defaultValue={page?.metaDescription ?? ""}
            maxLength={160}
            rows={2}
            className={`${inputCls} mt-1`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Social share image URL (optional)
          </label>
          <input
            name="ogImageUrl"
            defaultValue={page?.ogImageUrl ?? ""}
            placeholder="https://…"
            className={`${inputCls} mt-1`}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">Page</label>
          <div className="mt-1">
            {usingBuilder ? (
              <BlockEditor initialBlocks={blocks} title={title} onChange={setBlocks} />
            ) : (
              <div className="space-y-2">
                <Editor initialHtml={page?.bodyHtml ?? ""} onChange={setBodyHtml} />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="secondary" size="sm" onClick={convertToBlocks}>
                    Rebuild with blocks
                  </Button>
                  <span className="text-xs text-secondary">
                    Moves this page into the block builder. Your writing becomes the first text
                    block — nothing is saved until you hit publish.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
          <Button
            type="submit"
            disabled={pending || !!problem}
            onClick={() => setStatus("published")}
          >
            {pending ? "Saving…" : "Publish"}
          </Button>
          <Button
            type="submit"
            variant="secondary"
            disabled={pending || !!problem}
            onClick={() => setStatus("draft")}
          >
            Save as draft
          </Button>
          {!pending && state.error && (
            <span role="alert" className="text-sm text-red-700">
              {state.error}
            </span>
          )}
          {!pending && state.ok && (
            <span role="status" className="text-sm font-medium text-brand-600">
              Saved ✓ {status === "published" ? "· live" : "· draft"}
            </span>
          )}
        </div>
      </form>

      {!isNew && page && (
        <form action={deletePageAction} className="border-t border-border/70 pt-4">
          <input type="hidden" name="slug" value={page.slug} />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="text-muted hover:text-red-700"
          >
            Delete this page
          </Button>
        </form>
      )}
    </div>
  );
}
