"use client";

import { useEffect, useRef, useState } from "react";
import { BlockRenderer } from "@/components/cms/BlockRenderer";
import { CmsPageHeader } from "@/components/cms/CmsPageHeader";
import { BLOCK_MENU, BLOCK_REGISTRY } from "@/lib/cms/blocks/registry";
import { newBlockId, type Block, type BlockType } from "@/lib/cms/blocks/types";
import { DevicePreview } from "./DevicePreview";
import { FieldControl, RowButton } from "./fields/Fields";

/**
 * The page builder. An operator composes a page out of designed blocks and
 * reorders them; they never touch layout, classes, or HTML, which is exactly
 * why every page it produces is on-brand and survives a 390px screen.
 *
 * Blocks live here as the single source of truth and are handed up as JSON for
 * the hidden form field. Reorder and duplicate work off each block's `id` —
 * never its index, which changes under them the moment anything moves.
 */
export function BlockEditor({
  initialBlocks,
  title,
  onChange,
}: {
  initialBlocks: Block[];
  /** Shown in the preview as the page's <h1>, exactly as the live page renders it. */
  title: string;
  onChange: (blocks: Block[]) => void;
}) {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [expanded, setExpanded] = useState<string | null>(initialBlocks[0]?.id ?? null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");

  // Every mutation is a functional update: two clicks landing in the same batch
  // would otherwise both read the pre-click array and one would be lost.
  // `onChange` is reported from an effect so the mutators stay side-effect-free.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    onChangeRef.current(blocks);
  }, [blocks]);

  const add = (type: BlockType) => {
    const block = BLOCK_REGISTRY[type].defaults();
    setBlocks((prev) => [...prev, block]);
    setExpanded(block.id);
    setMode("edit");
  };

  const setField = (id: string, key: string, value: unknown) =>
    setBlocks((prev) => prev.map((b) => (b.id === id ? ({ ...b, [key]: value } as Block) : b)));

  const move = (id: string, by: number) =>
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const to = i + by;
      if (i < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[to]] = [next[to], next[i]];
      return next;
    });

  const duplicate = (id: string) => {
    const copyId = newBlockId();
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      if (i < 0) return prev;
      // Deep copy so the twin's list items aren't the original's list items.
      const copy = { ...structuredClone(prev[i]), id: copyId } as Block;
      return [...prev.slice(0, i + 1), copy, ...prev.slice(i + 1)];
    });
    setExpanded(copyId);
  };

  const remove = (id: string) => setBlocks((prev) => prev.filter((b) => b.id !== id));

  const segBtn = (active: boolean) =>
    [
      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
      active ? "bg-brand text-white" : "text-muted hover:text-foreground",
    ].join(" ");

  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/85 px-2 py-1.5 backdrop-blur">
        <span className="px-1 text-xs text-secondary">
          {blocks.length} block{blocks.length === 1 ? "" : "s"}
        </span>
        <div className="flex items-center gap-2">
          {mode === "preview" && (
            <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
              <button type="button" className={segBtn(device === "mobile")} onClick={() => setDevice("mobile")}>
                Mobile
              </button>
              <button type="button" className={segBtn(device === "desktop")} onClick={() => setDevice("desktop")}>
                Desktop
              </button>
            </div>
          )}
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            <button type="button" className={segBtn(mode === "edit")} onClick={() => setMode("edit")}>
              Edit
            </button>
            <button type="button" className={segBtn(mode === "preview")} onClick={() => setMode("preview")}>
              Preview
            </button>
          </div>
        </div>
      </div>

      {mode === "edit" ? (
        <div className="space-y-3 p-3">
          {blocks.length === 0 && (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
              An empty page. Add a block to start.
            </p>
          )}

          {blocks.map((block, i) => {
            const def = BLOCK_REGISTRY[block.type];
            const isOpen = expanded === block.id;
            return (
              <div key={block.id} className="rounded-lg border border-border bg-background/40">
                <div className="flex items-center gap-2 px-2 py-2">
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : block.id)}
                    aria-expanded={isOpen}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      aria-hidden
                      className={`text-muted transition-transform ${isOpen ? "rotate-90" : ""}`}
                    >
                      ▸
                    </span>
                    <span className="shrink-0 rounded-md bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
                      {def.label}
                    </span>
                    <span className="truncate text-sm text-muted">{def.summary(block)}</span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <RowButton label="Move up" disabled={i === 0} onClick={() => move(block.id, -1)}>
                      ↑
                    </RowButton>
                    <RowButton
                      label="Move down"
                      disabled={i === blocks.length - 1}
                      onClick={() => move(block.id, 1)}
                    >
                      ↓
                    </RowButton>
                    <RowButton label="Duplicate" onClick={() => duplicate(block.id)}>
                      ⧉
                    </RowButton>
                    <RowButton label="Delete block" onClick={() => remove(block.id)}>
                      ✕
                    </RowButton>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-4 border-t border-border px-3 py-4">
                    {def.fields.map((field) => (
                      <FieldControl
                        key={field.key}
                        field={field}
                        value={(block as unknown as Record<string, unknown>)[field.key]}
                        onChange={(next) => setField(block.id, field.key, next)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="rounded-lg border border-dashed border-border p-3">
            <p className="mb-2 text-xs font-medium text-muted">Add a block</p>
            <div className="flex flex-wrap gap-2">
              {BLOCK_MENU.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  title={item.blurb}
                  onClick={() => add(item.type)}
                  className="rounded-lg border border-border bg-card px-3 py-2 text-left text-sm font-medium transition-colors hover:border-brand/40 hover:text-brand"
                >
                  + {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-foreground/[0.03] p-4">
          {/* Real breakpoints, because the preview is its own viewport. */}
          <DevicePreview width={device === "mobile" ? 390 : null}>
            <CmsPageHeader
              title={title || "Untitled page"}
              spacing={blocks.length > 0 ? "sm" : "md"}
            />
            <BlockRenderer blocks={blocks} />
          </DevicePreview>
          <p className="mt-2 text-center text-xs text-secondary">
            {device === "mobile" ? "Phone width (390px)" : "Desktop width"} · exactly how the page
            renders live
          </p>
        </div>
      )}
    </div>
  );
}
