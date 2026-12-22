"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserAndProfile } from "@/lib/auth";
import {
  meetingLinkSchema,
  noteSchema,
  offerSlotInputSchema,
  outcomeSchema,
  validateOfferSlots,
  type OfferSlotInput,
} from "@/lib/meetings";
import {
  notifyClientMeetingCancelled,
  notifyClientMeetingNotes,
  notifyClientTimesOffered,
} from "@/lib/notifications";

export type TeamMeetingResult = { ok: boolean; message?: string };

async function requireTeam() {
  const { supabase, user, profile } = await getCurrentUserAndProfile();
  if (!user || profile?.role !== "team") return null;
  return { supabase, user };
}

type TeamAuth = NonNullable<Awaited<ReturnType<typeof requireTeam>>>;

async function loadMeeting(auth: TeamAuth, meetingId: string) {
  const { data } = await auth.supabase
    .from("meeting_requests")
    .select("id, project_id, created_by, topic, status, confirmed_slot_id")
    .eq("id", meetingId)
    .maybeSingle();
  return data;
}

function revalidateMeeting(projectId: string, meetingId: string) {
  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/meetings/${meetingId}`);
  revalidatePath(`/project/${projectId}`);
  revalidatePath(`/project/${projectId}/meetings`);
  revalidatePath(`/project/${projectId}/meetings/${meetingId}`);
}

const offerSchema = z.object({
  meetingId: z.string().uuid(),
  slots: z.array(offerSlotInputSchema),
  meetingLink: meetingLinkSchema,
});

/** Offer 1–3 times plus a join link. Replaces any earlier offer. */
export async function offerMeetingTimesAction(input: {
  meetingId: string;
  slots: OfferSlotInput[];
  meetingLink: string;
}): Promise<TeamMeetingResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = offerSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  }
  const checked = validateOfferSlots(parsed.data.slots, new Date());
  if (!checked.ok) return { ok: false, message: checked.message };

  const meeting = await loadMeeting(auth, parsed.data.meetingId);
  if (!meeting) return { ok: false, message: "Meeting not found." };
  if (meeting.status !== "requested") {
    return { ok: false, message: "Times can only be offered while the meeting needs times." };
  }

  // Slots first, then the status flip: realtime listeners refresh on the status change
  // and will see the new slots.
  const { error: deleteError } = await auth.supabase
    .from("meeting_slots")
    .delete()
    .eq("meeting_id", meeting.id);
  if (deleteError) return { ok: false, message: "Couldn't update the times. Please try again." };

  const { error: insertError } = await auth.supabase.from("meeting_slots").insert(
    checked.slots.map((slot) => ({
      meeting_id: meeting.id,
      start_at: slot.startIso,
      duration_minutes: slot.durationMinutes,
    })),
  );
  if (insertError) return { ok: false, message: "Couldn't save the times. Please try again." };

  const { data: updated } = await auth.supabase
    .from("meeting_requests")
    .update({ status: "times_offered", meeting_link: parsed.data.meetingLink, client_note: null })
    .eq("id", meeting.id)
    .eq("status", "requested")
    .select("id");
  if (!updated || updated.length === 0) {
    return { ok: false, message: "This meeting changed. Refresh and try again." };
  }

  after(() =>
    notifyClientTimesOffered({
      meetingId: meeting.id,
      projectId: meeting.project_id,
      topic: meeting.topic,
      clientId: meeting.created_by,
    }),
  );
  revalidateMeeting(meeting.project_id, meeting.id);
  return { ok: true };
}

const linkSchema = z.object({ meetingId: z.string().uuid(), meetingLink: meetingLinkSchema });

export async function updateMeetingLinkAction(input: {
  meetingId: string;
  meetingLink: string;
}): Promise<TeamMeetingResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the link." };
  }

  const meeting = await loadMeeting(auth, parsed.data.meetingId);
  if (!meeting) return { ok: false, message: "Meeting not found." };
  if (meeting.status !== "times_offered" && meeting.status !== "confirmed") {
    return { ok: false, message: "The link can only be changed before the meeting." };
  }

  const { error } = await auth.supabase
    .from("meeting_requests")
    .update({ meeting_link: parsed.data.meetingLink })
    .eq("id", meeting.id);
  if (error) return { ok: false, message: "Couldn't save the link. Please try again." };

  revalidateMeeting(meeting.project_id, meeting.id);
  return { ok: true };
}

const completeSchema = z.object({ meetingId: z.string().uuid(), outcomeNotes: outcomeSchema });

/** After the meeting: mark it done and write down what was agreed (the client sees this). */
export async function completeMeetingAction(input: {
  meetingId: string;
  outcomeNotes: string;
}): Promise<TeamMeetingResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = completeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please write a short summary." };
  }

  const meeting = await loadMeeting(auth, parsed.data.meetingId);
  if (!meeting) return { ok: false, message: "Meeting not found." };
  if (meeting.status !== "confirmed" || !meeting.confirmed_slot_id) {
    return { ok: false, message: "Only confirmed meetings can be marked as done." };
  }

  const { data: slot } = await auth.supabase
    .from("meeting_slots")
    .select("start_at")
    .eq("id", meeting.confirmed_slot_id)
    .maybeSingle();
  if (!slot || new Date(slot.start_at).getTime() > Date.now()) {
    return { ok: false, message: "You can mark it as done once the meeting has started." };
  }

  const { data: updated } = await auth.supabase
    .from("meeting_requests")
    .update({ status: "done", outcome_notes: parsed.data.outcomeNotes })
    .eq("id", meeting.id)
    .eq("status", "confirmed")
    .select("id");
  if (!updated || updated.length === 0) {
    return { ok: false, message: "This meeting changed. Refresh and try again." };
  }

  after(() =>
    notifyClientMeetingNotes({
      meetingId: meeting.id,
      projectId: meeting.project_id,
      topic: meeting.topic,
      clientId: meeting.created_by,
    }),
  );
  revalidateMeeting(meeting.project_id, meeting.id);
  return { ok: true };
}

const cancelSchema = z.object({ meetingId: z.string().uuid(), reason: noteSchema });

export async function cancelMeetingByTeamAction(input: {
  meetingId: string;
  reason: string;
}): Promise<TeamMeetingResult> {
  const auth = await requireTeam();
  if (!auth) return { ok: false, message: "Team members only." };

  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Please add a reason." };
  }

  const meeting = await loadMeeting(auth, parsed.data.meetingId);
  if (!meeting) return { ok: false, message: "Meeting not found." };

  const { data: updated } = await auth.supabase
    .from("meeting_requests")
    .update({ status: "cancelled", cancelled_by: auth.user.id, cancel_reason: parsed.data.reason })
    .eq("id", meeting.id)
    .in("status", ["requested", "times_offered", "confirmed"])
    .select("id");
  if (!updated || updated.length === 0) {
    return { ok: false, message: "This meeting can no longer be cancelled." };
  }

  after(() =>
    notifyClientMeetingCancelled({
      meetingId: meeting.id,
      projectId: meeting.project_id,
      topic: meeting.topic,
      clientId: meeting.created_by,
      reason: parsed.data.reason,
    }),
  );
  revalidateMeeting(meeting.project_id, meeting.id);
  return { ok: true };
}
