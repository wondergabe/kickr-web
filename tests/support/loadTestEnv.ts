/**
 * Loads .env.test into process.env for the server (DB-integration) test project.
 *
 * No dependency — parses simple KEY=VALUE lines. Anything already in process.env
 * wins, so CI can supply the same vars as real secrets and override the file.
 * If .env.test is absent (e.g. CI without secrets), integration tests that need it
 * are skipped via `describe.runIf(...)`, and requireTestEnv() would otherwise throw.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../../.env.test", import.meta.url));

try {
  const text = readFileSync(envPath, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
} catch {
  // No .env.test present — leave process.env as-is.
}
