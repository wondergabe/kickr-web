"use client";

import { useState } from "react";
import { uploadCmsMedia, UPLOAD_FAILED } from "./upload";
import { Button } from "@/components/ui/Button";

/**
 * Upload an image and get its URL back to paste into hand-written HTML. The
 * block editor uploads inline; a code page has no field to drop an image into,
 * so the URL itself is the deliverable.
 *
 * Session-scoped: this lists what you uploaded here, not the whole bucket.
 * Listing the bucket needs its own operator-gated RPC — worth adding when the
 * library grows past what one sitting produces.
 */
export function MediaPanel() {
  const [urls, setUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const url = await uploadCmsMedia(file);
      setUrls((prev) => [url, ...prev]);
    } catch {
      setError(UPLOAD_FAILED);
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Images</h2>
      <label className="text-xs font-medium text-muted" htmlFor="media-upload">
        Upload an image
      </label>
      <input
        id="media-upload"
        type="file"
        accept="image/*"
        disabled={busy}
        onChange={onPick}
        className="text-xs"
      />
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {urls.map((url) => (
          <li key={url} className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate text-xs text-muted">{url}</code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigator.clipboard.writeText(url)}
            >
              Copy
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
