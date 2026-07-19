import type { ClaimableFacility } from "./data";

/** Lowercase + strip accents, so "Escobar" matches "Escóbar". */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Filters venues by a typed query against name, city, and address (accent- and
 * case-insensitive substring), capped to `limit`. An empty query returns the
 * first `limit` venues so the list is browsable on focus.
 */
export function filterFacilities(
  facilities: ClaimableFacility[],
  query: string,
  limit: number,
): ClaimableFacility[] {
  const q = normalize(query.trim());
  const pool = q
    ? facilities.filter((f) =>
        normalize(`${f.name} ${f.city ?? ""} ${f.address ?? ""}`).includes(q),
      )
    : facilities;
  return pool.slice(0, limit);
}
