"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useToast } from "@/components/Toaster";
import type { MeetingStatus } from "@/lib/meetings";

type MeetingRow = {
  id: string;
  status: MeetingStatus;
  urgent: boolean;
  topic: string;
  created_by: string;
  cancelled_by: string | null;
};

const CLIENT_MESSAGES: Partial<Record<MeetingStatus, string>> = {
  times_offered: "Your team offered meeting times. Pick one that suits you.",
  done: "Your team added notes from the meeting.",
};

const TEAM_MESSAGES: Partial<Record<MeetingStatus, string>> = {
  confirmed: "The client picked a meeting time.",
};

/**
 * Refreshes the page when a meeting changes. Toasts only for the *other* side's actions:
 * the client hears about team actions and vice versa.
 */
export function MeetingsLiveRefresher({
  audience,
  filter,
}: {
  audience: "client" | "team";
  filter?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const timer = useRef<number | null>(null);
  const lastStatus = useRef(new Map<string, MeetingStatus>());

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  useRealtimeTable<MeetingRow>({
    table: "meeting_requests",
    filter,
    onChange: (event) => {
      if (event.eventType === "DELETE") return;
      const row = event.new;
      const previous = lastStatus.current.get(row.id) ?? (event.old?.status as MeetingStatus | undefined);
      lastStatus.current.set(row.id, row.status);

      if (previous !== row.status) {
        let message: string | undefined;
        const cancelledByClient = row.status === "cancelled" && row.cancelled_by === row.created_by;
        if (row.status === "cancelled") {
          // Only tell the side that didn't cancel.
          if (audience === "team" ? cancelledByClient : !cancelledByClient) {
            message = audience === "team" ? "The client cancelled a meeting." : "Your team cancelled a meeting.";
          }
        } else if (audience === "team") {
          if (event.eventType === "INSERT") {
            message = row.urgent ? `URGENT meeting request: ${row.topic}` : `New meeting request: ${row.topic}`;
          } else if (row.status === "requested" && previous) {
            message = "The client needs new meeting times.";
          } else {
            message = TEAM_MESSAGES[row.status];
          }
        } else if (event.eventType === "UPDATE") {
          message = CLIENT_MESSAGES[row.status];
        }
        if (message) toast(message);
      }

      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => router.refresh(), 400);
    },
    onReconnect: () => router.refresh(),
  });

  return null;
}
