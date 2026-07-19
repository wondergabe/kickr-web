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
        // UI/component tests — React in a browser-like environment.
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "unit",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: ["src/**/*.test.{ts,tsx}"],
          // Server-side tests (proxy, actions, lib/db) run in the node project.
          exclude: [
            "**/node_modules/**",
            "**/dist/**",
            "**/*.server.test.{ts,tsx}",
          ],
          // Component styling is asserted via class names, not computed CSS.
          css: false,
        },
      },
      {
        // Server-side tests — proxy/route logic and real Supabase (kickr-test)
        // over the network. Node environment, never the DOM.
        resolve: { alias },
        test: {
          name: "server",
          environment: "node",
          setupFiles: ["./tests/support/loadTestEnv.ts"],
          include: ["tests/**/*.test.ts", "src/**/*.server.test.{ts,tsx}"],
          // Real Supabase round-trips need more than the 5s default.
          testTimeout: 30000,
        },
      },
    ],
  },
});
