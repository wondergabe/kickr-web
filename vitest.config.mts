import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
};

export default defineConfig({
  test: {
    projects: [
      {
        // UI/unit tests — React components in a browser-like environment.
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "unit",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["src/**/*.test.{ts,tsx}"],
          // Component styling is asserted via class names, not computed CSS — skip
          // processing Tailwind/PostCSS in the test runner for speed.
          css: false,
        },
      },
      {
        // DB-integration tests — real Supabase (kickr-test) over the network, so they
        // run in Node, never touch the DOM, and live under tests/.
        resolve: { alias },
        test: {
          name: "db",
          environment: "node",
          include: ["tests/**/*.test.ts"],
        },
      },
    ],
  },
});
