import { cn } from "cn";
import {
  REQUEST_STATUS_LABELS,
  TEAM_REQUEST_STATUS_LABELS,
  type RequestStatus,
} from "@/lib/format";

// One colour per stage, all from the same earthy family (see globals.css).
const STATUS_STYLES: Record<RequestStatus, { chip: string; dot: string }> = {
  draft: { chip: "bg-muted text-muted-foreground", dot: "bg-muted-foreground/60" },
  submitted: { chip: "bg-saffron-soft text-saffron", dot: "bg-saffron" },
  in_review: { chip: "bg-tide-soft text-tide", dot: "bg-tide animate-shimmer" },
  decided: { chip: "bg-clay-soft text-accent-foreground", dot: "bg-clay" },
  accepted: { chip: "bg-moss-soft text-moss", dot: "bg-moss" },
  withdrawn: { chip: "bg-muted text-muted-foreground line-through", dot: "bg-muted-foreground/40" },
};

export function RequestStatusBadge({
  status,
  audience = "client",
}: {
  status: RequestStatus;
  audience?: "client" | "team";
}) {
  const label =
    audience === "team" ? TEAM_REQUEST_STATUS_LABELS[status] : REQUEST_STATUS_LABELS[status];
  const style = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1 text-[0.8rem] font-semibold",
        style.chip,
      )}
    >
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", style.dot)} />
      {label}
    </span>
  );
}
