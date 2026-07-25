"use client";

import { useCallback, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor as TiptapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { Callout, CtaButton } from "./extensions";
import { CmsProse } from "@/components/cms/CmsProse";
import { uploadCmsMedia, UPLOAD_FAILED } from "./upload";

/** Toolbar button. `active` reflects the current selection's marks/nodes. */
function TBtn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={active}
      className={[
        "inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-medium transition-colors disabled:opacity-40",
        active ? "bg-brand text-white" : "text-foreground hover:bg-brand/10 hover:text-brand",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px bg-border" />;
}

function Toolbar({
  editor,
  onPickImage,
  onAddButton,
  uploading,
}: {
  editor: TiptapEditor;
  onPickImage: () => void;
  onAddButton: () => void;
  uploading: boolean;
}) {
  const setLink = useCallback(() => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (leave blank to remove):", prev ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  return (
    <div className="flex flex-wrap items-center gap-1">
      <TBtn title="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
        <strong>B</strong>
      </TBtn>
      <TBtn title="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <em>I</em>
      </TBtn>
      <Divider />
      <TBtn title="Heading 2" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        H2
      </TBtn>
      <TBtn title="Heading 3" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        H3
      </TBtn>
      <Divider />
      <TBtn title="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        • List
      </TBtn>
      <TBtn title="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        1. List
      </TBtn>
      <TBtn title="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        ❝
      </TBtn>
      <Divider />
      <TBtn title="Callout box" active={editor.isActive("callout")} onClick={() => editor.chain().focus().toggleWrap("callout").run()}>
        Callout
      </TBtn>
      <TBtn title="Call-to-action button" onClick={onAddButton}>
        Button
      </TBtn>
      <TBtn title="Link" active={editor.isActive("link")} onClick={setLink}>
        Link
      </TBtn>
      <TBtn title="Insert image" disabled={uploading} onClick={onPickImage}>
        {uploading ? "Uploading…" : "Image"}
      </TBtn>
    </div>
  );
}

/**
 * WYSIWYG rich-text editor with curated mobile-safe blocks and a live device
 * preview. Emits HTML via `onChange`; the server action sanitizes before
 * persisting.
 *
 * `compact` drops the preview toggle and shrinks the writing area — the mode for
 * a rich-text *field inside a block*, where the page builder already previews
 * the whole page and a second preview of one field would only be noise.
 */
export function Editor({
  initialHtml,
  onChange,
  compact = false,
}: {
  initialHtml: string;
  onChange: (html: string) => void;
  compact?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  const [html, setHtml] = useState(initialHtml || "<p></p>");
  const [words, setWords] = useState(0);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Image.configure({ inline: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      Callout,
      CtaButton,
    ],
    content: initialHtml || "<p></p>",
    onUpdate: ({ editor }) => {
      const next = editor.getHTML();
      setHtml(next);
      setWords(editor.getText().trim().split(/\s+/).filter(Boolean).length);
      onChange(next);
    },
    editorProps: {
      attributes: {
        class:
          `${compact ? "min-h-[10rem]" : "min-h-[24rem]"} px-4 py-3 outline-none ` +
          "[&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:text-xl [&_h3]:font-semibold " +
          "[&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-6 " +
          "[&_blockquote]:mt-3 [&_blockquote]:border-l-4 [&_blockquote]:border-brand/30 [&_blockquote]:pl-4 [&_blockquote]:italic " +
          "[&_a]:text-brand [&_a]:underline [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-card " +
          "[&_.cms-callout]:my-4 [&_.cms-callout]:rounded-card [&_.cms-callout]:border [&_.cms-callout]:border-brand/20 [&_.cms-callout]:bg-brand/[0.06] [&_.cms-callout]:p-4 " +
          "[&_.cms-button]:mt-4 [&_.cms-button]:inline-flex [&_.cms-button]:rounded-full [&_.cms-button]:bg-brand [&_.cms-button]:px-5 [&_.cms-button]:py-2.5 [&_.cms-button]:font-semibold [&_.cms-button]:text-white [&_.cms-button]:no-underline",
      },
    },
  });

  const addButton = useCallback(() => {
    if (!editor) return;
    const text = window.prompt("Button label:", "Learn more");
    if (text === null) return;
    const href = window.prompt("Button links to (URL):", "https://");
    if (href === null) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: "ctaButton",
        attrs: { href: href || "#" },
        content: [{ type: "text", text: text || "Learn more" }],
      })
      .run();
  }, [editor]);

  const uploadImage = useCallback(
    async (file: File) => {
      if (!editor) return;
      setUploadError(null);
      setUploading(true);
      try {
        const url = await uploadCmsMedia(file);
        editor.chain().focus().setImage({ src: url, alt: file.name }).run();
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : UPLOAD_FAILED);
      } finally {
        setUploading(false);
      }
    },
    [editor],
  );

  if (!editor) {
    return (
      <div className="rounded-card border border-border bg-card px-4 py-3 text-sm text-muted">
        Loading editor…
      </div>
    );
  }

  const segBtn = (active: boolean) =>
    [
      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
      active ? "bg-brand text-white" : "text-muted hover:text-foreground",
    ].join(" ");

  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      {/* Sticky control bar: formatting (edit mode) + edit/preview switch. */}
      <div
        className={[
          "z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/85 px-2 py-1.5 backdrop-blur",
          // A nested field editor must not stick — several of them on one screen
          // would pin a stack of toolbars under the header.
          compact ? "" : "sticky top-16",
        ].join(" ")}
      >
        {mode === "edit" ? (
          <Toolbar
            editor={editor}
            uploading={uploading}
            onPickImage={() => fileRef.current?.click()}
            onAddButton={addButton}
          />
        ) : (
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            <button type="button" className={segBtn(device === "mobile")} onClick={() => setDevice("mobile")}>
              Mobile
            </button>
            <button type="button" className={segBtn(device === "desktop")} onClick={() => setDevice("desktop")}>
              Desktop
            </button>
          </div>
        )}
        {!compact && (
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            <button type="button" className={segBtn(mode === "edit")} onClick={() => setMode("edit")}>
              Edit
            </button>
            <button
              type="button"
              className={segBtn(mode === "preview")}
              onClick={() => setMode("preview")}
            >
              Preview
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadImage(f);
          e.target.value = "";
        }}
      />

      {mode === "edit" ? (
        <EditorContent editor={editor} />
      ) : (
        <div className="bg-foreground/[0.03] p-4">
          <div
            className={[
              "mx-auto rounded-card border border-border bg-background p-5 shadow-soft transition-all",
              device === "mobile" ? "max-w-[390px]" : "max-w-3xl",
            ].join(" ")}
          >
            {/* Same renderer + styles as the live page, so this is true fidelity. */}
            <CmsProse html={html} />
          </div>
          <p className="mt-2 text-center text-xs text-secondary">
            {device === "mobile" ? "Phone width (390px)" : "Desktop width"} · exactly how the page renders live
          </p>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-border px-4 py-1.5 text-xs text-secondary">
        <span>{words} word{words === 1 ? "" : "s"}</span>
        {uploadError && (
          <span role="alert" className="text-red-700">
            {uploadError}
          </span>
        )}
      </div>
    </div>
  );
}
