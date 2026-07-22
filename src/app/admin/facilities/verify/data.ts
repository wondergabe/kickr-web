/*
 * The verification queue's data module. Re-exports the facilities lib/db layer
 * plus isOperator (the shared operator gate, which lives in @/lib/db/claims
 * alongside the claims queue) so page.tsx has one obvious front door for both.
 */
export * from "@/lib/db/facilities";
export { isOperator } from "@/lib/db/claims";
