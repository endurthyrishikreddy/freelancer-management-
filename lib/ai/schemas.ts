import { z } from "zod";

/**
 * Schemas sent to the AI provider. Kept free of length/range constraints because
 * provider JSON-schema support for those varies; we clean values up after parsing.
 */
export const StructuredRequestSchema = z.object({
  title: z.string(),
  summary: z.string(),
  what: z.string(),
  why: z.string().nullable(),
  questions: z.array(z.string()),
  possible_duplicate_of: z.string().nullable(),
});
export type StructuredRequest = z.infer<typeof StructuredRequestSchema>;

export const DECISION_VALUES = [
  "approved",
  "approved_with_changes",
  "later_phase",
  "not_feasible",
] as const;

export const FeasibilityDraftSchema = z.object({
  affected_areas: z.array(z.string()),
  effort: z.enum(["S", "M", "L"]),
  estimated_days_min: z.number(),
  estimated_days_max: z.number(),
  risks: z.array(z.string()),
  suggested_decision: z.enum(DECISION_VALUES),
  suggested_reason_plain: z.string(),
  open_questions: z.array(z.string()),
});
export type FeasibilityDraft = z.infer<typeof FeasibilityDraftSchema>;

/** Tolerant reader for feasibility drafts stored as jsonb in team_notes. */
export function readFeasibilityDraft(value: unknown): FeasibilityDraft | null {
  const parsed = FeasibilityDraftSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Tolerant reader for the jsonb string arrays on change_requests. */
export function readStringArray(value: unknown): string[] {
  const parsed = z.array(z.string()).safeParse(value);
  return parsed.success ? parsed.data : [];
}
