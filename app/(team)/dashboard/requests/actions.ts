"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import { notifyClientDecision } from "@/lib/notifications";
import { DECISION_VALUES } from "@/lib/ai/schemas";

export type TeamActionResult = { ok: boolean; message?: string };

async function requireTeam() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "team") return null;
  return { supabase, user };
}

function revalidateAll(projectId: string, requestId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/projects/${projectId}`);
  revalidatePath(`/dashboard/requests/${requestId}`);
  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/project/${projectId}/requests`);
  revalidatePath(`/project/${projectId}/requests/${requestId}`);
}

const requestIdSchema = z.object({ requestId: z.string().uuid() });

/** Called when a team member opens a newly submitted request: the client sees "Team is checking this". */
export async function markInReviewAction(input: {
  requestId: string;
}): Promise<TeamActionResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = requestIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid request." };

  const { data } = await auth.supabase
    .from("change_requests")
    .update({ status: "in_review" })
    .eq("id", parsed.data.requestId)
    .eq("status", "submitted")
    .select("project_id")
    .maybeSingle();

  if (data) revalidateAll(data.project_id, parsed.data.requestId);
  return { ok: true };
}

const noteSchema = z.object({
  requestId: z.string().uuid(),
  internalNote: z.string().trim().max(10000),
});

/** Internal note, never visible to the client (team_notes is team-only by RLS). */
export async function saveInternalNoteAction(input: {
  requestId: string;
  internalNote: string;
}): Promise<TeamActionResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Note is too long." };

  const { error } = await auth.supabase.from("team_notes").upsert(
    {
      request_id: parsed.data.requestId,
      internal_note: parsed.data.internalNote || null,
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "request_id" },
  );

  if (error) return { ok: false, message: "Could not save the note." };
  return { ok: true, message: "Note saved." };
}

const publishSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(DECISION_VALUES),
  reason: z.string().trim().min(10, "Please write a reason the client can understand.").max(4000),
  estimatedDays: z.coerce.number().int().min(0, "Days can't be negative.").max(365),
  timelineImpactDays: z.coerce.number().int().min(-365).max(365),
  costImpact: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), "Cost must be a number like 150 or 150.50.")
    .transform((v) => (v === "" ? null : Number(v))),
});

/**
 * Publish a decision. All decision fields are written in ONE update together with
 * status = 'decided', so the client never sees a half-finished decision.
 */
export async function publishDecisionAction(input: {
  requestId: string;
  decision: string;
  reason: string;
  estimatedDays: string | number;
  timelineImpactDays: string | number;
  costImpact: string;
}): Promise<TeamActionResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = publishSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the decision." };
  }
  const d = parsed.data;

  // Not-feasible and later-phase decisions do not move the deadline.
  const movesTimeline = d.decision === "approved" || d.decision === "approved_with_changes";

  const { data, error } = await auth.supabase
    .from("change_requests")
    .update({
      decision: d.decision,
      decision_reason: d.reason,
      estimated_days: d.estimatedDays,
      timeline_impact_days: movesTimeline ? d.timelineImpactDays : 0,
      cost_impact: movesTimeline ? d.costImpact : null,
      decided_by: auth.user.id,
      decided_at: new Date().toISOString(),
      status: "decided",
    })
    .eq("id", d.requestId)
    .in("status", ["submitted", "in_review"])
    .select("id, project_id, title, ai_summary, projects(client_id)")
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      message: "Could not publish. The request may have been withdrawn or already decided.",
    };
  }

  const clientId = data.projects?.client_id;
  if (clientId) {
    after(() =>
      notifyClientDecision({
        clientId,
        projectId: data.project_id,
        requestId: data.id,
        title: data.title ?? data.ai_summary ?? "your request",
      }),
    );
  }

  revalidateAll(data.project_id, data.id);
  return { ok: true, message: "Decision published. The client has been notified." };
}
