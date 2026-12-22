import Link from "next/link";
import { CalendarClock, CalendarPlus } from "lucide-react";
import type { MeetingStatus } from "@/lib/meetings";
import { buttonVariants } from "@/components/ui/button";
import { LocalTime } from "@/components/meetings/LocalTime";
import { MeetingStatusBadge, UrgentBadge } from "@/components/meetings/MeetingStatusBadge";

export type SummaryMeeting = {
  id: string;
  topic: string;
  status: MeetingStatus;
  urgent: boolean;
  confirmed_start: string | null;
};

/** Project home: the one meeting that matters right now, plus a way to ask for one. */
export function MeetingSummaryCard({
  projectId,
  meeting,
}: {
  projectId: string;
  meeting: SummaryMeeting | null;
}) {
  return (
    <section className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-5 text-accent-foreground" />
          <h2 className="font-heading text-xl font-medium">Meetings</h2>
        </div>
        <Link
          href={`/project/${projectId}/meetings`}
          className="min-h-10 content-center rounded-full px-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent"
        >
          See all
        </Link>
      </div>

      {meeting ? (
        <Link
          href={`/project/${projectId}/meetings/${meeting.id}`}
          className="mt-4 block rounded-xl border border-border/80 bg-background/60 p-4 transition-colors hover:border-input hover:bg-muted/40"
        >
          <div className="flex flex-wrap items-center gap-2">
            <MeetingStatusBadge status={meeting.status} />
            {meeting.urgent && meeting.status !== "confirmed" ? <UrgentBadge /> : null}
          </div>
          <p className="mt-2 line-clamp-2 text-base font-semibold">{meeting.topic}</p>
          {meeting.status === "confirmed" && meeting.confirmed_start ? (
            <p className="mt-1 font-heading text-lg">
              <LocalTime iso={meeting.confirmed_start} withZone />
            </p>
          ) : meeting.status === "times_offered" ? (
            <p className="mt-1 text-sm font-semibold text-accent-foreground">
              Your team offered some times. Tap to pick one.
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Waiting for your team to offer times.</p>
          )}
        </Link>
      ) : (
        <p className="mt-3 text-base text-muted-foreground">
          Easier to talk it through? Ask for a meeting and your team will offer some times.
        </p>
      )}

      <Link
        href={`/project/${projectId}/meetings/new`}
        className={buttonVariants({ variant: "outline", className: "mt-4 w-full sm:w-auto" })}
      >
        <CalendarPlus className="size-4" />
        Ask for a meeting
      </Link>
    </section>
  );
}
