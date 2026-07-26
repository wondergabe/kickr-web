"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Editor } from "../Editor";
import { uploadCmsMedia, UPLOAD_FAILED } from "../upload";
import { inputCls, RowButton } from "../controls";
import { TableField } from "./TableField";
import type { FieldDescriptor } from "@/lib/cms/blocks/registry";

/*
 * The editor's form controls, rendered from a block's field descriptors rather
 * than hand-written per block type. Every control is uncontrolled-ish in the
 * same way: it reads its value out of the block record and reports a change up,
 * so BlockEditor stays the single owner of the blocks array.
 */

type Rec = Record<string, unknown>;

function Label({ children, help }: { children: React.ReactNode; help?: string }) {
  return (
    <>
      <label className="block text-xs font-medium text-muted">{children}</label>
      {help && <p className="mt-0.5 text-xs text-secondary">{help}</p>}
    </>
  );
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function strList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(str) : [];
}

// ── Image ────────────────────────────────────────────────────────────────────

function ImageField({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File) {
    setError(null);
    setUploading(true);
    try {
      onChange(await uploadCmsMedia(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : UPLOAD_FAILED);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <Label help={help}>{label}</Label>
      <div className="mt-1 flex flex-wrap items-start gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element -- operator-supplied URL, thumbnail only
          <img
            src={value}
            alt=""
            className="h-16 w-24 rounded-lg border border-border object-cover"
          />
        )}
        <div className="min-w-[12rem] flex-1 space-y-2">
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://…"
            className={inputCls}
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? "Uploading…" : "Upload"}
            </Button>
            {value && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void pick(f);
          e.target.value = "";
        }}
      />
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// ── Repeatable sub-items ─────────────────────────────────────────────────────

function ListField({
  field,
  value,
  onChange,
}: {
  field: Extract<FieldDescriptor, { kind: "list" }>;
  value: Rec[];
  onChange: (next: Rec[]) => void;
}) {
  const items = Array.isArray(value) ? value : [];

  const update = (i: number, patch: Rec) =>
    onChange(items.map((item, j) => (j === i ? { ...item, ...patch } : item)));
  const move = (i: number, by: number) => {
    const next = [...items];
    const to = i + by;
    if (to < 0 || to >= next.length) return;
    [next[i], next[to]] = [next[to], next[i]];
    onChange(next);
  };

  return (
    <div>
      <Label>{field.label}</Label>
      <div className="mt-2 space-y-3">
        {items.map((item, i) => (
          <div key={i} className="rounded-lg border border-border bg-background/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-secondary">#{i + 1}</span>
              <div className="flex items-center gap-1">
                <RowButton label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑
                </RowButton>
                <RowButton
                  label="Move down"
                  disabled={i === items.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </RowButton>
                <RowButton
                  label="Remove"
                  danger
                  onClick={() => onChange(items.filter((_, j) => j !== i))}
                >
                  ✕
                </RowButton>
              </div>
            </div>
            <div className="space-y-3">
              {field.itemFields.map((sub) => (
                <FieldControl
                  key={sub.key}
                  field={sub}
                  value={item[sub.key]}
                  onChange={(next) => update(i, { [sub.key]: next })}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onChange([...items, field.newItem()])}
        >
          + {field.addLabel}
        </Button>
      </div>
    </div>
  );
}

// ── Dispatcher ───────────────────────────────────────────────────────────────

export function FieldControl({
  field,
  value,
  block,
  onChange,
  onPatch,
}: {
  field: FieldDescriptor;
  value: unknown;
  /**
   * The whole block record — only the `table` kind needs it, because a table's
   * columns and rows have to change together. Repeatable list items don't pass
   * it, which is why `table` is a block-level kind.
   */
  block?: Rec;
  onChange: (next: unknown) => void;
  onPatch?: (patch: Rec) => void;
}) {
  switch (field.kind) {
    case "text":
      return (
        <div>
          <Label help={field.help}>{field.label}</Label>
          <input
            value={str(value)}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={`${inputCls} mt-1`}
          />
        </div>
      );

    case "textarea": {
      // prosCons stores its bullets as string[]; the same control edits them one
      // per line. Blank lines are kept while typing — filtering them on every
      // keystroke would eat the newline the moment it's pressed — and dropped on
      // save instead.
      const lines = Array.isArray(value);
      return (
        <div>
          <Label>{field.label}</Label>
          <textarea
            value={lines ? strList(value).join("\n") : str(value)}
            placeholder={field.placeholder}
            rows={field.rows ?? 3}
            onChange={(e) => onChange(lines ? e.target.value.split("\n") : e.target.value)}
            className={`${inputCls} mt-1 ${field.mono ? "font-mono" : ""}`}
          />
        </div>
      );
    }

    case "select":
      return (
        <div>
          <Label>{field.label}</Label>
          <select
            value={String(value ?? field.options[0]?.value ?? "")}
            onChange={(e) => onChange(field.numeric ? Number(e.target.value) : e.target.value)}
            className={`${inputCls} mt-1 max-w-xs`}
          >
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      );

    case "image":
      return (
        <ImageField
          label={field.label}
          help={field.help}
          value={str(value)}
          onChange={onChange}
        />
      );

    case "richtext":
      return (
        <div>
          <Label>{field.label}</Label>
          <div className="mt-1">
            {/* The same WYSIWYG the single-body editor uses, minus its own
                preview chrome — the block editor previews the whole page. */}
            <Editor compact initialHtml={str(value)} onChange={onChange} />
          </div>
        </div>
      );

    case "list":
      return (
        <ListField
          field={field}
          value={Array.isArray(value) ? (value as Rec[]) : []}
          onChange={onChange}
        />
      );

    case "table":
      // Both halves of the grid move in one patch — writing columns and rows
      // separately would leave a render with rows the old width.
      if (!onPatch) return null;
      return (
        <TableField
          label={field.label}
          columns={strList(value)}
          rows={(Array.isArray(block?.rows) ? block.rows : []).map(strList)}
          onChange={(next) => onPatch({ [field.key]: next.columns, rows: next.rows })}
        />
      );
  }
}
