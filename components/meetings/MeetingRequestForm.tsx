"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Zap } from "lucide-react";
import { cn } from "cn";
import { requestMeetingAction } from "@/app/(client)/project/[id]/meetings/actions";
import { TIME_PREFERENCE_LABELS, type TimePreference } from "@/lib/meetings";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const PREFERENCES: TimePreference[] = ["morning", "afternoon", "any"];

export function MeetingRequestForm({
  projectId,
  requests,
}: {
  projectId: string;
  requests: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [preference, setPreference] = useState<TimePreference>("any");
  const [changeRequestId, setChangeRequestId] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await requestMeetingAction({
        projectId,
        topic,
        urgent,
        timePreference: preference,
        changeRequestId: changeRequestId || null,
      });
      if (!result.ok || !result.meetingId) {
        setError(result.message ?? "Something went wrong. Please try again.");
        return;
      }
      router.push(`/project/${projectId}/meetings/${result.meetingId}`);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className="space-y-2">
        <Label htmlFor="topic" className="text-base">
          What do you want to talk about?
        </Label>
        <Textarea
          id="topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="For example: I'd like to walk through the new booking page together."
          className="min-h-32 text-base"
          maxLength={1000}
          disabled={pending}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-base font-medium">When suits you?</legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {PREFERENCES.map((value) => (
            <label
              key={value}
              className={cn(
                "flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-3 text-center text-sm font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
                preference === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name="preference"
                value={value}
                checked={preference === value}
                onChange={() => setPreference(value)}
                className="sr-only"
                disabled={pending}
              />
              {TIME_PREFERENCE_LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>

      {requests.length > 0 ? (
        <div className="space-y-2">
          <Label htmlFor="request" className="text-base">
            Is this about one of your requests? <span className="text-muted-foreground">(optional)</span>
          </Label>
          <select
            id="request"
            value={changeRequestId}
            onChange={(e) => setChangeRequestId(e.target.value)}
            disabled={pending}
            className="h-11 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
          >
            <option value="">No, something else</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <label
        className={cn(
          "flex cursor-pointer items-start gap-4 rounded-2xl border p-4 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
          urgent ? "border-destructive/40 bg-destructive/6" : "border-input bg-card hover:bg-muted/60",
        )}
      >
        <input
          type="checkbox"
          checked={urgent}
          onChange={(e) => setUrgent(e.target.checked)}
          className="peer sr-only"
          disabled={pending}
        />
        <span
          aria-hidden="true"
          className={cn(
            "relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors",
            urgent ? "bg-destructive" : "bg-input",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform",
              urgent ? "translate-x-5.5" : "translate-x-0.5",
            )}
          />
        </span>
        <span className="space-y-0.5">
          <span className="flex items-center gap-1.5 text-base font-semibold">
            <Zap className={cn("size-4", urgent ? "text-destructive" : "text-muted-foreground")} />
            It&apos;s urgent
          </span>
          <span className="block text-sm text-muted-foreground">
            We&apos;ll send you times within 24 hours. Please keep this for things that can&apos;t wait.
          </span>
        </span>
      </label>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="clay" size="lg" className="w-full" disabled={pending || topic.trim().length < 3}>
        <CalendarPlus className="size-4" />
        {pending ? "Sending…" : "Ask for a meeting"}
      </Button>
    </form>
  );
}
