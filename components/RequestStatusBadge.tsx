import { Badge } from "@/components/ui/badge";
import {
  REQUEST_STATUS_LABELS,
  TEAM_REQUEST_STATUS_LABELS,
  type RequestStatus,
} from "@/lib/format";

const STATUS_CLASSES: Record<RequestStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-amber-100 text-amber-900",
  in_review: "bg-blue-100 text-blue-900",
  decided: "bg-violet-100 text-violet-900",
  accepted: "bg-emerald-100 text-emerald-900",
  withdrawn: "bg-muted text-muted-foreground line-through",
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
  return (
    <Badge variant="secondary" className={`h-auto whitespace-normal py-1 text-sm ${STATUS_CLASSES[status]}`}>
      {label}
    </Badge>
  );
}
