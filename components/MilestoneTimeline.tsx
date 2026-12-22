import { CheckCircle2, Circle, Clock3 } from "lucide-react";
import type { Tables } from "@/lib/supabase/types";
import { formatPlainDate, MILESTONE_STATUS_LABELS } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Milestone = Tables<"milestones">;

function MilestoneBadge({ status }: { status: Milestone["status"] }) {
  const label = MILESTONE_STATUS_LABELS[status];

  if (status === "done") {
    return (
      <Badge
        variant="secondary"
        className="bg-moss-soft text-moss hover:bg-moss-soft"
      >
        {label}
      </Badge>
    );
  }

  if (status === "in_progress") {
    return (
      <Badge
        variant="secondary"
        className="bg-tide-soft text-tide hover:bg-tide-soft"
      >
        {label}
      </Badge>
    );
  }

  return <Badge variant="outline">{label}</Badge>;
}

function MilestoneIcon({ status }: { status: Milestone["status"] }) {
  if (status === "done") {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-moss-soft text-moss">
        <CheckCircle2 className="h-5 w-5" />
      </span>
    );
  }

  if (status === "in_progress") {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tide-soft text-tide ring-4 ring-tide-soft">
        <Clock3 className="h-5 w-5" />
      </span>
    );
  }

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Circle className="h-4 w-4" />
    </span>
  );
}

export function MilestoneTimeline({ milestones }: { milestones: Milestone[] }) {
  const total = milestones.length;
  const doneCount = milestones.filter((m) => m.status === "done").length;
  const progressPercent = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-2xl">Project steps</CardTitle>
          {total > 0 ? (
            <span className="text-sm font-medium text-muted-foreground">
              {doneCount} of {total} finished
            </span>
          ) : null}
        </div>
        {total > 0 ? (
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Project progress"
          >
            <div
              className="h-full rounded-full bg-moss transition-[width] duration-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        ) : null}
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="rounded-2xl border border-dashed border-input bg-card/60 p-8 text-center text-base text-muted-foreground">
            No steps added yet. Your team will share your project plan here
            soon.
          </p>
        ) : (
          <ol className="space-y-4">
            {milestones.map((milestone, index) => {
              const isLast = index === milestones.length - 1;
              const isActive = milestone.status === "in_progress";

              return (
                <li key={milestone.id} className="relative flex gap-4">
                  {!isLast ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border"
                    />
                  ) : null}
                  <MilestoneIcon status={milestone.status} />
                  <div
                    className={`flex-1 rounded-xl border p-4 ${
                      isActive
                        ? "border-tide/30 bg-tide-soft/50"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {milestone.title}
                      </h3>
                      <MilestoneBadge status={milestone.status} />
                    </div>
                    {milestone.details ? (
                      <p className="mt-1.5 text-base leading-relaxed text-muted-foreground">
                        {milestone.details}
                      </p>
                    ) : null}
                    {milestone.due_date ? (
                      <p className="mt-2 text-sm font-medium text-muted-foreground">
                        Target date: {formatPlainDate(milestone.due_date)}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

