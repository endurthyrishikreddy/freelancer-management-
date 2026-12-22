// Pure meeting logic: labels, validation, ordering, calendar files.
// No framework imports and only erasable TypeScript, so `node --test` can load it directly.
import { z } from "zod";

export type MeetingStatus = "requested" | "times_offered" | "confirmed" | "done" | "cancelled";
export type TimePreference = "morning" | "afternoon" | "any";
export type MeetingClientAction = "none_work" | "reschedule" | "cancel";

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  requested: "Waiting for times",
  times_offered: "Pick a time",
  confirmed: "Meeting confirmed",
  done: "Meeting held",
  cancelled: "Cancelled",
};

export const TEAM_MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  requested: "Needs times",
  times_offered: "Waiting for client",
  confirmed: "Upcoming",
  done: "Done",
  cancelled: "Cancelled",
};

export const TIME_PREFERENCE_LABELS: Record<TimePreference, string> = {
  morning: "Mornings",
  afternoon: "Afternoons",
  any: "Any time",
};

export const DURATION_OPTIONS = [15, 30, 45, 60] as const;
export const MAX_OFFERED_SLOTS = 3;

// ---------- Validation ----------

export const requestMeetingSchema = z.object({
  projectId: z.string().uuid(),
  topic: z.string().trim().min(3, "Please tell us a little about what you'd like to discuss.").max(1000),
  urgent: z.boolean(),
  timePreference: z.enum(["morning", "afternoon", "any"]),
  changeRequestId: z.string().uuid().nullable(),
});

export const noteSchema = z
  .string()
  .trim()
  .min(1, "Please add a short note.")
  .max(1000, "Please keep the note under 1000 characters.");

export const outcomeSchema = z
  .string()
  .trim()
  .min(1, "Please write a short summary.")
  .max(4000, "Please keep the summary under 4000 characters.");

export const meetingLinkSchema = z
  .string()
  .trim()
  .min(1, "Add a meeting link or phone details.")
  .max(500, "That link is too long.");

export const offerSlotInputSchema = z.object({
  startIso: z.string().min(1),
  durationMinutes: z.number().int(),
});

export type OfferSlotInput = z.infer<typeof offerSlotInputSchema>;
export type ValidSlot = { startIso: string; durationMinutes: number };

/**
 * Checks the team's offered times: 1–3 slots, valid future dates, allowed durations,
 * no duplicates. Returns them sorted soonest first, normalised to ISO strings.
 */
export function validateOfferSlots(
  slots: OfferSlotInput[],
  now: Date,
): { ok: true; slots: ValidSlot[] } | { ok: false; message: string } {
  if (slots.length === 0) return { ok: false, message: "Offer at least one time." };
  if (slots.length > MAX_OFFERED_SLOTS) {
    return { ok: false, message: `Offer at most ${MAX_OFFERED_SLOTS} times.` };
  }

  const out: ValidSlot[] = [];
  for (const slot of slots) {
    const start = new Date(slot.startIso);
    if (Number.isNaN(start.getTime())) return { ok: false, message: "One of the times isn't valid." };
    if (start.getTime() <= now.getTime()) {
      return { ok: false, message: "All times need to be in the future." };
    }
    if (!(DURATION_OPTIONS as readonly number[]).includes(slot.durationMinutes)) {
      return { ok: false, message: "Pick a length of 15, 30, 45 or 60 minutes." };
    }
    out.push({ startIso: start.toISOString(), durationMinutes: slot.durationMinutes });
  }

  const unique = new Set(out.map((s) => s.startIso));
  if (unique.size !== out.length) return { ok: false, message: "Each time should be different." };

  out.sort((a, b) => a.startIso.localeCompare(b.startIso));
  return { ok: true, slots: out };
}

// ---------- Ordering ----------

export type MeetingLike = {
  id: string;
  status: MeetingStatus;
  urgent: boolean;
  respond_by: string | null;
  created_at: string;
  /** start_at of the confirmed slot, when there is one */
  confirmed_start: string | null;
};

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY);

export function isOverdue(meeting: MeetingLike, now: Date): boolean {
  return (
    meeting.status === "requested" &&
    meeting.urgent &&
    meeting.respond_by !== null &&
    new Date(meeting.respond_by).getTime() < now.getTime()
  );
}

/** Team board columns. Urgent requests first (earliest deadline first), then oldest first. */
export function groupMeetingsForTeam<T extends MeetingLike>(meetings: T[], now: Date) {
  void now;
  const byUrgency = (a: T, b: T) => {
    if (a.urgent !== b.urgent) return a.urgent ? -1 : 1;
    if (a.urgent && b.urgent) return time(a.respond_by) - time(b.respond_by);
    return time(a.created_at) - time(b.created_at);
  };
  return {
    needsTimes: meetings.filter((m) => m.status === "requested").sort(byUrgency),
    waitingForClient: meetings.filter((m) => m.status === "times_offered").sort(byUrgency),
    upcoming: meetings
      .filter((m) => m.status === "confirmed")
      .sort((a, b) => time(a.confirmed_start) - time(b.confirmed_start)),
    past: meetings
      .filter((m) => m.status === "done" || m.status === "cancelled")
      .sort((a, b) => time(b.created_at) - time(a.created_at)),
  };
}

/** The one meeting worth showing on the client's project home, or null. */
export function pickHighlightMeeting<T extends MeetingLike>(meetings: T[], now: Date): T | null {
  const upcoming = meetings
    .filter((m) => m.status === "confirmed" && time(m.confirmed_start) > now.getTime())
    .sort((a, b) => time(a.confirmed_start) - time(b.confirmed_start));
  if (upcoming[0]) return upcoming[0];
  const needsPick = meetings.find((m) => m.status === "times_offered");
  if (needsPick) return needsPick;
  return meetings.find((m) => m.status === "requested") ?? null;
}

// ---------- Calendar file ----------

function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildIcs(input: {
  uid: string;
  title: string;
  description: string;
  startIso: string;
  durationMinutes: number;
  location: string | null;
  now: Date;
}): string {
  const start = new Date(input.startIso);
  const end = new Date(start.getTime() + input.durationMinutes * 60_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Client Change Hub//Meetings//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.uid}@client-change-hub`,
    `DTSTAMP:${icsDate(input.now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(input.title)}`,
    `DESCRIPTION:${icsText(input.description)}`,
    ...(input.location ? [`LOCATION:${icsText(input.location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

// ---------- Errors ----------

/** Turns database function errors into plain words for the client. */
export function rpcErrorMessage(message: string | null | undefined): string {
  const text = (message ?? "").toLowerCase();
  if (text.includes("times changed")) return "These times changed. Please pick again.";
  if (text.includes("already confirmed")) return "This meeting is already confirmed.";
  if (text.includes("already passed")) return "That time has already passed. Please pick another.";
  if (text.includes("not waiting")) return "This meeting isn't waiting for your choice any more.";
  if (text.includes("rescheduled")) return "Only confirmed meetings can be rescheduled.";
  if (text.includes("no longer be cancelled")) return "This meeting can no longer be cancelled.";
  if (text.includes("note")) return "Please add a short note.";
  return "Something went wrong. Please try again.";
}

/** True for http(s) links we can show as a "Join" button. */
export function isJoinUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
