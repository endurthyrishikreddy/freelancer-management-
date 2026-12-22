"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Send, X } from "lucide-react";
import { offerMeetingTimesAction } from "@/app/(team)/dashboard/meetings/actions";
import { DURATION_OPTIONS, MAX_OFFERED_SLOTS } from "@/lib/meetings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocalZoneName } from "@/components/meetings/LocalTime";

type Row = { key: number; local: string; duration: number };

let nextKey = 1;
const newRow = (): Row => ({ key: nextKey++, local: "", duration: 30 });

/** Team offers 1–3 times. datetime-local values are in the team member's zone; we send UTC ISO. */
export function OfferTimesForm({ meetingId, initialLink }: { meetingId: string; initialLink: string | null }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => [newRow()]);
  const [link, setLink] = useState(initialLink ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function update(key: number, patch: Partial<Row>) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const filled = rows.filter((r) => r.local);
    if (filled.length === 0) {
      setError("Add at least one time.");
      return;
    }
    const slots = filled.map((r) => ({
      startIso: new Date(r.local).toISOString(),
      durationMinutes: r.duration,
    }));
    startTransition(async () => {
      const result = await offerMeetingTimesAction({ meetingId, slots, meetingLink: link });
      if (!result.ok) {
        setError(result.message ?? "Something went wrong.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-1">
        <h2 className="font-heading text-2xl font-medium">Offer times</h2>
        <p className="text-sm text-muted-foreground">
          Up to {MAX_OFFERED_SLOTS}. Times are in your time zone (<LocalZoneName />); the client sees
          them in theirs.
        </p>
      </div>

      <ul className="space-y-3">
        {rows.map((row, index) => (
          <li key={row.key} className="flex flex-wrap items-end gap-3 rounded-xl border border-border/80 bg-background/60 p-3">
            <div className="min-w-52 flex-1 space-y-1.5">
              <Label htmlFor={`slot-${row.key}`}>Option {index + 1}</Label>
              <Input
                id={`slot-${row.key}`}
                type="datetime-local"
                value={row.local}
                onChange={(e) => update(row.key, { local: e.target.value })}
                disabled={pending}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`dur-${row.key}`}>Length</Label>
              <select
                id={`dur-${row.key}`}
                value={row.duration}
                onChange={(e) => update(row.key, { duration: Number(e.target.value) })}
                disabled={pending}
                className="h-11 rounded-xl border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
              >
                {DURATION_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d} min
                  </option>
                ))}
              </select>
            </div>
            {rows.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove option ${index + 1}`}
                onClick={() => setRows((list) => list.filter((r) => r.key !== row.key))}
                disabled={pending}
              >
                <X className="size-4" />
              </Button>
            ) : null}
          </li>
        ))}
      </ul>

      {rows.length < MAX_OFFERED_SLOTS ? (
        <Button type="button" variant="outline" onClick={() => setRows((list) => [...list, newRow()])} disabled={pending}>
          <Plus className="size-4" />
          Add another time
        </Button>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="meeting-link">Meeting link or phone details</Label>
        <Input
          id="meeting-link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
          maxLength={500}
          disabled={pending}
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" variant="clay" size="lg" disabled={pending}>
        <Send className="size-4" />
        {pending ? "Sending…" : "Send times to client"}
      </Button>
    </form>
  );
}
