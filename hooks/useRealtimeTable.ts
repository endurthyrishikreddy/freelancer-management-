"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

export type RealtimeEvent<T> = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: T;
  old: Partial<T>;
};

type Options<T> = {
  table: "change_requests" | "comments" | "change_log" | "milestones" | "meeting_requests";
  /** postgres_changes filter, e.g. `project_id=eq.<uuid>`. RLS still applies on top. */
  filter?: string;
  onChange: (event: RealtimeEvent<T>) => void;
  /** Called when the channel re-subscribes after a drop, to refetch once and close any gap. */
  onReconnect?: () => void;
  enabled?: boolean;
};

/**
 * Subscribe to Postgres changes on one table. The channel is always removed on unmount,
 * so React strict mode's double-mount does not leave duplicate subscriptions.
 */
export function useRealtimeTable<T>({
  table,
  filter,
  onChange,
  onReconnect,
  enabled = true,
}: Options<T>) {
  const onChangeRef = useRef(onChange);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onChangeRef.current = onChange;
    onReconnectRef.current = onReconnect;
  });

  useEffect(() => {
    if (!enabled) return;

    const supabase = createClient();
    let subscribedBefore = false;
    const channelName = `${table}:${filter ?? "all"}:${Math.random().toString(36).slice(2)}`;

    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table, ...(filter ? { filter } : {}) },
        (payload) => {
          onChangeRef.current({
            eventType: payload.eventType,
            new: payload.new as T,
            old: payload.old as Partial<T>,
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (subscribedBefore) onReconnectRef.current?.();
          subscribedBefore = true;
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [table, filter, enabled]);
}
