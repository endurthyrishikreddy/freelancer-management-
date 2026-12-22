import { CalendarClock, Clock, Coins, MessageSquareText } from "lucide-react";
import type { Tables } from "@/lib/supabase/types";
import {
  addDays,
  DECISION_LABELS,
  formatDuration,
  formatMoney,
  formatShortDate,
  formatTimelineImpact,
} from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Request = Pick<
  Tables<"change_requests">,
  "decision" | "decision_reason" | "estimated_days" | "timeline_impact_days" | "cost_impact" | "status"
>;

/**
 * Shows a published decision in plain words: Why, How long, What it changes.
 * `projectTargetDate` is the project's current finish date.
 */
export function DecisionCard({
  request,
  projectTargetDate,
}: {
  request: Request;
  projectTargetDate: string | null;
}) {
  if (!request.decision) return null;

  const impact = request.timeline_impact_days ?? 0;
  // Once accepted, the project's target date already includes this change.
  const newFinishDate =
    request.status === "accepted" ? projectTargetDate : addDays(projectTargetDate, impact);
  const cost = formatMoney(request.cost_impact);
  const positive =
    request.decision === "approved" || request.decision === "approved_with_changes";

  return (
    <Card className={positive ? "border-emerald-200" : "border-amber-200"}>
      <CardHeader>
        <p className="text-sm font-medium text-muted-foreground">Your team&apos;s answer</p>
        <CardTitle className="text-xl leading-snug">{DECISION_LABELS[request.decision]}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-3">
          <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-muted-foreground">Why</p>
            <p className="whitespace-pre-line text-base leading-relaxed">{request.decision_reason}</p>
          </div>
        </div>

        {positive ? (
          <>
            <div className="flex gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">How long</p>
                <p className="text-base">{formatDuration(request.estimated_days)} of work</p>
              </div>
            </div>
            <div className="flex gap-3">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium text-muted-foreground">What it changes</p>
                <p className="text-base">
                  {request.status === "accepted"
                    ? `Added to your project. Finish date: ${formatShortDate(newFinishDate)}`
                    : formatTimelineImpact(impact, newFinishDate)}
                </p>
              </div>
            </div>
            {cost ? (
              <div className="flex gap-3">
                <Coins className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Extra cost</p>
                  <p className="text-base">{cost}</p>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
