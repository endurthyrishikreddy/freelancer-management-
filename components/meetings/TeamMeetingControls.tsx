"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Link2, XCircle } from "lucide-react";
import {
  cancelMeetingByTeamAction,
  completeMeetingAction,
  updateMeetingLinkAction,
} from "@/app/(team)/dashboard/meetings/actions";
import type { MeetingStatus } from "@/lib/meetings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Mode = "link" | "done" | "cancel" | null;

/** Team controls after times are offered: edit link, mark done with notes, cancel. */
export function TeamMeetingControls({
  meetingId,
  status,
  meetingLink,
  hasStarted,
}: {
  meetingId: string;
  status: MeetingStatus;
  meetingLink: string | null;
  /** true once the confirmed time has started */
  hasStarted: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canEditLink = status === "times_offered" || status === "confirmed";
  const canComplete = status === "confirmed";
  const canCancel = status === "requested" || status === "times_offered" || status === "confirmed";
  if (!canEditLink && !canComplete && !canCancel) return null;

  function open(next: Mode) {
    setError(null);
    setMode(next);
    setText(next === "link" ? meetingLink ?? "" : "");
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result =
        mode === "link"
          ? await updateMeetingLinkAction({ meetingId, meetingLink: text })
          : mode === "done"
            ? await completeMeetingAction({ meetingId, outcomeNotes: text })
            : await cancelMeetingByTeamAction({ meetingId, reason: text });
      if (!result.ok) {
        setError(result.message ?? "Something went wrong.");
        return;
      }
      setMode(null);
      setText("");
      router.refresh();
    });
  }

  return (
    <section className="space-y-3">
      {mode === null ? (
        <div className="flex flex-wrap gap-2">
          {canComplete ? (
            <Button
              type="button"
              onClick={() => open("done")}
              disabled={!hasStarted}
              title={hasStarted ? undefined : "Available once the meeting has started"}
            >
              <CheckCircle2 className="size-4" />
              Mark as done
            </Button>
          ) : null}
          {canEditLink ? (
            <Button type="button" variant="outline" onClick={() => open("link")}>
              <Link2 className="size-4" />
              Edit link
            </Button>
          ) : null}
          {canCancel ? (
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => open("cancel")}
            >
              <XCircle className="size-4" />
              Cancel meeting
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 animate-rise">
          <p className="text-base font-semibold">
            {mode === "link"
              ? "Meeting link or phone details"
              : mode === "done"
                ? "What did you agree? The client will see this."
                : "Why are you cancelling? The client will see this."}
          </p>
          {mode === "link" ? (
            <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={pending} autoFocus />
          ) : (
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={mode === "done" ? 4000 : 1000}
              className="min-h-28 text-base"
              placeholder={
                mode === "done"
                  ? "For example: We'll add weekend prices to the booking page. Ready by 20 Jan, no extra cost."
                  : "For example: We sorted this out by email."
              }
              disabled={pending}
              autoFocus
            />
          )}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={mode === "cancel" ? "destructive" : "default"}
              onClick={submit}
              disabled={pending || text.trim().length === 0}
            >
              {pending ? "Saving…" : mode === "link" ? "Save link" : mode === "done" ? "Save and notify client" : "Cancel meeting"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setMode(null)} disabled={pending}>
              Never mind
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
