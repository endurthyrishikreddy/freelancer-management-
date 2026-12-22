import type { Enums } from "@/lib/supabase/types";

export type MilestoneStatus = Enums<"milestone_status">;
export type RequestStatus = Enums<"request_status">;
export type DecisionType = Enums<"decision_type">;

/**
 * Formats an ISO date string (YYYY-MM-DD or full timestamp) as plain text like "12 Jan 2027".
 */
export function formatPlainDate(dateValue: string | null | undefined): string {
  if (!dateValue) return "To be confirmed";

  const normalized =
    dateValue.length === 10 ? `${dateValue}T00:00:00Z` : dateValue;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "To be confirmed";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Formats a short day+month label like "12 Jan" (used for inline deadline impact).
 */
export function formatShortDate(dateValue: string | null | undefined): string {
  if (!dateValue) return "To be confirmed";

  const normalized =
    dateValue.length === 10 ? `${dateValue}T00:00:00Z` : dateValue;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "To be confirmed";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

export const MILESTONE_STATUS_LABELS: Record<MilestoneStatus, string> = {
  todo: "Up next",
  in_progress: "Working on now",
  done: "Done",
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  draft: "Draft, not sent yet",
  submitted: "Sent, waiting for the team",
  in_review: "Team is checking this",
  decided: "Decision ready, please read",
  accepted: "Added to your project",
  withdrawn: "Cancelled",
};

export const TEAM_REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  draft: "Draft",
  submitted: "New",
  in_review: "In review",
  decided: "Waiting for client",
  accepted: "Accepted",
  withdrawn: "Withdrawn",
};

/** Short names for the team's decision picker. */
export const DECISION_SHORT_LABELS: Record<DecisionType, string> = {
  approved: "Approved",
  approved_with_changes: "Approved with changes",
  later_phase: "Later phase",
  not_feasible: "Not feasible",
};

/** Adds whole days to a YYYY-MM-DD date and returns YYYY-MM-DD. */
export function addDays(dateValue: string | null | undefined, days: number): string | null {
  if (!dateValue) return null;
  const date = new Date(`${dateValue.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "about 3 days" / "less than a day" */
export function formatDuration(days: number | null | undefined): string {
  if (days == null) return "not estimated yet";
  if (days === 0) return "less than a day";
  return `about ${days} ${days === 1 ? "day" : "days"}`;
}

export function formatMoney(amount: number | null | undefined): string | null {
  if (amount == null) return null;
  return new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(amount);
}

/** "12 Jan, 14:05" for comment and change timestamps. */
export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export const DECISION_LABELS: Record<DecisionType, string> = {
  approved: "Yes, we can add this.",
  approved_with_changes: "Yes, with a small change. See below.",
  later_phase: "Good idea. Let's do this after the first launch.",
  not_feasible:
    "We can't do this as asked. Here is why, and here is an alternative.",
};

export function formatTimelineImpact(
  impactDays: number | null | undefined,
  newTargetDate?: string | null,
): string {
  if (!impactDays || impactDays === 0) {
    return newTargetDate
      ? `no change to finish date (${formatShortDate(newTargetDate)})`
      : "no change to finish date";
  }

  const dayWord = Math.abs(impactDays) === 1 ? "day" : "days";
  const direction =
    impactDays > 0
      ? `adds about ${impactDays} ${dayWord}`
      : `saves about ${Math.abs(impactDays)} ${dayWord}`;

  return newTargetDate
    ? `${direction}, new finish date: ${formatShortDate(newTargetDate)}`
    : direction;
}

