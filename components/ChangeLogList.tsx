import Link from "next/link";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import { formatMoney, formatPlainDate, formatTimelineImpact } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";

type Entry = {
  id: string;
  request_id: string;
  summary: string;
  timeline_impact_days: number;
  cost_impact: number | null;
  created_at: string;
};

export function ChangeLogList({
  entries,
  targetDate,
  requestHref,
}: {
  entries: Entry[];
  targetDate: string | null;
  requestHref: (requestId: string) => string;
}) {
  const totalDays = entries.reduce((sum, e) => sum + (e.timeline_impact_days ?? 0), 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-base">
          <span className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Finish date now: <strong>{formatPlainDate(targetDate)}</strong>
          </span>
          <span className="text-muted-foreground">
            {entries.length} {entries.length === 1 ? "change" : "changes"} added
            {totalDays !== 0 ? `, ${totalDays > 0 ? "+" : ""}${totalDays} days in total` : ""}
          </span>
        </CardContent>
      </Card>

      {entries.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-muted/30 p-6 text-center text-base text-muted-foreground">
          No changes added yet. When you accept a change, it will appear here.
        </p>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => {
            const cost = formatMoney(entry.cost_impact);
            return (
              <li key={entry.id}>
                <Link
                  href={requestHref(entry.request_id)}
                  className="flex gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <div className="space-y-1">
                    <p className="text-base font-medium">{entry.summary}</p>
                    <p className="text-sm text-muted-foreground">
                      Added {formatPlainDate(entry.created_at)} · {formatTimelineImpact(entry.timeline_impact_days)}
                      {cost ? ` · extra cost ${cost}` : ""}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
