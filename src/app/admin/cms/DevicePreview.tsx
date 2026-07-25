"use client";

import { useEffect, useRef, useState } from "react";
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
  const [height, setHeight] = useState(600);

  // about:blank iframes are ready immediately in some browsers and after `load`
  // in others — wire both, and bail if the document is already prepared.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let observer: ResizeObserver | undefined;

    const prepare = () => {
      const doc = frame.contentDocument;
      if (!doc || doc.body.dataset.ready === "1") return;

      for (const node of document.head.querySelectorAll('link[rel="stylesheet"], style')) {
        doc.head.appendChild(node.cloneNode(true));
      }
      doc.documentElement.className = document.documentElement.className;
      doc.body.className = document.body.className;
      doc.body.dataset.ready = "1";
      setMountNode(doc.body);

      // Grow the frame with its content so the preview never scrolls inside a
      // box — the operator should see the whole page as one column.
      observer = new ResizeObserver(() => {
        setHeight(Math.max(doc.documentElement.scrollHeight, doc.body.scrollHeight, 200));
      });
      observer.observe(doc.body);
    };

    prepare();
    frame.addEventListener("load", prepare);
    return () => {
      frame.removeEventListener("load", prepare);
      observer?.disconnect();
    };
  }, []);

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
