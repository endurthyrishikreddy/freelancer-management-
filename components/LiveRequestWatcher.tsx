"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useToast } from "@/components/Toaster";
import {
  REQUEST_STATUS_LABELS,
  TEAM_REQUEST_STATUS_LABELS,
  type RequestStatus,
} from "@/lib/format";

function isOwnTransition(
  audience: "client" | "team",
  prev: RequestStatus,
  next: RequestStatus,
): boolean {
  if (audience === "client") {
    return (
      next === "submitted" ||
      next === "withdrawn" ||
      next === "accepted" ||
      (prev === "decided" && next === "in_review")
    );
  }
  return next === "decided" || (prev === "submitted" && next === "in_review");
}

/**
 * Watches one request. When its status changes (e.g. the team publishes a decision),
 * shows a toast and re-renders the server page once to pick up the new data.
 */
export function LiveRequestWatcher({
  requestId,
  initialStatus,
  audience,
}: {
  requestId: string;
  initialStatus: RequestStatus;
  audience: "client" | "team";
}) {
  const router = useRouter();
  const { toast } = useToast();
  const statusRef = useRef(initialStatus);

  useRealtimeTable<{ id: string; status: RequestStatus }>({
    table: "change_requests",
    filter: `id=eq.${requestId}`,
    onChange: (event) => {
      if (event.eventType !== "UPDATE") return;
      const next = event.new.status;
      const prev = statusRef.current;
      if (!next || next === prev) return;
      statusRef.current = next;
      router.refresh();
      // Don't announce changes this viewer made themselves; their action already confirmed it.
      if (isOwnTransition(audience, prev, next)) return;
      const labels = audience === "client" ? REQUEST_STATUS_LABELS : TEAM_REQUEST_STATUS_LABELS;
      toast(
        audience === "client"
          ? `Your request is now: ${labels[next]}`
          : `Request status: ${labels[next]}`,
        next === "decided" || next === "accepted" ? "success" : "info",
      );
    },
    onReconnect: () => router.refresh(),
  });

  return null;
}
