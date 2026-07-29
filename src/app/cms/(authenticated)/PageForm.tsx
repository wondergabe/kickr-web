"use client";

import { useActionState, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { savePageAction, deletePageAction, type CmsFormState } from "./actions";
import { BlockEditor } from "./BlockEditor";
import { SeoPanel } from "./SeoPanel";
import { Editor } from "./Editor";
import { CodePanes, CodePreview } from "./CodePanes";
import { MediaPanel } from "./MediaPanel";
import { inputCls, Segmented } from "./controls";
import { Button } from "@/components/ui/Button";
import { slugProblem, slugify, categoryProblem } from "@/lib/cms/slug";
import { cmsPagePath } from "@/lib/cms/path";
import { newBlockId, type Block } from "@/lib/cms/blocks/types";
import { isRenderable } from "@/lib/cms/blocks/validate";
import { parseJsonLd, jsonLdTypes } from "@/lib/cms/jsonLd";
import type { CmsPage, CmsPageType } from "@/lib/db/cms";

const initial: CmsFormState = {};

export function PageForm({
  page,
  initialBlocks = [],
}: {
  page?: CmsPage;
  /**
   * Blocks a *new* page opens with — the standard template, seeded by
   * `/cms/new`. Ignored when editing an existing page, whose own blocks always
   * win.
   */
  initialBlocks?: Block[];
}) {
  const isNew = !page;
  const router = useRouter();

  const [state, action, pending] = useActionState(savePageAction, initial);
  const [slug, setSlug] = useState(page?.slug ?? "");
  const [category, setCategory] = useState(page?.category ?? "");
  const [title, setTitle] = useState(page?.title ?? "");
  // Controlled rather than defaultValue: the SEO panel scores these live.
  const [metaDescription, setMetaDescription] = useState(page?.metaDescription ?? "");
  const [ogImageUrl, setOgImageUrl] = useState(page?.ogImageUrl ?? "");
  const [bodyHtml, setBodyHtml] = useState(page?.bodyHtml ?? "");
  const [blocks, setBlocks] = useState<Block[]>(page?.bodyJson ?? initialBlocks);
  const [status, setStatus] = useState(page?.status ?? "draft");
  const [pageType, setPageType] = useState<CmsPageType>(page?.pageType ?? "page");
  const [headline, setHeadline] = useState(page?.headline ?? "");
  const [pageCss, setPageCss] = useState(page?.pageCss ?? "");
  const [pageJs, setPageJs] = useState(page?.pageJs ?? "");
  const [jsonLdText, setJsonLdText] = useState(
    page?.jsonLd == null ? "" : JSON.stringify(page.jsonLd, null, 2),
  );
  const [codeView, setCodeView] = useState<"edit" | "preview">("edit");

  // New pages are built from blocks. A page written before the builder keeps its
  // single-body editor until the operator chooses to convert it — silently
  // re-housing someone's existing page is not ours to do.
  const [usingBuilder, setUsingBuilder] = useState(isNew || (page?.bodyJson.length ?? 0) > 0);

  // A page is a code page when its body is empty (new) or exactly one HTML
  // block. Anything else is a block page and opens in the block editor.
  const codeMode =
    blocks.length === 0 || (blocks.length === 1 && blocks[0].type === "customHtml");
  const codeHtml = blocks[0]?.type === "customHtml" ? blocks[0].html : "";
  // §10 requires "a one-click switch to the block editor before anything is
  // saved" out of a new (code-mode) page. codeMode itself stays purely derived
  // from `blocks` — this is the operator's override on top of it. It only ever
  // pushes code -> blocks; going back is `blocks = []`, which the operator can
  // already do from inside the block editor, so there's no need for a return path.
  const [forceBlocks, setForceBlocks] = useState(false);
  const showCodePanes = codeMode && !forceBlocks;
  const parsedLd = parseJsonLd(jsonLdText);

  const convertToBlocks = useCallback(() => {
    const html = bodyHtml.trim();
    setBlocks(html ? [{ id: newBlockId(), type: "richText", html }] : []);
    setUsingBuilder(true);
  }, [bodyHtml]);

  // A newly-created page: move to its real edit URL so refresh/links work.
  useEffect(() => {
    if (isNew && state.ok && state.slug) {
      router.replace(`/cms/${state.slug}`);
    }
  }, [isNew, state, router]);

  // Everything the form would send, as one string — the cheapest honest answer
  // to "has anything changed since the last save?".
  const snapshot = useMemo(
    () =>
      JSON.stringify([
        title,
        slug,
        metaDescription,
        ogImageUrl,
        blocks,
        usingBuilder ? "" : bodyHtml,
        headline,
        pageCss,
        pageJs,
        jsonLdText,
      ]),
    [
      title,
      slug,
      metaDescription,
      ogImageUrl,
      blocks,
      usingBuilder,
      bodyHtml,
      headline,
      pageCss,
      pageJs,
      jsonLdText,
    ],
  );
  // Re-baseline the moment a save result arrives, and only then — adjusting
  // state during render rather than in an effect, so "Unsaved changes" is never
  // briefly wrong on the frame after a save.
  const [lastSave, setLastSave] = useState({ state, snapshot });
  if (lastSave.state !== state) {
    setLastSave({ state, snapshot: state.ok ? snapshot : lastSave.snapshot });
  }
  const dirty = snapshot !== lastSave.snapshot;

  // Closing the tab mid-edit loses the page — the browser's own prompt is the
  // only thing that can interrupt that, and it only fires if we ask.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const problem = slug ? slugProblem(slug) : null;
  const catProblem = categoryProblem(category);
  const publicHref = cmsPagePath(category || null, slug);
  const incomplete = usingBuilder ? blocks.filter((b) => !isRenderable(b)).length : 0;

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-4">
        <input type="hidden" name="bodyHtml" value={usingBuilder ? "" : bodyHtml} />
        <input type="hidden" name="bodyJson" value={JSON.stringify(usingBuilder ? blocks : [])} />
        <input type="hidden" name="headline" value={headline} />
        <input type="hidden" name="pageCss" value={pageCss} />
        <input type="hidden" name="pageJs" value={pageJs} />
        <input type="hidden" name="jsonLd" value={jsonLdText} />
        {/* No hidden status field: the two submit buttons carry their own
            `name="status"`, so the value is whatever was actually clicked.
            Routing it through state instead sent the PREVIOUS status, because
            the form submits during the click event and React re-renders after
            it — the first Publish click on a new page saved a draft. */}
        {/* Template marking has no UI until Stage E, but a save must round-trip
            it — an absent field would quietly un-mark an existing template. */}
        <input type="hidden" name="isTemplate" value={page?.isTemplate ? "on" : ""} />
        <input type="hidden" name="templateLabel" value={page?.templateLabel ?? ""} />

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
          <label className="block text-xs font-medium text-muted" htmlFor="headline">
            Headline — the H1 on the page
          </label>
          <input
            id="headline"
            className={`${inputCls} mt-1`}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          />
          <p className="mt-1 text-xs text-secondary">
            Leave blank to reuse the title above. The title is what search results show.
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Category — optional; groups the page under a URL prefix
          </label>
          <input
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="blog"
            className={`${inputCls} mt-1 max-w-xs`}
          />
          {catProblem && <p className="mt-1 text-sm text-red-700">{catProblem}</p>}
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
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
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
            value={ogImageUrl}
            onChange={(e) => setOgImageUrl(e.target.value)}
            placeholder="https://…"
            className={`${inputCls} mt-1`}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-muted">Page type</label>
            <select
              name="pageType"
              value={pageType}
              onChange={(e) => setPageType(e.target.value as CmsPageType)}
              className={`${inputCls} mt-1`}
            >
              <option value="page">Standalone page</option>
              <option value="article">Article — adds author and dates to search results</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted">Author (articles only)</label>
            <input
              name="authorName"
              defaultValue={page?.authorName ?? ""}
              className={`${inputCls} mt-1`}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-muted">
            Canonical URL — only if this page duplicates another
          </label>
          <input
            name="canonicalUrl"
            defaultValue={page?.canonicalUrl ?? ""}
            placeholder="https://getkickr.com/…"
            className={`${inputCls} mt-1`}
          />
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="noindex" defaultChecked={page?.noindex ?? false} />
          Hide from search engines (also removes it from the sitemap)
        </label>

        <div>
          <label className="block text-xs font-medium text-muted">Page</label>
          <div className="mt-1">
            {usingBuilder ? (
              showCodePanes ? (
                <div className="space-y-3">
                  <Segmented
                    label="Editor mode"
                    value={codeView}
                    onChange={setCodeView}
                    options={[
                      { value: "edit", label: "Edit" },
                      { value: "preview", label: "Preview" },
                    ]}
                  />
                  {codeView === "edit" ? (
                    <CodePanes
                      html={codeHtml}
                      css={pageCss}
                      js={pageJs}
                      jsonLd={jsonLdText}
                      onChange={(field, value) => {
                        if (field === "css") setPageCss(value);
                        else if (field === "js") setPageJs(value);
                        else if (field === "jsonLd") setJsonLdText(value);
                        // Functional form: the closure form has already lost a
                        // block in this codebase when two edits landed in one
                        // React batch.
                        else
                          setBlocks((prev) =>
                            prev.length === 1 && prev[0].type === "customHtml"
                              ? [{ ...prev[0], html: value }]
                              : [{ id: newBlockId(), type: "customHtml", html: value, css: "" }],
                          );
                      }}
                    />
                  ) : (
                    <CodePreview slug={slug || "preview"} html={codeHtml} css={pageCss} js={pageJs} />
                  )}
                  <MediaPanel />
                  {/* Only offered while the HTML pane is empty: once the operator
                      has written HTML, switching would silently drop it (the
                      block editor starts from `blocks`, and this control doesn't
                      carry codeHtml over as a block). Gating on emptiness — rather
                      than carrying the HTML into the switch as a preserved
                      customHtml block — keeps this a true "before anything is
                      saved" affordance for a blank new page, not a lossy
                      converter competing with the explicit "Rebuild with blocks"
                      flow the legacy editor already has. */}
                  {codeHtml.trim() === "" && (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setForceBlocks(true)}
                      >
                        Use the block editor instead
                      </Button>
                      <span className="text-xs text-secondary">
                        Blocks are the typed editor — FAQ, tables, steps — rather than
                        hand-written HTML. Nothing is saved until you hit publish.
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <BlockEditor initialBlocks={blocks} title={title} onChange={setBlocks} />
              )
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

        {incomplete > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {incomplete} block{incomplete === 1 ? "" : "s"} still need
            {incomplete === 1 ? "s" : ""} filling in — open the ones marked{" "}
            <span className="font-semibold">Incomplete</span> above. Saving now would drop{" "}
            {incomplete === 1 ? "it" : "them"}.
          </p>
        )}

        <SeoPanel
          title={title}
          metaDescription={metaDescription}
          ogImageUrl={ogImageUrl}
          blocks={usingBuilder ? blocks : []}
          jsonLdTypes={parsedLd.ok ? jsonLdTypes(parsedLd.value) : []}
          pageType={pageType}
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
          {/* onClick only updates the "Saved ✓ · live/draft" label; the
              submitted value comes from name/value above it. */}
          <Button
            type="submit"
            name="status"
            value="published"
            disabled={pending || !!problem || !!catProblem}
            onClick={() => setStatus("published")}
          >
            {pending ? "Saving…" : "Publish"}
          </Button>
          <Button
            type="submit"
            name="status"
            value="draft"
            variant="secondary"
            disabled={pending || !!problem || !!catProblem}
            onClick={() => setStatus("draft")}
          >
            Save as draft
          </Button>
          {!pending && state.error && (
            <span role="alert" className="text-sm text-red-700">
              {state.error}
            </span>
          )}
          {/* Once you type again, "Saved ✓" is a lie — say what's true now. */}
          {!pending && state.ok && !dirty && (
            <span role="status" className="text-sm font-medium text-brand-600">
              Saved ✓ {status === "published" ? "· live" : "· draft"}
            </span>
          )}
          {!pending && dirty && (
            <span className="text-sm text-secondary">Unsaved changes</span>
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
            // Deleting a published page breaks its live URL — no undo, so ask.
            onClick={(e) => {
              if (!window.confirm(`Delete "${page.title}"? This can't be undone.`)) {
                e.preventDefault();
              }
            }}
          >
            Delete this page
          </Button>
        </form>
      )}
    </div>
  );
}
