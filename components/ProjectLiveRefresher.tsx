"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useToast } from "@/components/Toaster";

/**
 * Keeps the project overview fresh when the team changes milestones or a change is
 * added to the change log. These events are rare, so one debounced refresh is enough.
 */
export function ProjectLiveRefresher({
  projectId,
  announce = true,
}: {
  projectId: string;
  /** Show a toast on plan changes (off for the team, who made the change). */
  announce?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function scheduleRefresh() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => router.refresh(), 400);
  }

  useRealtimeTable({
    table: "milestones",
    filter: `project_id=eq.${projectId}`,
    onChange: () => {
      if (announce) toast("Your project plan was updated.");
      scheduleRefresh();
    },
    onReconnect: scheduleRefresh,
  });

  useRealtimeTable({
    table: "change_log",
    filter: `project_id=eq.${projectId}`,
    onChange: scheduleRefresh,
  });

  return null;
}
