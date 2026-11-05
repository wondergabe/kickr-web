// Regenerates the idempotent seed SQL for public.facility_seed_leads from the
// crawl dataset. The JSON is the source of truth; the .sql is a generated
// artifact you apply the same way as migrations (Supabase SQL editor or MCP
// execute_sql). Re-running the SQL is safe — it upserts on the `slug` key.
//
//   node scripts/gen-facility-seed-sql.mjs
//
// Reads : supabase/seed/kickr_co_facilities.json
// Writes: supabase/seed/kickr_co_facilities.sql
// Keep the two in lockstep — after editing the JSON, rerun this and commit both.

import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const jsonPath = join(root, "supabase", "seed", "kickr_co_facilities.json");
const sqlPath = join(root, "supabase", "seed", "kickr_co_facilities.sql");

// ── SQL literal helpers ──────────────────────────────────────────────────────
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const txt = (v) => (v === null || v === undefined ? "null" : q(v));
const bool = (v) => (v === null || v === undefined ? "null" : v ? "true" : "false");
const num = (v) => (v === null || v === undefined ? "null" : String(v));
const date = (v) => (v === null || v === undefined ? "null" : `${q(v)}::date`);
const json = (v) => (v === null || v === undefined ? "null" : `${q(JSON.stringify(v))}::jsonb`);
const arr = (v) => {
  const a = Array.isArray(v) ? v : [];
  if (a.length === 0) return "array[]::text[]";
  return "array[" + a.map(q).join(", ") + "]::text[]";
};

// Column name  ->  how to render this record's value. Order is the INSERT order.
const COLUMNS = [
  ["slug", (r) => txt(r.id)],
  ["name", (r) => txt(r.name)],
  ["aka", (r) => arr(r.aka)],
  ["tier", (r) => num(r.tier)],
  ["facility_type", (r) => txt(r.facility_type)],
  ["address", (r) => txt(r.address_line1)],
  ["city", (r) => txt(r.city)],
  ["county", (r) => txt(r.county)],
  ["state", (r) => txt(r.state)],
  ["postal_code", (r) => txt(r.zip)],
  ["latitude", (r) => num(r.lat)],
  ["longitude", (r) => num(r.lng)],
  ["phone", (r) => txt(r.phone)],
  ["email", (r) => txt(r.email)],
  ["website", (r) => txt(r.website)],
  ["booking_url", (r) => txt(r.booking_url)],
  ["social", (r) => json(r.social)],
  ["sports_offered", (r) => arr(r.sports_offered)],
  ["has_indoor_soccer", (r) => bool(r.has_indoor_soccer)],
  ["has_futsal", (r) => bool(r.has_futsal)],
  ["indoor_field_count", (r) => num(r.indoor_field_count)],
  ["surface_types", (r) => arr(r.surface_types)],
  ["programs", (r) => arr(r.programs)],
  ["hours_notes", (r) => txt(r.hours_notes)],
  ["pricing_notes", (r) => txt(r.pricing_notes)],
  ["amenities", (r) => arr(r.amenities)],
  ["source_urls", (r) => arr(r.source_urls)],
  ["confidence", (r) => num(r.confidence)],
  ["verification_status", (r) => txt(r.verification_status)],
  ["last_checked", (r) => date(r.last_checked)],
  ["notes", (r) => txt(r.notes)],
];

// Every column except the conflict key (slug) is refreshed on re-run.
const UPDATE_COLS = COLUMNS.map(([c]) => c).filter((c) => c !== "slug");

const records = JSON.parse(await readFile(jsonPath, "utf8"));

const colList = COLUMNS.map(([c]) => c).join(", ");
const rows = records
  .map((r) => "  (" + COLUMNS.map(([, render]) => render(r)).join(", ") + ")")
  .join(",\n");
const updates = UPDATE_COLS.map((c) => `  ${c} = excluded.${c}`).join(",\n");

const sql = `-- GENERATED FILE — do not edit by hand.
-- Source: supabase/seed/kickr_co_facilities.json
-- Regenerate: node scripts/gen-facility-seed-sql.mjs
--
-- Idempotent seed for public.facility_seed_leads (created by the
-- ${"20260721090000_facility_seed_leads"} migration). Apply after that migration,
-- via the Supabase SQL editor or MCP execute_sql. Safe to re-run: upserts on slug.
-- Records: ${records.length}.

insert into public.facility_seed_leads (${colList})
values
${rows}
on conflict (slug) do update set
${updates};
`;

await writeFile(sqlPath, sql);
console.log(`Wrote ${sqlPath} (${records.length} records, ${COLUMNS.length} columns).`);
