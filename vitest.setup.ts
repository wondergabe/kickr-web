import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
// Registers jest-dom matchers (toBeInTheDocument, toHaveClass, …) on Vitest's
// `expect`, and augments its types for TypeScript.
import "@testing-library/jest-dom/vitest";

// We don't use Vitest globals (tests import { describe, it, expect } from
// "vitest"), so RTL can't auto-register cleanup — do it explicitly.
afterEach(() => {
  cleanup();
});
