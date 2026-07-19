import { cn } from "@/lib/cn";
import { APP_STORE_URL } from "@/lib/appLinks";

/** Apple logo glyph. */
function AppleGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="h-7 w-7"
    >
      <path d="M17.05 12.04c-.03-2.6 2.13-3.85 2.22-3.91-1.21-1.77-3.09-2.01-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.9-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.88 2.65 3.22 2.6 1.29-.05 1.78-.83 3.34-.83 1.56 0 2 .83 3.37.81 1.39-.03 2.27-1.27 3.12-2.53.98-1.45 1.39-2.85 1.41-2.92-.03-.01-2.71-1.04-2.74-4.13zM14.9 4.54c.71-.86 1.19-2.05 1.06-3.24-1.02.04-2.26.68-2.99 1.54-.66.76-1.23 1.98-1.08 3.15 1.14.09 2.3-.58 3.01-1.45z" />
    </svg>
  );
}

/**
 * The App Store download badge — kickr is iOS-only for now, so this is a single,
 * real link to the App Store (source of truth: `APP_STORE_URL`). `tone="light"`
 * for dark backgrounds, `tone="dark"` (default) for light ones.
 */
export function AppStoreBadges({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <a
      href={APP_STORE_URL}
      aria-label="Download kickr on the App Store"
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xl px-5 py-3 transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2",
        tone === "dark"
          ? "bg-foreground text-white focus-visible:ring-offset-background"
          : "bg-white text-foreground focus-visible:ring-offset-transparent",
        className,
      )}
    >
      <AppleGlyph />
      <span className="flex flex-col text-left leading-none">
        <span className="text-[10px] font-medium uppercase tracking-wide opacity-70">
          Download on the
        </span>
        <span className="text-lg font-semibold leading-tight">App Store</span>
      </span>
    </a>
  );
}
