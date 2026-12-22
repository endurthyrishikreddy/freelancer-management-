"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, CalendarPlus, Clock, Hourglass, Video } from "lucide-react";
import { meetingClientAction, pickMeetingSlotAction } from "@/app/(client)/project/[id]/meetings/actions";
import { isJoinUrl, type MeetingClientAction, type MeetingStatus } from "@/lib/meetings";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LocalTime, LocalZoneName } from "@/components/meetings/LocalTime";

type Slot = { id: string; start_at: string; duration_minutes: number };
type PanelMeeting = {
  id: string;
  status: MeetingStatus;
  urgent: boolean;
  respond_by: string | null;
  meeting_link: string | null;
  client_note: string | null;
  confirmed_slot_id: string | null;
};

const NOTE_COPY: Record<MeetingClientAction, { prompt: string; placeholder: string; submit: string }> = {
  none_work: {
    prompt: "None of these work? Tell us what would.",
    placeholder: "For example: Any weekday after 4pm, or Thursday morning.",
    submit: "Ask for other times",
  },
  reschedule: {
    prompt: "Why do you need a new time?",
    placeholder: "For example: Something came up. Next week would be better.",
    submit: "Ask to reschedule",
  },
  cancel: {
    prompt: "Why are you cancelling?",
    placeholder: "For example: We sorted it out in writing.",
    submit: "Cancel meeting",
  },
};

function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
      {message}
    </p>
  );
}

export function ClientMeetingPanel({
  projectId,
  meeting,
  slots,
}: {
  projectId: string;
  meeting: PanelMeeting;
  slots: Slot[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [noteMode, setNoteMode] = useState<MeetingClientAction | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const confirmedSlot = slots.find((s) => s.id === meeting.confirmed_slot_id) ?? null;

  function pick(slotId: string) {
    setError(null);
    setPickingId(slotId);
    startTransition(async () => {
      const result = await pickMeetingSlotAction({ projectId, meetingId: meeting.id, slotId });
      setPickingId(null);
      if (!result.ok) setError(result.message ?? "Something went wrong.");
      router.refresh();
    });
  }

  function sendNote() {
    if (!noteMode) return;
    setError(null);
    startTransition(async () => {
      const result = await meetingClientAction({
        projectId,
        meetingId: meeting.id,
        action: noteMode,
        note,
      });
      if (!result.ok) {
        setError(result.message ?? "Something went wrong.");
        return;
      }
      setNoteMode(null);
      setNote("");
      router.refresh();
    });
  }

  const noteForm = noteMode ? (
    <div className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 animate-rise">
      <p className="text-base font-semibold">{NOTE_COPY[noteMode].prompt}</p>
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={NOTE_COPY[noteMode].placeholder}
        maxLength={1000}
        className="min-h-24 text-base"
        disabled={pending}
        autoFocus
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={noteMode === "cancel" ? "destructive" : "default"}
          onClick={sendNote}
          disabled={pending || note.trim().length === 0}
        >
          {pending ? "Sending…" : NOTE_COPY[noteMode].submit}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setNoteMode(null)} disabled={pending}>
          Never mind
        </Button>
      </div>
    </div>
  ) : null;

  const secondary = (modes: MeetingClientAction[], labels: Record<string, string>) =>
    noteMode ? null : (
      <div className="flex flex-wrap gap-2">
        {modes.map((mode) => (
          <Button
            key={mode}
            type="button"
            variant={mode === "cancel" ? "ghost" : "outline"}
            onClick={() => {
              setError(null);
              setNoteMode(mode);
            }}
            className={mode === "cancel" ? "text-muted-foreground hover:text-destructive" : undefined}
          >
            {labels[mode]}
          </Button>
        ))}
      </div>
    );

  if (meeting.status === "requested") {
    return (
      <section className="space-y-4">
        <div className="flex gap-4 rounded-2xl border border-saffron/30 bg-saffron-soft/70 p-5">
          <Hourglass className="mt-0.5 size-5 shrink-0 text-saffron" />
          <div className="space-y-1">
            <p className="font-heading text-xl font-medium">Your team will offer some times soon</p>
            {meeting.urgent && meeting.respond_by ? (
              <p className="text-base">
                You marked this urgent, so you&apos;ll get times by{" "}
                <strong>
                  <LocalTime iso={meeting.respond_by} withZone />
                </strong>
                .
              </p>
            ) : (
              <p className="text-base text-muted-foreground">We&apos;ll let you know as soon as they do.</p>
            )}
            {meeting.client_note ? (
              <p className="pt-1 text-sm text-muted-foreground">You told us: &ldquo;{meeting.client_note}&rdquo;</p>
            ) : null}
          </div>
        </div>
        <ErrorText message={error} />
        {noteForm}
        {secondary(["cancel"], { cancel: "Cancel meeting request" })}
      </section>
    );
  }

  if (meeting.status === "times_offered") {
    return (
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-medium">Pick a time that works for you</h2>
          <p className="text-sm text-muted-foreground">
            Shown in your time zone: <LocalZoneName />
          </p>
        </div>
        <ul className="grid gap-3">
          {slots.map((slot) => (
            <li
              key={slot.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:p-5"
            >
              <div className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-accent-foreground">
                  <Clock className="size-5" />
                </span>
                <div>
                  <p className="font-heading text-xl font-medium">
                    <LocalTime iso={slot.start_at} />
                  </p>
                  <p className="text-sm text-muted-foreground">{slot.duration_minutes} minutes</p>
                </div>
              </div>
              <Button
                type="button"
                variant="clay"
                size="lg"
                onClick={() => pick(slot.id)}
                disabled={pending}
                className="w-full sm:w-auto"
              >
                {pickingId === slot.id ? "Confirming…" : "Pick this time"}
              </Button>
            </li>
          ))}
        </ul>
        <ErrorText message={error} />
        {noteForm}
        {secondary(["none_work", "cancel"], { none_work: "None of these work", cancel: "Cancel meeting request" })}
      </section>
    );
  }

  if (meeting.status === "confirmed" && confirmedSlot) {
    const joinable = isJoinUrl(meeting.meeting_link);
    return (
      <section className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-tide/25 bg-tide-soft/70">
          <div className="flex items-start gap-4 p-5 sm:p-6">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-tide text-white">
              <CalendarCheck className="size-6" />
            </span>
            <div className="space-y-1">
              <p className="eyebrow text-tide">Confirmed</p>
              <p className="font-heading text-2xl font-medium sm:text-3xl">
                <LocalTime iso={confirmedSlot.start_at} withZone />
              </p>
              <p className="text-base text-muted-foreground">{confirmedSlot.duration_minutes} minutes</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-tide/20 bg-card/60 p-4">
            {joinable && meeting.meeting_link ? (
              <a
                href={meeting.meeting_link}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ size: "lg" })}
              >
                <Video className="size-4" />
                Join meeting
              </a>
            ) : null}
            <a href={`/api/meetings/${meeting.id}/ics`} className={buttonVariants({ variant: "outline", size: "lg" })}>
              <CalendarPlus className="size-4" />
              Add to calendar
            </a>
          </div>
          {meeting.meeting_link && !joinable ? (
            <p className="border-t border-tide/20 px-5 py-3 text-sm">
              How to join: <span className="font-semibold">{meeting.meeting_link}</span>
            </p>
          ) : null}
        </div>
        <ErrorText message={error} />
        {noteForm}
        {secondary(["reschedule", "cancel"], { reschedule: "Ask to reschedule", cancel: "Cancel meeting" })}
      </section>
    );
  }

  return null;
}
