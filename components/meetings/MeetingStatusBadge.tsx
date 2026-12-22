import { AlertTriangle } from "lucide-react";
import { cn } from "cn";
import {
  MEETING_STATUS_LABELS,
  TEAM_MEETING_STATUS_LABELS,
  type MeetingStatus,
} from "@/lib/meetings";

const STYLES: Record<MeetingStatus, { chip: string; dot: string }> = {
  requested: { chip: "bg-saffron-soft text-saffron", dot: "bg-saffron" },
  times_offered: { chip: "bg-clay-soft text-accent-foreground", dot: "bg-clay animate-shimmer" },
  confirmed: { chip: "bg-tide-soft text-tide", dot: "bg-tide" },
  done: { chip: "bg-moss-soft text-moss", dot: "bg-moss" },
  cancelled: { chip: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/50" },
};

const chipBase =
  "inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1 text-[0.8rem] font-semibold";

export function MeetingStatusBadge({
  status,
  audience = "client",
}: {
  status: MeetingStatus;
  audience?: "client" | "team";
}) {
  const label = audience === "team" ? TEAM_MEETING_STATUS_LABELS[status] : MEETING_STATUS_LABELS[status];
  const style = STYLES[status];
  return (
    <span className={cn(chipBase, style.chip)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", style.dot)} />
      {label}
    </span>
  );
}

export function UrgentBadge({ overdue = false }: { overdue?: boolean }) {
  return (
    <span className={cn(chipBase, "bg-destructive text-white")}>
      <AlertTriangle className="size-3.5" aria-hidden="true" />
      {overdue ? "Urgent · overdue" : "Urgent"}
    </span>
  );
}
