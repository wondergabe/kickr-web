"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Renders the preview inside an iframe rather than a narrow <div>, because a
 * 390px-wide div on a desktop screen still matches `sm:` and `lg:` — it would
 * show the operator the desktop layout and call it mobile. An iframe has its own
 * viewport, so the breakpoints fire for real and "Mobile" means mobile.
 *
 * The page's own stylesheets are cloned into the frame, so what renders here is
 * the live site's CSS, not a copy of it.
 */
export function DevicePreview({
  width,
  children,
}: {
  /** Frame width in px, or null to fill the available space. */
  width: number | null;
  children: React.ReactNode;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(400);

  const measure = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    setHeight(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight, 200));
  }, []);

  // about:blank iframes are ready immediately in some browsers and after `load`
  // in others — wire both, and bail if the document is already prepared.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let cancelled = false;
    let observer: ResizeObserver | undefined;

    // Idempotent: the frame is only dressed once, but every call still mounts.
    // (React runs effects twice in development — a version that bailed out on
    // the "already dressed" flag would leave the second, live run unmounted.)
    const prepare = async () => {
      const doc = frame.contentDocument;
      if (!doc) return;

      if (doc.body.dataset.dressed !== "1") {
        doc.body.dataset.dressed = "1";
        const clones = [...document.head.querySelectorAll('link[rel="stylesheet"], style')].map(
          (node) => doc.head.appendChild(node.cloneNode(true)) as HTMLElement,
        );
        doc.documentElement.className = document.documentElement.className;
        doc.body.className = document.body.className;

        // Mount once the cloned stylesheets have loaded: rendering into an
        // unstyled document and letting the CSS land afterwards leaves the first
        // paint unstyled, and browsers don't reliably restyle a tree in a frame
        // that isn't on screen yet. Time-boxed, because a preview that never
        // appears is far worse than one that flashes unstyled.
        await Promise.race([
          Promise.all(
            clones
              .filter((node): node is HTMLLinkElement => node.tagName === "LINK")
              .map(
                (link) =>
                  new Promise<void>((resolve) => {
                    if (link.sheet) return resolve();
                    link.addEventListener("load", () => resolve(), { once: true });
                    link.addEventListener("error", () => resolve(), { once: true });
                  }),
              ),
          ),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      }
      if (cancelled) return;
      setMountNode(doc.body);

      // Grow the frame with its content so the preview never scrolls inside a
      // box — the operator should see the whole page as one column. This catches
      // late reflows (images loading); content edits are measured on render.
      observer = new ResizeObserver(measure);
      observer.observe(doc.body);
    };

    const onLoad = () => void prepare();
    void prepare();
    frame.addEventListener("load", onLoad);
    return () => {
      cancelled = true;
      frame.removeEventListener("load", onLoad);
      observer?.disconnect();
    };
  }, [measure]);

  // Re-measure whenever the previewed blocks change.
  useEffect(measure, [children, mountNode, width, measure]);

  return (
    <iframe
      ref={frameRef}
      title="Page preview"
      // Same-origin so the stylesheet clone and the React portal both work; the
      // content is the operator's own page, already sanitized on save.
      className="mx-auto block w-full rounded-card border border-border bg-background shadow-soft"
      style={{ maxWidth: width ? `${width}px` : undefined, height: `${height}px` }}
    >
      {mountNode ? createPortal(children, mountNode) : null}
    </iframe>
  );
}
