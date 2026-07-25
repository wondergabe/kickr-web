import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Treat `_`-prefixed bindings as intentional discards — used when we
      // destructure to omit props before spreading the rest onto a DOM element.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Supabase Edge Functions are Deno code with their own tooling — not part of
    // the Next build, and they use the `Deno` global tsc/eslint here don't know.
    "supabase/functions/**",
    // Standalone tooling/hooks dir (not part of the Next app source).
    "claude-seo/**",
  ]),
]);

export default eslintConfig;
