"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/*
 * The kickr mark — a bold lowercase "k" whose period is a soccer ball tucked
 * against the toe ("k●"). Geometry is ported verbatim from the Kickr Brand
 * Guide v1.0 (§01), authored in a 120×120 space, so the web mark and the app
 * icon stay pixel-consistent.
 *
 *   variant "solid"    → white glyph on a SOLID Pitch Green squircle. The
 *                        default and the ONLY form for in-page use (nav, footer,
 *                        lockups). Brand guide §02/§09.
 *   variant "gradient" → white glyph on the green→teal squircle. Reserved for
 *                        the app icon / favicon / OG contexts ONLY (§05: "Icon
 *                        Gradient … reserved for the app icon").
 *   variant "glyph"    → the bare mark in `currentColor`, for mono/inline use.
 */

// Canonical geometry. The base ball sits at cy=55; the guide's default 20px
// "ball drop" lowers it to cy=75 (the period position), which is baked in here.
const STROKES = "M44 30 V90 M44 66 L66 45 M50 62 L68 90";
const STROKE_WIDTH = 11;
const BALL = { cx: 88, cy: 75, r: 10 };
const PENTAGON = "M88 68 L94 72.5 L91.7 80 L84.3 80 L82 72.5 Z";

// Tight bounding box of the glyph (stroke cap radius + ball included).
const GLYPH_VIEWBOX = "38.5 24.5 59.5 71";

// Pitch Green (§05) — the solid tile fill and the ball's pentagon panel.
const PITCH = "#1CA861";
// Icon gradient stops (§05: greenLite → teal, 135°) — icon contexts only.
const GRAD_FROM = "#22C06E";
const GRAD_TO = "#0E9E86";

type KickrMarkProps = {
  /** Rendered width & height in px. */
  size?: number;
  /** `solid` (default, in-page) · `gradient` (icon/favicon/OG) · `glyph` (mono). */
  variant?: "solid" | "gradient" | "glyph";
  /** Draw the soccer-ball period. Drop it at very small sizes so it stays crisp. */
  ball?: boolean;
  /** Accessible label. Pass `null` to mark the mark decorative (aria-hidden). */
  title?: string | null;
  className?: string;
};

function Glyph({
  foreground,
  panel,
  ball,
}: {
  foreground: string;
  panel: string;
  ball: boolean;
}) {
  return (
    <>
      <path
        d={STROKES}
        fill="none"
        stroke={foreground}
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {ball && (
        <>
          <circle cx={BALL.cx} cy={BALL.cy} r={BALL.r} fill={foreground} />
          <path d={PENTAGON} fill={panel} />
        </>
      )}
    </>
  );
}

export function KickrMark({
  size = 40,
  variant = "solid",
  ball = true,
  title = "kickr",
  className,
}: KickrMarkProps) {
  const gradientId = useId();
  const decorative = title == null;
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": title } as const);

  if (variant === "glyph") {
    return (
      <svg
        width={size}
        height={size}
        viewBox={GLYPH_VIEWBOX}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        {...a11y}
      >
        {!decorative && <title>{title}</title>}
        {/* Monochrome: the ball's pentagon panel reads through to the surface. */}
        <Glyph foreground="currentColor" panel="var(--background)" ball={ball} />
      </svg>
    );
  }

  const gradient = variant === "gradient";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("rounded-[25%]", className)}
      {...a11y}
    >
      {!decorative && <title>{title}</title>}
      {gradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={GRAD_FROM} />
            <stop offset="1" stopColor={GRAD_TO} />
          </linearGradient>
        </defs>
      )}
      <rect width="120" height="120" rx="30" fill={gradient ? `url(#${gradientId})` : PITCH} />
      {/* Pentagon panel reads as the tile behind it: teal on the gradient, pitch on solid. */}
      <Glyph foreground="#ffffff" panel={gradient ? GRAD_TO : PITCH} ball={ball} />
    </svg>
  );
}
