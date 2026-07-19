"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ClaimableFacility } from "./data";

const MAX_VISIBLE = 8;

/** Normalizes for accent/case-insensitive substring matching. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Typeahead over the venue list. The full list is loaded once on the server and
 * filtered here as the user types — no per-keystroke round-trips. Picking a venue
 * navigates to the claim form for it (?facilityId=…). Implements the ARIA combobox
 * pattern so it's keyboard- and screen-reader-usable.
 */
export function FacilityAutocomplete({
  facilities,
}: {
  facilities: ClaimableFacility[];
}) {
  const router = useRouter();
  const listboxId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const matches = useMemo(() => {
    const q = norm(query.trim());
    const pool = q
      ? facilities.filter((f) => {
          const hay = norm(`${f.name} ${f.city ?? ""} ${f.address ?? ""}`);
          return hay.includes(q);
        })
      : facilities;
    return pool.slice(0, MAX_VISIBLE);
  }, [facilities, query]);

  const total = query.trim()
    ? matches.length
    : facilities.length;
  const hiddenCount = Math.max(0, total - matches.length);

  function choose(facility: ClaimableFacility) {
    router.push(`/admin/claim?facilityId=${facility.id}`);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && matches[active]) {
        e.preventDefault();
        choose(matches[active]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative max-w-2xl">
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[active] ? `${listboxId}-${active}` : undefined
        }
        autoComplete="off"
        placeholder="Start typing your venue's name or city"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          // Delay so a click on an option registers before the list closes.
          blurTimer.current = setTimeout(() => setOpen(false), 120);
        }}
        className="w-full rounded-xl border border-border bg-background/60 px-4 py-3 text-foreground outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/30"
      />

      {open ? (
        <div
          className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card shadow-soft"
          onMouseDown={() => {
            // Keep focus/list alive through the click that selects an option.
            if (blurTimer.current) clearTimeout(blurTimer.current);
          }}
        >
          {matches.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">
              No venues match &ldquo;{query.trim()}&rdquo;. Try a different name,
              or contact your kickr admin to get your venue listed.
            </p>
          ) : (
            <>
              <ul id={listboxId} role="listbox">
                {matches.map((facility, i) => (
                  <li
                    key={facility.id}
                    id={`${listboxId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(facility)}
                    className={
                      i === active
                        ? "flex cursor-pointer items-center justify-between gap-3 bg-brand/8 px-4 py-2.5"
                        : "flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5"
                    }
                  >
                    <span>
                      <span className="font-medium">{facility.name}</span>
                      {facility.city || facility.address ? (
                        <span className="block text-sm text-muted">
                          {[facility.address, facility.city]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      ) : null}
                    </span>
                    {facility.alreadyClaimed ? (
                      <span className="shrink-0 text-xs font-medium text-secondary">
                        Already yours
                      </span>
                    ) : (
                      <span className="shrink-0 text-sm font-medium text-brand-600">
                        Claim →
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {hiddenCount > 0 ? (
                <p className="border-t border-border/70 px-4 py-2 text-xs text-secondary">
                  +{hiddenCount} more — keep typing to narrow it down.
                </p>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
