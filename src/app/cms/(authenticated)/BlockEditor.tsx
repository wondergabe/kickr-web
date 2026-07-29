"use client";

import { useEffect, useRef, useState } from "react";
import { BlockRenderer } from "@/components/cms/BlockRenderer";
import { CmsPageHeader } from "@/components/cms/CmsPageHeader";
import { IconChevronDown } from "@/components/ui/icons";
import { BLOCK_ORDER, BLOCK_REGISTRY } from "@/lib/cms/blocks/registry";
import { newBlockId, type Block, type BlockType } from "@/lib/cms/blocks/types";
import { blockProblems, isRenderable } from "@/lib/cms/blocks/validate";
import { bodyOwnsH1 } from "@/lib/cms/blocks/outline";
import { DevicePreview } from "./DevicePreview";
import { RowButton, Segmented } from "./controls";
import { FieldControl } from "./fields/Fields";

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
  /** The preview's <h1>, exactly as the live page renders it — unless a Custom
   *  HTML block brings its own, in which case the header stands down there too. */
  title: string;
  onChange: (blocks: Block[]) => void;
}) {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [expanded, setExpanded] = useState<string | null>(initialBlocks[0]?.id ?? null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [device, setDevice] = useState<"mobile" | "desktop">("desktop");
  /** Which gap between blocks has its add-menu open, if any. */
  const [addingAt, setAddingAt] = useState<number | null>(null);
  /** The block to scroll to — set on add/duplicate so it can't land off-screen. */
  const [landedOn, setLandedOn] = useState<string | null>(null);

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

  const land = (id: string) => {
    setExpanded(id);
    setLandedOn(id);
    setAddingAt(null);
    setMode("edit");
  };

  const add = (type: BlockType, index: number) => {
    const block = BLOCK_REGISTRY[type].defaults();
    setBlocks((prev) => [...prev.slice(0, index), block, ...prev.slice(index)]);
    land(block.id);
  };

  // Fields that only make sense together (a table's columns and rows) land in one
  // patch, so no render ever sees rows squared to the previous column count.
  const setFields = (id: string, patch: Record<string, unknown>) =>
    setBlocks((prev) => prev.map((b) => (b.id === id ? ({ ...b, ...patch } as Block) : b)));

  const setField = (id: string, key: string, value: unknown) => setFields(id, { [key]: value });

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
    land(copyId);
  };

  const remove = (block: Block) => {
    // Only guard blocks with something in them — confirming an empty one you
    // just added is friction, losing a written one to a stray click is not.
    const label = BLOCK_REGISTRY[block.type].label.toLowerCase();
    if (isRenderable(block) && !window.confirm(`Delete this ${label} block?`)) return;
    setBlocks((prev) => prev.filter((b) => b.id !== block.id));
  };

  const incomplete = blocks.filter((b) => !isRenderable(b)).length;

  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/85 px-2 py-1.5 backdrop-blur">
        <span className="px-1 text-xs text-secondary">
          {blocks.length} block{blocks.length === 1 ? "" : "s"}
          {incomplete > 0 && (
            <span className="font-medium text-amber-700"> · {incomplete} incomplete</span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {mode === "preview" && (
            <Segmented
              label="Preview width"
              value={device}
              onChange={setDevice}
              options={[
                { value: "mobile", label: "Mobile" },
                { value: "desktop", label: "Desktop" },
              ]}
            />
          )}
          <Segmented
            label="Editor mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: "edit", label: "Edit" },
              { value: "preview", label: "Preview" },
            ]}
          />
        </div>
      </div>

      {mode === "edit" ? (
        <div className="p-3">
          {blocks.length === 0 ? (
            <p className="mb-3 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
              An empty page. Pick a block to start — most pages open with a hero.
            </p>
          ) : (
            blocks.map((block, i) => (
              <div key={block.id}>
                {i > 0 &&
                  (addingAt === i ? (
                    <AddMenu onPick={(type) => add(type, i)} onCancel={() => setAddingAt(null)} />
                  ) : (
                    <Inserter onOpen={() => setAddingAt(i)} />
                  ))}
                <BlockRow
                  block={block}
                  isFirst={i === 0}
                  isLast={i === blocks.length - 1}
                  isOpen={expanded === block.id}
                  landed={landedOn === block.id}
                  onToggle={() => setExpanded(expanded === block.id ? null : block.id)}
                  onMove={(by) => move(block.id, by)}
                  onDuplicate={() => duplicate(block.id)}
                  onRemove={() => remove(block)}
                  onField={(key, value) => setField(block.id, key, value)}
                  onPatch={(patch) => setFields(block.id, patch)}
                />
              </div>
            ))
          )}

          <div className="mt-3">
            <AddMenu onPick={(type) => add(type, blocks.length)} />
          </div>
        </div>
      ) : (
        <div className="bg-foreground/[0.03] p-4">
          {/* Real breakpoints, because the preview is its own viewport. */}
          <DevicePreview width={device === "mobile" ? 390 : null}>
            <CmsPageHeader
              title={title || "Untitled page"}
              spacing={blocks.length > 0 ? "sm" : "md"}
              // Same handover the live page makes, so the preview keeps showing
              // the real heading — including when the operator's own HTML owns it.
              showTitle={!bodyOwnsH1(blocks)}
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

/** One row of the block list: summary when collapsed, its field form when open. */
function BlockRow({
  block,
  isFirst,
  isLast,
  isOpen,
  landed,
  onToggle,
  onMove,
  onDuplicate,
  onRemove,
  onField,
  onPatch,
}: {
  block: Block;
  isFirst: boolean;
  isLast: boolean;
  isOpen: boolean;
  /** Just added or duplicated — scroll it into view so it can't appear off-screen. */
  landed: boolean;
  onToggle: () => void;
  onMove: (by: number) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onField: (key: string, value: unknown) => void;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const def = BLOCK_REGISTRY[block.type];
  const problems = blockProblems(block);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (landed) ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [landed]);

  return (
    <div ref={ref} className="rounded-lg border border-border bg-background/40">
      <div className="flex items-center gap-2 px-2 py-2">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <IconChevronDown
            className={`h-4 w-4 shrink-0 text-muted transition-transform ${isOpen ? "" : "-rotate-90"}`}
          />
          <span className="shrink-0 rounded-md bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">
            {def.label}
          </span>
          <span className="truncate text-sm text-muted">{def.summary(block)}</span>
          {problems.length > 0 && (
            <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Incomplete
            </span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <RowButton label="Move up" disabled={isFirst} onClick={() => onMove(-1)}>
            ↑
          </RowButton>
          <RowButton label="Move down" disabled={isLast} onClick={() => onMove(1)}>
            ↓
          </RowButton>
          <RowButton label="Duplicate" onClick={onDuplicate}>
            ⧉
          </RowButton>
          <RowButton label="Delete block" danger onClick={onRemove}>
            ✕
          </RowButton>
        </div>
      </div>

      {isOpen && (
        <div className="space-y-4 border-t border-border px-3 py-4">
          {problems.length > 0 && (
            // Say it here rather than let the save path drop the block silently.
            <p className="rounded-md bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
              This block won&apos;t be saved until it {problems.join(", and ")}.
            </p>
          )}
          {def.fields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={(block as unknown as Record<string, unknown>)[field.key]}
              block={block as unknown as Record<string, unknown>}
              onChange={(next) => onField(field.key, next)}
              onPatch={onPatch}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** The hairline between two blocks — hover (or tab to) it to insert there. */
function Inserter({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="group/gap relative h-5">
      <button
        type="button"
        onClick={onOpen}
        aria-label="Add a block here"
        className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-sm text-muted opacity-0 transition hover:border-brand/50 hover:text-brand group-hover/gap:opacity-100 focus-visible:opacity-100"
      >
        +
      </button>
    </div>
  );
}

/** The block palette. Each card names the block and says what it's for. */
function AddMenu({
  onPick,
  onCancel,
}: {
  onPick: (type: BlockType) => void;
  onCancel?: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-background/30 p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium text-muted">Add a block</p>
        {onCancel && (
          <RowButton label="Cancel" onClick={onCancel}>
            ✕
          </RowButton>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {BLOCK_ORDER.map((type) => {
          const def = BLOCK_REGISTRY[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onPick(type)}
              className="group/add rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:border-brand/40"
            >
              <span className="block text-sm font-semibold transition-colors group-hover/add:text-brand">
                {def.label}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-secondary">{def.blurb}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
