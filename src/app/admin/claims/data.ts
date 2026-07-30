/*
 * The claim UI's data module. Originally a temporary stub seam; now that the
 * backend is implemented it simply re-exports the real database layer
 * (`@/lib/db/claims`). Kept as a module (rather than repointing importers) so
 * the route's data access keeps one obvious front door.
 */
export * from "@/lib/db/claims";
export * from "@/lib/db/facilityLeads";
