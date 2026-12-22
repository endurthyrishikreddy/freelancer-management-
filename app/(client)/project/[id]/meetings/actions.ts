"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import {
  noteSchema,
  requestMeetingSchema,
  rpcErrorMessage,
  type MeetingClientAction,
  type TimePreference,
} from "@/lib/meetings";
import {
  notifyTeamMeetingChanged,
  notifyTeamMeetingConfirmed,
  notifyTeamMeetingRequested,
} from "@/lib/notifications";

export type MeetingActionResult = { ok: boolean; message?: string; meetingId?: string };

async function requireClient() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "client") return null;
  return { supabase, user };
}

function revalidateMeeting(projectId: string, meetingId?: string) {
  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/project/${projectId}/meetings`);
  if (meetingId) {
    revalidatePath(`/project/${projectId}/meetings/${meetingId}`);
    revalidatePath(`/dashboard/meetings/${meetingId}`);
  }
  revalidatePath("/dashboard");
}

/** Client asks the team for a meeting. Team-only fields are stripped by the DB trigger. */
export async function requestMeetingAction(input: {
  projectId: string;
  topic: string;
  urgent: boolean;
  timePreference: TimePreference;
  changeRequestId: string | null;
}): Promise<MeetingActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = requestMeetingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const { projectId, topic, urgent, timePreference, changeRequestId } = parsed.data;

  const [{ data: meeting, error }, { data: project }] = await Promise.all([
    auth.supabase
      .from("meeting_requests")
      .insert({
        project_id: projectId,
        created_by: auth.user.id,
        topic,
        urgent,
        time_preference: timePreference,
        change_request_id: changeRequestId,
      })
      .select("id")
      .single(),
    auth.supabase.from("projects").select("name").eq("id", projectId).maybeSingle(),
  ]);

  if (error || !meeting) {
    return { ok: false, message: "We couldn't send your meeting request. Please try again." };
  }

  after(() =>
    notifyTeamMeetingRequested({
      meetingId: meeting.id,
      projectId,
      topic,
      urgent,
      projectName: project?.name ?? "your project",
    }),
  );
  revalidateMeeting(projectId, meeting.id);
  return { ok: true, meetingId: meeting.id };
}

const pickSchema = z.object({
  projectId: z.string().uuid(),
  meetingId: z.string().uuid(),
  slotId: z.string().uuid(),
});

/** Client picks one of the offered times. The DB function checks the slot belongs and is in the future. */
export async function pickMeetingSlotAction(input: {
  projectId: string;
  meetingId: string;
  slotId: string;
}): Promise<MeetingActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = pickSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Invalid request." };
  const { projectId, meetingId, slotId } = parsed.data;

  const { error } = await auth.supabase.rpc("client_pick_meeting_slot", {
    p_meeting: meetingId,
    p_slot: slotId,
  });
  if (error) {
    revalidateMeeting(projectId, meetingId);
    return { ok: false, message: rpcErrorMessage(error.message) };
  }

  const { data: meeting } = await auth.supabase
    .from("meeting_requests")
    .select("topic")
    .eq("id", meetingId)
    .maybeSingle();
  after(() =>
    notifyTeamMeetingConfirmed({ meetingId, projectId, topic: meeting?.topic ?? "Meeting" }),
  );
  revalidateMeeting(projectId, meetingId);
  return { ok: true, meetingId };
}

const clientActionSchema = z.object({
  projectId: z.string().uuid(),
  meetingId: z.string().uuid(),
  action: z.enum(["none_work", "reschedule", "cancel"]),
  note: noteSchema,
});

/** "None of these work", "Ask to reschedule" or "Cancel meeting" — each with a short note. */
export async function meetingClientAction(input: {
  projectId: string;
  meetingId: string;
  action: MeetingClientAction;
  note: string;
}): Promise<MeetingActionResult> {
  const auth = await requireClient();
  if (!auth) return { ok: false, message: "Please sign in again." };

  const parsed = clientActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please add a short note." };
  }
  const { projectId, meetingId, action, note } = parsed.data;

  const { error } = await auth.supabase.rpc("client_meeting_action", {
    p_meeting: meetingId,
    p_action: action,
    p_note: note,
  });
  if (error) {
    revalidateMeeting(projectId, meetingId);
    return { ok: false, message: rpcErrorMessage(error.message) };
  }

  const { data: meeting } = await auth.supabase
    .from("meeting_requests")
    .select("topic")
    .eq("id", meetingId)
    .maybeSingle();
  after(() =>
    notifyTeamMeetingChanged({
      meetingId,
      projectId,
      topic: meeting?.topic ?? "Meeting",
      action,
      note,
    }),
  );
  revalidateMeeting(projectId, meetingId);
  return { ok: true, meetingId };
}
