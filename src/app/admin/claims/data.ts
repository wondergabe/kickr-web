/*
 * The claim UI's data module. Originally a temporary stub seam; now that the
 * backend contract (docs/CLAIMS_HANDOFF.md) is implemented, it simply re-exports
 * the real database layer. Kept as a module (rather than repointing importers)
 * so the route's data access keeps one obvious front door.
 */
export * from "@/lib/db/claims";
