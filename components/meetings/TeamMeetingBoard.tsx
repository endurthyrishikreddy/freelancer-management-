import Link from "next/link";
import { cn } from "cn";
import { groupMeetingsForTeam, isOverdue, type MeetingLike } from "@/lib/meetings";
import { LocalTime } from "@/components/meetings/LocalTime";
import { UrgentBadge } from "@/components/meetings/MeetingStatusBadge";

export type BoardMeeting = MeetingLike & { topic: string; project_id: string };

const COLUMNS = [
  { key: "needsTimes", title: "Needs times", dot: "bg-saffron", empty: "No meetings waiting for times." },
  { key: "waitingForClient", title: "Waiting for client", dot: "bg-clay", empty: "Nothing waiting on the client." },
  { key: "upcoming", title: "Upcoming", dot: "bg-tide", empty: "No meetings booked." },
  { key: "past", title: "Past", dot: "bg-moss", empty: "No past meetings yet." },
] as const;

/** Team dashboard: all meeting requests in four columns, urgent ones first. */
export function TeamMeetingBoard({
  meetings,
  projectNames,
  now,
}: {
  meetings: BoardMeeting[];
  projectNames: Record<string, string>;
  now: Date;
}) {
  const groups = groupMeetingsForTeam(meetings, now);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((column) => {
        const items = groups[column.key].slice(0, column.key === "past" ? 6 : 50);
        return (
          <section
            key={column.key}
            className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-secondary/40 p-3"
          >
            <h3 className="flex items-center justify-between px-1 pt-1 font-sans text-sm font-semibold">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-2 rounded-full ${column.dot}`} />
                {column.title}
              </span>
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                {groups[column.key].length}
              </span>
            </h3>
            {items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-input px-3 py-6 text-center text-sm text-muted-foreground">
                {column.empty}
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((m) => {
                  const showUrgent = m.urgent && (m.status === "requested" || m.status === "times_offered");
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/dashboard/meetings/${m.id}`}
                        className={cn(
                          "block space-y-1.5 rounded-xl border bg-card p-3 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_20px_-14px_oklch(0.3_0.03_60/0.4)]",
                          showUrgent ? "border-destructive/40" : "border-border/80",
                        )}
                      >
                        {showUrgent ? <UrgentBadge overdue={isOverdue(m, now)} /> : null}
                        <p className="line-clamp-2 text-sm font-semibold">{m.topic}</p>
                        <p className="text-xs text-muted-foreground">
                          {projectNames[m.project_id] ?? "Project"} ·{" "}
                          {m.confirmed_start && column.key === "upcoming" ? (
                            <LocalTime iso={m.confirmed_start} />
                          ) : (
                            <LocalTime iso={m.created_at} dateOnly />
                          )}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
